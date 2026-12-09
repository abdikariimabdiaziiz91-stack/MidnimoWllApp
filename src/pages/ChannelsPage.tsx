import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Flag, Plus, Radio, Search, Send, UserCheck, UserPlus, X } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AppShell } from '../components/layout/AppShell';
import { AvatarBadge } from '../components/ui/AvatarBadge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { createClientId, submitReport } from '../lib/socialService';

interface ChannelDoc {
  id: string;
  name: string;
  handle: string;
  description: string;
  ownerUid: string;
  isPublic: boolean;
  followerCount: number;
}

interface ChannelPostDoc {
  id: string;
  channelId: string;
  authorUid: string;
  authorName: string;
  text: string;
}

export function ChannelsPage() {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser, profile, isVerified } = useAuth();
  const navigate = useNavigate();

  const [channels, setChannels] = useState<ChannelDoc[]>([]);
  const [selected, setSelected] = useState<ChannelDoc | null>(null);
  const [posts, setPosts] = useState<ChannelPostDoc[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isChannelAdmin, setIsChannelAdmin] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [desc, setDesc] = useState('');
  const [postDraft, setPostDraft] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isVerified) return;
    return onSnapshot(
      query(collection(db, 'channels'), where('isPublic', '==', true), limit(50)),
      (snap) => setChannels(snap.docs.map((d) => d.data() as ChannelDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, 'channels')
    );
  }, [authReady, firebaseUser, isVerified]);

  useEffect(() => {
    if (!selected || !firebaseUser || !isVerified) {
      setPosts([]);
      setIsFollowing(false);
      setIsChannelAdmin(false);
      return;
    }

    const cid = selected.id;
    const unsubPosts = onSnapshot(
      query(collection(db, 'channels', cid, 'posts'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => setPosts(snap.docs.map((d) => d.data() as ChannelPostDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, `channels/${cid}/posts`)
    );

    void getDoc(doc(db, 'channels', cid, 'followers', firebaseUser.uid)).then((s) =>
      setIsFollowing(s.exists())
    );
    void getDoc(doc(db, 'channels', cid, 'admins', firebaseUser.uid)).then((s) =>
      setIsChannelAdmin(s.exists())
    );

    return unsubPosts;
  }, [selected?.id, firebaseUser, isVerified]);

  const createChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || name.trim().length < 2) return;
    const cleanHandle = handle.trim().replace(/[^a-zA-Z0-9_]/g, '').slice(0, 40);
    if (cleanHandle.length < 3) {
      setFeedback({
        type: 'error',
        text:
          language === 'so'
            ? 'Aqoonsiga (@handle) waa inuu ahaadaa ugu yaraan 3 xaraf.'
            : 'Channel handle must be at least 3 alphanumeric characters.',
      });
      return;
    }
    setFeedback(null);
    const cid = createClientId('chn');
    const newCh: ChannelDoc = {
      id: cid,
      name: name.trim().slice(0, 100),
      handle: cleanHandle,
      description: desc.trim().slice(0, 500),
      ownerUid: firebaseUser.uid,
      isPublic: true,
      followerCount: 1,
    };

    try {
      await setDoc(doc(db, 'channels', cid), {
        ...newCh,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const batch = writeBatch(db);
      batch.set(doc(db, 'channels', cid, 'admins', firebaseUser.uid), {
        uid: firebaseUser.uid,
        channelId: cid,
        role: 'owner',
        addedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'channels', cid, 'followers', firebaseUser.uid), {
        uid: firebaseUser.uid,
        channelId: cid,
        followedAt: serverTimestamp(),
      });
      await batch.commit();
      setName('');
      setHandle('');
      setDesc('');
      setShowCreateForm(false);
      setSelected(newCh);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create channel.',
      });
    }
  };

  const toggleFollow = async () => {
    if (!selected || !firebaseUser) return;
    const cid = selected.id;
    if (isFollowing) {
      await deleteDoc(doc(db, 'channels', cid, 'followers', firebaseUser.uid));
      await updateDoc(doc(db, 'channels', cid), {
        followerCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      setIsFollowing(false);
    } else {
      await setDoc(doc(db, 'channels', cid, 'followers', firebaseUser.uid), {
        uid: firebaseUser.uid,
        channelId: cid,
        followedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'channels', cid), {
        followerCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      setIsFollowing(true);
    }
  };

  const publishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !firebaseUser || !profile || !postDraft.trim()) return;
    const pid = createClientId('post');
    await setDoc(doc(db, 'channels', selected.id, 'posts', pid), {
      id: pid,
      channelId: selected.id,
      authorUid: firebaseUser.uid,
      authorName: profile.fullName,
      text: postDraft.trim().slice(0, 5000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setPostDraft('');
  };

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return channels;
    return channels.filter(
      (c) => c.name.toLowerCase().includes(q) || c.handle.toLowerCase().includes(q)
    );
  }, [channels, searchQuery]);

  return (
    <AppShell
      title={t.pages.channels.title}
      subtitle={t.pages.channels.subtitle}
      fullBleed
      hideMobileBottomNav={Boolean(selected)}
      actions={
        firebaseUser ? (
          <Button
            size="sm"
            variant="primary"
            disabled={!isVerified}
            onClick={() => setShowCreateForm(!showCreateForm)}
          >
            <Plus className="w-4 h-4" />
            <span>{language === 'so' ? 'Kanaal Cusub' : 'New Channel'}</span>
          </Button>
        ) : undefined
      }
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
        <div className="flex-1 flex min-h-0 h-[calc(100dvh-54px)] lg:h-[calc(100vh-64px)] overflow-hidden">
          {/* Middle Column: Channels Directory & Create */}
          <section
            aria-label={t.nav.channels}
            className={`${
              selected ? 'hidden lg:flex' : 'flex'
            } w-full lg:w-[340px] xl:w-[360px] shrink-0 flex-col border-r border-[#DCE4F0] dark:border-[#1D2F4F] bg-white dark:bg-[#0B1528] h-full`}
          >
            <div className="p-3 border-b border-[#DCE4F0] dark:border-[#1D2F4F] space-y-2.5 shrink-0">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={language === 'so' ? 'Raadi kanaalada...' : 'Search channels...'}
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl text-sm bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(!showCreateForm)}
                  aria-label={language === 'so' ? 'Abuur kanaal' : 'Create channel'}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#1D4ED8] dark:bg-[#2563EB] text-white hover:opacity-90 cursor-pointer shrink-0"
                >
                  {showCreateForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
              </div>

              {showCreateForm && (
                <form
                  onSubmit={createChannel}
                  className="p-3 rounded-xl bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] space-y-3 animate-fade-up"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0D9488] dark:text-[#14B8A6]">
                    {language === 'so' ? 'Abuur Kanaal' : 'Create Broadcast Channel'}
                  </p>
                  <Input
                    label={language === 'so' ? 'Magaca kanaalka' : 'Channel name'}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                  <Input
                    label={language === 'so' ? 'Aqoonsiga (@handle)' : 'Handle'}
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    placeholder="midnimo_news"
                    required
                  />
                  <Input
                    label={language === 'so' ? 'Sharaxaad' : 'Description'}
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                  />
                  <Button type="submit" variant="primary" size="sm" fullWidth disabled={!isVerified}>
                    <Radio className="w-4 h-4" />
                    <span>{language === 'so' ? 'Abuur Kanaal' : 'Create Channel'}</span>
                  </Button>
                </form>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#DCE4F0]/60 dark:divide-[#1D2F4F]/60">
              {filteredChannels.length === 0 ? (
                <div className="p-6 text-center">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {language === 'so' ? 'Weli kanaalo ma jiraan.' : 'No channels yet.'}
                  </p>
                </div>
              ) : (
                filteredChannels.map((ch) => {
                  const active = selected?.id === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setSelected(ch);
                        setFeedback(null);
                      }}
                      className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1D4ED8]/10 dark:bg-[#1E3A8A]/40'
                          : 'hover:bg-[#F8FAFC] dark:hover:bg-[#101E36]'
                      }`}
                    >
                      <AvatarBadge name={ch.name} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{ch.name}</p>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate tabular-nums">
                          @{ch.handle} · {ch.followerCount}{' '}
                          {language === 'so' ? 'raacayaal' : 'followers'}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Column: Selected Channel Broadcast Feed */}
          <section
            aria-label="Channel stream"
            className={`${
              selected ? 'flex' : 'hidden lg:flex'
            } flex-1 min-w-0 flex-col bg-[#F4F7FB] dark:bg-[#060D1A] h-full`}
          >
            {feedback && (
              <div
                className={`px-4 py-2.5 text-xs flex items-center justify-between gap-2 border-b ${
                  feedback.type === 'error'
                    ? 'border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2A0E12] text-[#991B1B] dark:text-[#FECACA]'
                    : 'border-[#A7F3D0] dark:border-[#065F46] bg-[#ECFDF5] dark:bg-[#062E26] text-[#065F46] dark:text-[#A7F3D0]'
                }`}
              >
                <span>{feedback.text}</span>
                <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {!selected ? (
              <div className="flex-1 flex items-center justify-center p-8 text-center">
                <div className="max-w-sm space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#0B1528] border border-[#DCE4F0] dark:border-[#1D2F4F] flex items-center justify-center mx-auto text-[#1D4ED8] dark:text-[#14B8A6]">
                    <Radio className="w-7 h-7" />
                  </div>
                  <h2 className="text-lg font-bold font-display">
                    {language === 'so' ? 'Dooro kanaal' : 'Select a channel'}
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {t.pages.channels.subtitle}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <header className="h-[60px] px-3 sm:px-5 flex items-center justify-between gap-2 border-b border-[#DCE4F0] dark:border-[#1D2F4F] bg-white/95 dark:bg-[#0B1528]/95 backdrop-blur-md shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      aria-label="Back to channels"
                      className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#334155] dark:text-[#E2E8F0] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]"
                    >
                      <ArrowLeft className="w-5 h-5" />
                    </button>
                    <AvatarBadge name={selected.name} size="sm" />
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold truncate">{selected.name}</h2>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate tabular-nums">
                        @{selected.handle} · {selected.followerCount}{' '}
                        {language === 'so' ? 'raacayaal' : 'followers'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant={isFollowing ? 'secondary' : 'teal'}
                      onClick={() => void toggleFollow()}
                    >
                      {isFollowing ? (
                        <UserCheck className="w-3.5 h-3.5" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isFollowing
                          ? language === 'so'
                            ? 'Waad raacdaa'
                            : 'Following'
                          : language === 'so'
                          ? 'Raac'
                          : 'Follow'}
                      </span>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label="Report channel"
                      onClick={async () => {
                        await submitReport({
                          reporterUid: firebaseUser.uid,
                          targetType: 'channel',
                          targetId: selected.id,
                          reason: 'Channel moderation report',
                          details: `Reported channel @${selected.handle}`,
                          reportedTextExcerpt: selected.description,
                        });
                        setFeedback({
                          type: 'success',
                          text:
                            language === 'so'
                              ? 'Warbixinta kanaalka waa la diray.'
                              : 'Channel report submitted for review.',
                        });
                      }}
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </header>

                <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5 space-y-4">
                  <div className="max-w-2xl mx-auto space-y-4">
                    {selected.description && (
                      <Card padding="sm" className="text-xs text-[#475569] dark:text-[#94A3B8]">
                        {selected.description}
                      </Card>
                    )}

                    {isChannelAdmin && (
                      <Card>
                        <form onSubmit={publishPost} className="space-y-3">
                          <textarea
                            rows={3}
                            value={postDraft}
                            onChange={(e) => setPostDraft(e.target.value)}
                            placeholder={
                              language === 'so'
                                ? 'Daabac qoraal kanaalka ah...'
                                : 'Publish an announcement...'
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                          />
                          <div className="flex justify-end">
                            <Button type="submit" size="sm" variant="primary">
                              <Send className="w-3.5 h-3.5" />
                              <span>{language === 'so' ? 'Daabac' : 'Publish'}</span>
                            </Button>
                          </div>
                        </form>
                      </Card>
                    )}

                    {posts.length === 0 ? (
                      <StateView
                        variant="empty"
                        title={language === 'so' ? 'Weli qoraallo ma jiraan' : 'No channel posts yet'}
                      />
                    ) : (
                      posts.map((p) => (
                        <Card key={p.id} className="space-y-1.5 animate-fade-up">
                          <p className="text-xs font-semibold text-[#0D9488] dark:text-[#14B8A6]">
                            {p.authorName}
                          </p>
                          <p className="text-sm whitespace-pre-wrap leading-relaxed">{p.text}</p>
                        </Card>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
