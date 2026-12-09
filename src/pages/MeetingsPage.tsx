import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Copy, Hand, Send, UserCheck, UserX, Video } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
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
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Input } from '../components/ui/Input';
import { StateView } from '../components/ui/StateView';
import { LiveKitRoomPanel } from '../components/rtc/LiveKitRoomPanel';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useCapabilities } from '../context/CapabilitiesContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { createClientId } from '../lib/socialService';

interface MeetingDoc {
  id: string;
  title: string;
  hostUid: string;
  hostName: string;
  roomName: string;
  inviteCode: string;
  waitingRoomEnabled: boolean;
  status: 'scheduled' | 'live' | 'ended';
  maxCapacity: number;
}

interface ParticipantDoc {
  uid: string;
  meetingId: string;
  fullName: string;
  status: 'waiting' | 'admitted' | 'removed' | 'left';
  handRaised: boolean;
  role: 'host' | 'participant';
}

interface MeetingChatDoc {
  id: string;
  senderUid: string;
  senderName: string;
  text: string;
}

export function MeetingsPage() {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser, profile, isVerified } = useAuth();
  const { capabilities } = useCapabilities();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [meetings, setMeetings] = useState<MeetingDoc[]>([]);
  const [activeMeeting, setActiveMeeting] = useState<MeetingDoc | null>(null);
  const [participants, setParticipants] = useState<ParticipantDoc[]>([]);
  const [chatMessages, setChatMessages] = useState<MeetingChatDoc[]>([]);

  const [title, setTitle] = useState('');
  const [waitingRoomEnabled, setWaitingRoomEnabled] = useState(true);
  const [joinCode, setJoinCode] = useState(searchParams.get('code') || '');
  const [chatDraft, setChatDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isVerified) return;
    return onSnapshot(
      query(collection(db, 'meetings'), where('status', '!=', 'ended'), limit(25)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as MeetingDoc);
        setMeetings(list);
        if (activeMeeting) {
          const fresh = list.find((m) => m.id === activeMeeting.id);
          if (!fresh) setActiveMeeting(null);
          else setActiveMeeting(fresh);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'meetings')
    );
  }, [authReady, firebaseUser, isVerified]);

  useEffect(() => {
    if (!activeMeeting || !firebaseUser || !isVerified) {
      setParticipants([]);
      return;
    }

    return onSnapshot(
      query(collection(db, 'meetings', activeMeeting.id, 'participants'), limit(100)),
      (snap) => setParticipants(snap.docs.map((d) => d.data() as ParticipantDoc)),
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `meetings/${activeMeeting.id}/participants`)
    );
  }, [activeMeeting?.id, firebaseUser, isVerified]);

  const myParticipantRecord = participants.find((p) => p.uid === firebaseUser?.uid);
  const canViewMeetingChat = Boolean(
    activeMeeting &&
      firebaseUser &&
      (activeMeeting.hostUid === firebaseUser.uid || myParticipantRecord?.status === 'admitted')
  );

  useEffect(() => {
    if (!activeMeeting || !firebaseUser || !isVerified || !canViewMeetingChat) {
      setChatMessages([]);
      return;
    }

    return onSnapshot(
      query(
        collection(db, 'meetings', activeMeeting.id, 'chat'),
        orderBy('createdAt', 'asc'),
        limit(100)
      ),
      (snap) => setChatMessages(snap.docs.map((d) => d.data() as MeetingChatDoc)),
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `meetings/${activeMeeting.id}/chat`)
    );
  }, [activeMeeting?.id, firebaseUser, isVerified, canViewMeetingChat]);

  const createMeeting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || title.trim().length < 2) return;
    setError(null);

    const id = createClientId('mtg');
    const inviteCode = Math.random().toString(36).slice(2, 8).toUpperCase();
    const docData: MeetingDoc = {
      id,
      title: title.trim().slice(0, 120),
      hostUid: firebaseUser.uid,
      hostName: profile.fullName,
      roomName: `meeting_${id}`,
      inviteCode,
      waitingRoomEnabled,
      status: 'live',
      maxCapacity: 100,
    };

    try {
      await setDoc(doc(db, 'meetings', id), {
        ...docData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'meetings', id, 'participants', firebaseUser.uid), {
        uid: firebaseUser.uid,
        meetingId: id,
        fullName: profile.fullName,
        status: 'admitted',
        handRaised: false,
        role: 'host',
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setActiveMeeting(docData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create meeting.');
    }
  };

  const joinMeeting = async (meeting: MeetingDoc) => {
    if (!firebaseUser || !profile) return;
    setError(null);
    const isHost = meeting.hostUid === firebaseUser.uid;
    const initialStatus = isHost || !meeting.waitingRoomEnabled ? 'admitted' : 'waiting';

    try {
      await setDoc(doc(db, 'meetings', meeting.id, 'participants', firebaseUser.uid), {
        uid: firebaseUser.uid,
        meetingId: meeting.id,
        fullName: profile.fullName,
        status: initialStatus,
        handRaised: false,
        role: isHost ? 'host' : 'participant',
        updatedAt: serverTimestamp(),
      });
      setActiveMeeting(meeting);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to join meeting.');
    }
  };

  const joinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setError(null);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'meetings'),
          where('inviteCode', '==', joinCode.trim().toUpperCase()),
          limit(1)
        )
      );
      if (snap.empty) {
        setError(language === 'so' ? 'Koodhka shirka lama helin.' : 'Meeting code not found.');
        return;
      }
      await joinMeeting(snap.docs[0].data() as MeetingDoc);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lookup failed.');
    }
  };

  const myParticipant = participants.find((p) => p.uid === firebaseUser?.uid);
  const isHost = Boolean(activeMeeting && firebaseUser && activeMeeting.hostUid === firebaseUser.uid);
  const isAdmitted = isHost || myParticipant?.status === 'admitted';

  const sendMeetingChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMeeting || !firebaseUser || !profile || !chatDraft.trim()) return;
    const msgId = createClientId('mchat');
    await setDoc(doc(db, 'meetings', activeMeeting.id, 'chat', msgId), {
      id: msgId,
      meetingId: activeMeeting.id,
      senderUid: firebaseUser.uid,
      senderName: profile.fullName,
      text: chatDraft.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    setChatDraft('');
  };

  return (
    <AppShell
      title={t.pages.meetings.title}
      subtitle={t.pages.meetings.subtitle}
      hideMobileBottomNav={Boolean(activeMeeting)}
    >
      {!authReady ? (
        <StateView variant="loading" title={t.states.loading} />
      ) : !firebaseUser ? (
        <StateView
          variant="empty"
          title={language === 'so' ? 'Soo gal akoonkaaga' : 'Sign in required'}
          description={t.auth.loginSubtitle}
          actionLabel={t.nav.signIn}
          onAction={() => navigate('/login')}
        />
      ) : (
        <div className="space-y-6 animate-fade-up">
          {!capabilities?.livekitConfigured && (
            <StateView variant="empty" title="LiveKit" description={t.states.livekitRequiredBody} />
          )}

          {error && <StateView variant="error" title={t.states.errorTitle} description={error} />}

          {!activeMeeting && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card>
                <form onSubmit={createMeeting} className="space-y-4">
                  <h2 className="text-base font-semibold">
                    {language === 'so' ? 'Abuur Shir Cusub' : 'Create Online Meeting'}
                  </h2>
                  <Input
                    label={language === 'so' ? 'Cinwaanka shirka' : 'Meeting title'}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Midnimo Weekly Sync"
                    required
                  />
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={waitingRoomEnabled}
                      onChange={(e) => setWaitingRoomEnabled(e.target.checked)}
                      className="w-4 h-4 accent-[#0D9488]"
                    />
                    <span>
                      {language === 'so'
                        ? 'Daar qolka sugitaanka (Waiting room)'
                        : 'Enable waiting room'}
                    </span>
                  </label>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {language === 'so'
                      ? 'Qaab-dhismeedku wuxuu taageeraa ilaa 100 qof marka adeegga LiveKit iyo bandwidth-ku oggolaadaan.'
                      : 'Architected for up to 100 participants when supported by your LiveKit deployment and server capacity.'}
                  </p>
                  <Button type="submit" variant="primary" disabled={!isVerified}>
                    <Video className="w-4 h-4" />
                    <span>{language === 'so' ? 'Bilow Shirka' : 'Start Meeting'}</span>
                  </Button>
                </form>
              </Card>

              <Card>
                <form onSubmit={joinByCode} className="space-y-4">
                  <h2 className="text-base font-semibold">
                    {language === 'so' ? 'Ku biir Koodhka Shirka' : 'Join by Invite Code'}
                  </h2>
                  <Input
                    label={language === 'so' ? 'Koodhka martiqaadka' : 'Invite code'}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="AB12CD"
                    required
                  />
                  <Button type="submit" variant="teal" disabled={!isVerified}>
                    {language === 'so' ? 'Ku biir' : 'Join Meeting'}
                  </Button>
                </form>
              </Card>
            </div>
          )}

          {activeMeeting && (
            <div className="space-y-5">
              <Card className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold">{activeMeeting.title}</h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {language === 'so' ? 'Koodhka' : 'Invite Code'}:{' '}
                    <span className="font-mono font-semibold">{activeMeeting.inviteCode}</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const link = `${window.location.origin}/meetings?code=${activeMeeting.inviteCode}`;
                      void navigator.clipboard.writeText(link);
                      setCopiedId(activeMeeting.id);
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>
                      {copiedId === activeMeeting.id
                        ? language === 'so'
                          ? 'La koobiyay'
                          : 'Copied'
                        : language === 'so'
                        ? 'Koobi xiriirka'
                        : 'Copy invite link'}
                    </span>
                  </Button>

                  <Button
                    size="sm"
                    variant={myParticipant?.handRaised ? 'teal' : 'secondary'}
                    onClick={() =>
                      void updateDoc(
                        doc(db, 'meetings', activeMeeting.id, 'participants', firebaseUser.uid),
                        {
                          handRaised: !myParticipant?.handRaised,
                          updatedAt: serverTimestamp(),
                        }
                      )
                    }
                  >
                    <Hand className="w-3.5 h-3.5" />
                    <span>{language === 'so' ? 'Gacanta taag' : 'Raise hand'}</span>
                  </Button>

                  {isHost && (
                    <Button size="sm" variant="danger" onClick={() => setConfirmEndOpen(true)}>
                      {language === 'so' ? 'Dhamee shirka' : 'End meeting'}
                    </Button>
                  )}
                </div>
              </Card>

              {!isAdmitted ? (
                <StateView
                  variant="loading"
                  title={
                    myParticipant?.status === 'removed'
                      ? language === 'so'
                        ? 'Marti-geliyaha ayaa kaa saaray shirka'
                        : 'Removed by host'
                      : language === 'so'
                      ? 'Waxaad ku jirtaa qolka sugitaanka'
                      : 'Waiting for host admission'
                  }
                  actionLabel={language === 'so' ? 'Ka bax' : 'Leave'}
                  onAction={() => setActiveMeeting(null)}
                />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-8 space-y-5">
                    {capabilities?.livekitConfigured ? (
                      <LiveKitRoomPanel
                        roomName={activeMeeting.roomName}
                        participantName={profile?.fullName || 'Participant'}
                        initialVideo
                        isHost={isHost}
                        language={language}
                        onLeave={() => {
                          void updateDoc(
                            doc(db, 'meetings', activeMeeting.id, 'participants', firebaseUser.uid),
                            { status: 'left', updatedAt: serverTimestamp() }
                          );
                          setActiveMeeting(null);
                        }}
                      />
                    ) : (
                      <StateView
                        variant="empty"
                        title="LiveKit Media"
                        description={t.states.livekitRequiredBody}
                      />
                    )}
                  </div>

                  <div className="lg:col-span-4 space-y-5">
                    <Card className="space-y-3">
                      <h3 className="text-sm font-semibold">
                        {language === 'so' ? 'Ka qaybgalayaasha' : 'Participants'} ({participants.length})
                      </h3>
                      <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F] max-h-52 overflow-y-auto">
                        {participants.map((p) => (
                          <div key={p.uid} className="py-2 flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <AvatarBadge name={p.fullName} size="xs" />
                              <span className="truncate font-medium">
                                {p.fullName} {p.handRaised ? '✋' : ''} · {p.status}
                              </span>
                            </div>
                            {isHost && p.uid !== firebaseUser.uid && (
                              <div className="flex items-center gap-1 shrink-0">
                                {p.status === 'waiting' && (
                                  <button
                                    type="button"
                                    aria-label="Admit participant"
                                    onClick={() =>
                                      void updateDoc(
                                        doc(db, 'meetings', activeMeeting.id, 'participants', p.uid),
                                        { status: 'admitted', updatedAt: serverTimestamp() }
                                      )
                                    }
                                    className="p-1 text-[#16A34A] cursor-pointer"
                                  >
                                    <UserCheck className="w-4 h-4" />
                                  </button>
                                )}
                                {p.status !== 'removed' && (
                                  <button
                                    type="button"
                                    aria-label="Remove participant"
                                    onClick={() =>
                                      void updateDoc(
                                        doc(db, 'meetings', activeMeeting.id, 'participants', p.uid),
                                        { status: 'removed', updatedAt: serverTimestamp() }
                                      )
                                    }
                                    className="p-1 text-[#DC2626] cursor-pointer"
                                  >
                                    <UserX className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </Card>

                    <Card className="space-y-3">
                      <h3 className="text-sm font-semibold">
                        {language === 'so' ? 'Sheekada Shirka' : 'Meeting Chat'}
                      </h3>
                      <div className="space-y-2 max-h-48 overflow-y-auto text-xs">
                        {chatMessages.map((m) => (
                          <div key={m.id}>
                            <span className="font-semibold">{m.senderName}: </span>
                            <span>{m.text}</span>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={sendMeetingChat} className="flex gap-2">
                        <input
                          type="text"
                          value={chatDraft}
                          onChange={(e) => setChatDraft(e.target.value)}
                          placeholder={language === 'so' ? 'Fariin qor...' : 'Message...'}
                          className="flex-1 min-h-[38px] px-3 rounded-xl text-xs bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F]"
                        />
                        <Button type="submit" size="sm" variant="primary">
                          <Send className="w-3.5 h-3.5" />
                        </Button>
                      </form>
                    </Card>
                  </div>
                </div>
              )}
            </div>
          )}

          {!activeMeeting && (
            <Card className="space-y-3">
              <h2 className="text-base font-semibold">
                {language === 'so' ? 'Shirarka Socda' : 'Active Meetings'}
              </h2>
              {meetings.length === 0 ? (
                <StateView
                  variant="empty"
                  title={language === 'so' ? 'Shirar ma jiraan' : 'No active meetings'}
                />
              ) : (
                <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F]">
                  {meetings.map((m) => (
                    <div key={m.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold">{m.title}</p>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {m.hostName} · <span className="font-mono">{m.inviteCode}</span>
                        </p>
                      </div>
                      <Button size="sm" variant="teal" onClick={() => void joinMeeting(m)}>
                        {language === 'so' ? 'Ku biir' : 'Join'}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmEndOpen}
        title={language === 'so' ? 'Dhamee shirka dhammaan?' : 'End meeting for everyone?'}
        description={
          language === 'so'
            ? 'Shirkan waa la xiri doonaa dhammaan ka qaybgalayaasha.'
            : 'This will close the meeting room for all participants.'
        }
        confirmLabel={language === 'so' ? 'Haa, dhamee' : 'End meeting'}
        cancelLabel={language === 'so' ? 'Jooji' : 'Cancel'}
        variant="danger"
        onConfirm={async () => {
          if (!activeMeeting) return;
          await updateDoc(doc(db, 'meetings', activeMeeting.id), {
            status: 'ended',
            updatedAt: serverTimestamp(),
          });
          setConfirmEndOpen(false);
          setActiveMeeting(null);
        }}
        onCancel={() => setConfirmEndOpen(false)}
      />
    </AppShell>
  );
}
