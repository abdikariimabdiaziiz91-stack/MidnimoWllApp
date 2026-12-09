import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Phone, PhoneIncoming, PhoneOff, Search, Video } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { AppShell } from '../components/layout/AppShell';
import { AvatarBadge } from '../components/ui/AvatarBadge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StateView } from '../components/ui/StateView';
import { LiveKitRoomPanel } from '../components/rtc/LiveKitRoomPanel';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useCapabilities } from '../context/CapabilitiesContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { createClientId, createNotification, FriendEdgeDoc } from '../lib/socialService';

interface CallDoc {
  id: string;
  callerUid: string;
  calleeUid: string;
  callerName: string;
  calleeName: string;
  callType: 'audio' | 'video';
  roomName: string;
  status: 'ringing' | 'active' | 'ended' | 'rejected' | 'missed';
  durationSec: number;
  createdAt?: { toDate?: () => Date };
}

export function CallsPage() {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser, profile, isVerified } = useAuth();
  const { capabilities } = useCapabilities();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const preselectedPeerUid = searchParams.get('peer');

  const [friends, setFriends] = useState<FriendEdgeDoc[]>([]);
  const [calls, setCalls] = useState<CallDoc[]>([]);
  const [activeCall, setActiveCall] = useState<CallDoc | null>(null);
  const [friendSearch, setFriendSearch] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    return onSnapshot(
      query(collection(db, 'users', uid, 'friends'), limit(100)),
      (snap) => setFriends(snap.docs.map((d) => d.data() as FriendEdgeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/friends`)
    );
  }, [authReady, firebaseUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isVerified) return;
    const uid = firebaseUser.uid;
    let callerList: CallDoc[] = [];
    let calleeList: CallDoc[] = [];

    const syncCalls = () => {
      const merged = new Map<string, CallDoc>();
      [...callerList, ...calleeList].forEach((c) => merged.set(c.id, c));
      const sorted = Array.from(merged.values()).sort((a, b) => {
        const at = a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0;
        const bt = b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0;
        return bt - at;
      });
      setCalls(sorted);
      setActiveCall((prev) => {
        if (!prev) return null;
        const updated = sorted.find((c) => c.id === prev.id);
        if (updated && (updated.status === 'ended' || updated.status === 'rejected')) {
          return null;
        }
        return updated || prev;
      });
    };

    const unsubCaller = onSnapshot(
      query(collection(db, 'calls'), where('callerUid', '==', uid), limit(25)),
      (snap) => {
        callerList = snap.docs.map((d) => d.data() as CallDoc);
        syncCalls();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'calls')
    );

    const unsubCallee = onSnapshot(
      query(collection(db, 'calls'), where('calleeUid', '==', uid), limit(25)),
      (snap) => {
        calleeList = snap.docs.map((d) => d.data() as CallDoc);
        syncCalls();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'calls')
    );

    return () => {
      unsubCaller();
      unsubCallee();
    };
  }, [authReady, firebaseUser, isVerified]);

  const startCall = async (friend: FriendEdgeDoc, callType: 'audio' | 'video') => {
    if (!firebaseUser || !profile) return;
    setError(null);
    if (!capabilities?.livekitConfigured) {
      setError(t.states.livekitRequiredBody);
      return;
    }

    const id = createClientId('call');
    const roomName = `call_${id}`;
    const callData: CallDoc = {
      id,
      callerUid: firebaseUser.uid,
      calleeUid: friend.friendUid,
      callerName: profile.fullName,
      calleeName: friend.fullName,
      callType,
      roomName,
      status: 'ringing',
      durationSec: 0,
    };

    try {
      await setDoc(doc(db, 'calls', id), {
        ...callData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        recipientUid: friend.friendUid,
        actorUid: firebaseUser.uid,
        type: 'incoming_call',
        title: profile.fullName,
        body: callType === 'video' ? 'Incoming video call' : 'Incoming audio call',
        link: '/calls',
      });
      setActiveCall(callData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start call.');
    }
  };

  const acceptCall = async (call: CallDoc) => {
    if (!capabilities?.livekitConfigured) {
      setError(t.states.livekitRequiredBody);
      return;
    }
    await updateDoc(doc(db, 'calls', call.id), {
      status: 'active',
      updatedAt: serverTimestamp(),
    });
    setActiveCall({ ...call, status: 'active' });
  };

  const rejectCall = async (call: CallDoc) => {
    await updateDoc(doc(db, 'calls', call.id), {
      status: 'rejected',
      updatedAt: serverTimestamp(),
    });
    if (firebaseUser) {
      await createNotification({
        recipientUid: call.callerUid,
        actorUid: firebaseUser.uid,
        type: 'missed_call',
        title: call.calleeName,
        body: 'Call was declined or missed.',
        link: '/calls',
      });
    }
  };

  const endActiveCall = async (durationSec: number) => {
    if (!activeCall) return;
    const finalStatus = activeCall.status === 'ringing' ? 'missed' : 'ended';
    try {
      await updateDoc(doc(db, 'calls', activeCall.id), {
        status: finalStatus,
        durationSec,
        updatedAt: serverTimestamp(),
      });
      if (finalStatus === 'missed' && firebaseUser) {
        await createNotification({
          recipientUid: activeCall.calleeUid,
          actorUid: firebaseUser.uid,
          type: 'missed_call',
          title: activeCall.callerName,
          body: 'Missed call',
          link: '/calls',
        });
      }
    } finally {
      setActiveCall(null);
    }
  };

  const filteredFriends = useMemo(() => {
    const q = friendSearch.trim().toLowerCase();
    const list = friends.filter((f) =>
      !q
        ? true
        : f.fullName.toLowerCase().includes(q) || f.username.toLowerCase().includes(q)
    );
    if (!preselectedPeerUid) return list;
    return [...list].sort((a, b) =>
      a.friendUid === preselectedPeerUid ? -1 : b.friendUid === preselectedPeerUid ? 1 : 0
    );
  }, [friends, friendSearch, preselectedPeerUid]);

  const incomingRinging = calls.filter(
    (c) => firebaseUser && c.calleeUid === firebaseUser.uid && c.status === 'ringing'
  );

  return (
    <AppShell
      title={t.pages.calls.title}
      subtitle={t.pages.calls.subtitle}
      fullBleed
      hideMobileBottomNav={Boolean(activeCall)}
    >
      {!authReady ? (
        <div className="p-6">
          <StateView variant="loading" title={t.states.loading} />
        </div>
      ) : !firebaseUser ? (
        <div className="p-6 max-w-md mx-auto w-full">
          <StateView
            variant="empty"
            title={language === 'so' ? 'Soo gal akoonkaaga' : 'Sign in required'}
            description={t.auth.loginSubtitle}
            actionLabel={t.nav.signIn}
            onAction={() => navigate('/login')}
          />
        </div>
      ) : (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 lg:h-[calc(100vh-64px)] overflow-y-auto lg:overflow-hidden">
          {/* Middle Column: Call Friends Directory */}
          <section
            aria-label={language === 'so' ? 'Wac Asxaabtaada' : 'Call Directory'}
            className="w-full lg:w-[340px] xl:w-[360px] shrink-0 flex flex-col border-b lg:border-b-0 lg:border-r border-[#DCE4F0] dark:border-[#1D2F4F] bg-white dark:bg-[#0B1528]"
          >
            <div className="p-3 border-b border-[#DCE4F0] dark:border-[#1D2F4F] space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={friendSearch}
                  onChange={(e) => setFriendSearch(e.target.value)}
                  placeholder={language === 'so' ? 'Raadi saaxiib aad wacdo...' : 'Search friends to call...'}
                  className="w-full min-h-[40px] pl-9 pr-3 rounded-xl text-sm bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                />
              </div>
            </div>

            <div className="lg:flex-1 lg:overflow-y-auto divide-y divide-[#DCE4F0]/60 dark:divide-[#1D2F4F]/60">
              {filteredFriends.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {language === 'so'
                      ? 'Weli asxaab ma lihid. Ku dar asxaab si aad u wacdo.'
                      : 'No friends available yet. Add friends to place calls.'}
                  </p>
                </div>
              ) : (
                filteredFriends.map((friend) => {
                  const highlighted = preselectedPeerUid === friend.friendUid;
                  return (
                    <div
                      key={friend.friendUid}
                      className={`px-3.5 py-3 flex items-center justify-between gap-2 ${
                        highlighted ? 'bg-[#1D4ED8]/8 dark:bg-[#1E3A8A]/35' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarBadge name={friend.fullName} avatarUrl={friend.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{friend.fullName}</p>
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                            @{friend.username}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={!isVerified || !capabilities?.livekitConfigured}
                          onClick={() => void startCall(friend, 'audio')}
                          aria-label={`Audio call ${friend.fullName}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] text-[#1D4ED8] dark:text-[#14B8A6] hover:border-[#14B8A6] disabled:opacity-40 cursor-pointer"
                        >
                          <Phone className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={!isVerified || !capabilities?.livekitConfigured}
                          onClick={() => void startCall(friend, 'video')}
                          aria-label={`Video call ${friend.fullName}`}
                          className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl bg-[#1D4ED8] dark:bg-[#2563EB] text-white disabled:opacity-40 cursor-pointer"
                        >
                          <Video className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Column: LiveKit Room, Incoming Calls & Recent Call Log */}
          <section className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 pb-24 lg:pb-6 space-y-5 bg-[#F4F7FB] dark:bg-[#060D1A]">
            {!capabilities?.livekitConfigured && (
              <StateView variant="empty" title="LiveKit" description={t.states.livekitRequiredBody} />
            )}

            {error && <StateView variant="error" title={t.states.errorTitle} description={error} />}

            {incomingRinging.map((call) => (
              <Card key={call.id} className="border-[#14B8A6] space-y-4 animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl bg-[#0D9488]/20 text-[#14B8A6] flex items-center justify-center">
                      <PhoneIncoming className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-base font-semibold">{call.callerName}</p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {call.callType === 'video'
                          ? language === 'so'
                            ? 'Wicitaan muuqaal ah oo soo galaya'
                            : 'Incoming video call'
                          : language === 'so'
                          ? 'Wicitaan maqal ah oo soo galaya'
                          : 'Incoming audio call'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="teal" onClick={() => void acceptCall(call)}>
                      <Phone className="w-4 h-4" />
                      <span>{language === 'so' ? 'Aqbal' : 'Accept'}</span>
                    </Button>
                    <Button variant="danger" onClick={() => void rejectCall(call)}>
                      <PhoneOff className="w-4 h-4" />
                      <span>{language === 'so' ? 'Diid' : 'Reject'}</span>
                    </Button>
                  </div>
                </div>
              </Card>
            ))}

            {activeCall && (
              <LiveKitRoomPanel
                roomName={activeCall.roomName}
                participantName={profile?.fullName || firebaseUser.email || 'User'}
                initialVideo={activeCall.callType === 'video'}
                language={language}
                onLeave={(sec) => void endActiveCall(sec)}
              />
            )}

            <Card className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">
                  {language === 'so' ? 'Taariikhda Wicitaanada' : 'Recent Calls'}
                </h2>
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {calls.length}
                </span>
              </div>
              {calls.length === 0 ? (
                <StateView
                  variant="empty"
                  title={language === 'so' ? 'Wicitaano ma jiraan' : 'No call history'}
                />
              ) : (
                <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F]">
                  {calls.map((c) => {
                    const otherName = c.callerUid === firebaseUser.uid ? c.calleeName : c.callerName;
                    return (
                      <div key={c.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                        <div className="flex items-center gap-3 min-w-0">
                          <AvatarBadge name={otherName} size="sm" />
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{otherName}</p>
                            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] capitalize">
                              {c.callType} · {c.status}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8] shrink-0">
                          {c.durationSec}s
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </section>
        </div>
      )}
    </AppShell>
  );
}
