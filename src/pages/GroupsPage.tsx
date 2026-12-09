import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  Info,
  Paperclip,
  Plus,
  Search,
  Send,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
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
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { AppShell } from '../components/layout/AppShell';
import { AvatarBadge } from '../components/ui/AvatarBadge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Input } from '../components/ui/Input';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import { createClientId, createNotification, FriendEdgeDoc } from '../lib/socialService';
import { isSafeHttpUrl, validateUploadFile } from '../lib/urlSafety';

interface GroupMembershipRef {
  uid: string;
  groupId: string;
  groupName: string;
  role: 'owner' | 'admin' | 'member';
}

interface GroupDoc {
  id: string;
  name: string;
  description: string;
  avatarUrl?: string;
  ownerUid: string;
  allowMemberInvite: boolean;
  allowMemberMedia: boolean;
  memberCount: number;
}

interface GroupMemberDoc {
  uid: string;
  groupId: string;
  role: 'owner' | 'admin' | 'member';
  fullName: string;
  username: string;
}

interface GroupMessageDoc {
  id: string;
  groupId: string;
  senderUid: string;
  senderName: string;
  type: 'text' | 'image' | 'document';
  text: string;
  mediaUrl?: string;
  fileName?: string;
  deleted: boolean;
}

export function GroupsPage() {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser, profile, isVerified } = useAuth();
  const navigate = useNavigate();

  const [memberships, setMemberships] = useState<GroupMembershipRef[]>([]);
  const [friends, setFriends] = useState<FriendEdgeDoc[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<GroupDoc | null>(null);
  const [members, setMembers] = useState<GroupMemberDoc[]>([]);
  const [messages, setMessages] = useState<GroupMessageDoc[]>([]);

  const [groupSearch, setGroupSearch] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [confirmRemoveMember, setConfirmRemoveMember] = useState<GroupMemberDoc | null>(null);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [draft, setDraft] = useState('');
  const [inviteUid, setInviteUid] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isVerified) return;
    const uid = firebaseUser.uid;
    const unsubG = onSnapshot(
      query(collection(db, 'users', uid, 'groupMemberships'), limit(50)),
      (snap) => setMemberships(snap.docs.map((d) => d.data() as GroupMembershipRef)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/groupMemberships`)
    );
    const unsubF = onSnapshot(
      query(collection(db, 'users', uid, 'friends'), limit(100)),
      (snap) => setFriends(snap.docs.map((d) => d.data() as FriendEdgeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/friends`)
    );
    return () => {
      unsubG();
      unsubF();
    };
  }, [authReady, firebaseUser, isVerified]);

  const openGroup = async (groupId: string) => {
    setError(null);
    const snap = await getDoc(doc(db, 'groups', groupId));
    if (snap.exists()) {
      setSelectedGroup(snap.data() as GroupDoc);
      setInfoOpen(false);
    }
  };

  useEffect(() => {
    if (!selectedGroup || !firebaseUser || !isVerified) {
      setMembers([]);
      setMessages([]);
      return;
    }
    const gid = selectedGroup.id;
    const unsubG = onSnapshot(
      doc(db, 'groups', gid),
      (snap) => {
        if (snap.exists()) setSelectedGroup(snap.data() as GroupDoc);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `groups/${gid}`)
    );
    const unsubM = onSnapshot(
      query(collection(db, 'groups', gid, 'members'), limit(100)),
      (snap) => setMembers(snap.docs.map((d) => d.data() as GroupMemberDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, `groups/${gid}/members`)
    );
    const unsubMsgs = onSnapshot(
      query(collection(db, 'groups', gid, 'messages'), orderBy('createdAt', 'asc'), limit(100)),
      (snap) => setMessages(snap.docs.map((d) => d.data() as GroupMessageDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, `groups/${gid}/messages`)
    );
    return () => {
      unsubG();
      unsubM();
      unsubMsgs();
    };
  }, [selectedGroup?.id, firebaseUser, isVerified]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedGroup?.id]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || newName.trim().length < 2) return;
    setError(null);
    setCreating(true);
    const gid = createClientId('grp');

    try {
      let avatarUrl: string | undefined;
      if (avatarFile) {
        const fileErr = validateUploadFile(avatarFile, 'avatar');
        if (fileErr) {
          setError(fileErr);
          setCreating(false);
          return;
        }
        const storageRef = ref(storage, `groups/${gid}/avatar_${Date.now()}`);
        await uploadBytes(storageRef, avatarFile);
        avatarUrl = await getDownloadURL(storageRef);
      }

      const groupPayload: Record<string, unknown> = {
        id: gid,
        name: newName.trim().slice(0, 100),
        description: newDesc.trim().slice(0, 500),
        ownerUid: firebaseUser.uid,
        allowMemberInvite: true,
        allowMemberMedia: true,
        memberCount: 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (avatarUrl) groupPayload.avatarUrl = avatarUrl;

      await setDoc(doc(db, 'groups', gid), groupPayload);
      const batch = writeBatch(db);
      batch.set(doc(db, 'groups', gid, 'members', firebaseUser.uid), {
        uid: firebaseUser.uid,
        groupId: gid,
        role: 'owner',
        fullName: profile.fullName,
        username: profile.username,
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', firebaseUser.uid, 'groupMemberships', gid), {
        uid: firebaseUser.uid,
        groupId: gid,
        groupName: newName.trim().slice(0, 100),
        role: 'owner',
        joinedAt: serverTimestamp(),
      });
      await batch.commit();

      setNewName('');
      setNewDesc('');
      setAvatarFile(null);
      setShowCreateForm(false);
      await openGroup(gid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create group.');
    } finally {
      setCreating(false);
    }
  };

  const handleInviteFriend = async () => {
    if (!selectedGroup || !inviteUid || !firebaseUser || !profile) return;
    const friend = friends.find((f) => f.friendUid === inviteUid);
    if (!friend) return;
    setError(null);
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'groups', selectedGroup.id, 'members', friend.friendUid), {
        uid: friend.friendUid,
        groupId: selectedGroup.id,
        role: 'member',
        fullName: friend.fullName,
        username: friend.username,
        joinedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'users', friend.friendUid, 'groupMemberships', selectedGroup.id), {
        uid: friend.friendUid,
        groupId: selectedGroup.id,
        groupName: selectedGroup.name,
        role: 'member',
        joinedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'groups', selectedGroup.id), {
        memberCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      await createNotification({
        recipientUid: friend.friendUid,
        actorUid: firebaseUser.uid,
        type: 'group_invite',
        title: selectedGroup.name,
        body: `${profile.fullName} added you to ${selectedGroup.name}.`,
        link: '/groups',
      });
      setInviteUid('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to invite member.');
    }
  };

  const handleRemoveMember = async (memberUid: string) => {
    if (!selectedGroup) return;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'groups', selectedGroup.id, 'members', memberUid));
    batch.delete(doc(db, 'users', memberUid, 'groupMemberships', selectedGroup.id));
    batch.update(doc(db, 'groups', selectedGroup.id), {
      memberCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  };

  const toggleMemberAdmin = async (m: GroupMemberDoc) => {
    if (!selectedGroup || m.role === 'owner') return;
    const nextRole = m.role === 'admin' ? 'member' : 'admin';
    const batch = writeBatch(db);
    batch.update(doc(db, 'groups', selectedGroup.id, 'members', m.uid), { role: nextRole });
    batch.update(doc(db, 'users', m.uid, 'groupMemberships', selectedGroup.id), {
      role: nextRole,
    });
    await batch.commit();
  };

  const sendGroupMessage = async (
    type: 'text' | 'image' | 'document',
    text: string,
    mediaUrl?: string,
    fileName?: string
  ) => {
    if (!selectedGroup || !firebaseUser || !profile) return;
    const msgId = createClientId('gmsg');
    const payload: Record<string, unknown> = {
      id: msgId,
      groupId: selectedGroup.id,
      senderUid: firebaseUser.uid,
      senderName: profile.fullName,
      type,
      text: text.slice(0, 4000),
      deleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (mediaUrl) payload.mediaUrl = mediaUrl;
    if (fileName) payload.fileName = fileName;
    await setDoc(doc(db, 'groups', selectedGroup.id, 'messages', msgId), payload);
  };

  const filteredMemberships = useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    if (!q) return memberships;
    return memberships.filter((g) => g.groupName.toLowerCase().includes(q));
  }, [memberships, groupSearch]);

  const myRole = members.find((m) => m.uid === firebaseUser?.uid)?.role;
  const isAdmin = myRole === 'owner' || myRole === 'admin';

  return (
    <AppShell
      title={t.pages.groups.title}
      subtitle={t.pages.groups.subtitle}
      fullBleed
      hideMobileBottomNav={Boolean(selectedGroup)}
      actions={
        firebaseUser ? (
          <Button
            size="sm"
            variant="primary"
            disabled={!isVerified}
            onClick={() => setShowCreateForm(!showCreateForm)}
          >
            <Plus className="w-4 h-4" />
            <span>{language === 'so' ? 'Koox Cusub' : 'New Group'}</span>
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
          {/* Middle Column: Group Search, Create & List */}
          <section
            aria-label={t.nav.groups}
            className={`${
              selectedGroup ? 'hidden lg:flex' : 'flex'
            } w-full lg:w-[340px] xl:w-[360px] shrink-0 flex-col border-r border-[#DCE4F0] dark:border-[#1D2F4F] bg-white dark:bg-[#0B1528] h-full`}
          >
            <div className="p-3 border-b border-[#DCE4F0] dark:border-[#1D2F4F] space-y-2.5 shrink-0">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={groupSearch}
                    onChange={(e) => setGroupSearch(e.target.value)}
                    placeholder={language === 'so' ? 'Raadi kooxahaaga...' : 'Search your groups...'}
                    className="w-full min-h-[40px] pl-9 pr-3 rounded-xl text-sm bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(!showCreateForm)}
                  aria-label={language === 'so' ? 'Abuur koox cusub' : 'Create group'}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#1D4ED8] dark:bg-[#2563EB] text-white hover:opacity-90 cursor-pointer shrink-0"
                >
                  {showCreateForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                </button>
              </div>

              {showCreateForm && (
                <form
                  onSubmit={handleCreateGroup}
                  className="p-3 rounded-xl bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] space-y-3 animate-fade-up"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0D9488] dark:text-[#14B8A6]">
                    {language === 'so' ? 'Abuur Koox Cusub' : 'Create Group'}
                  </p>
                  <Input
                    label={language === 'so' ? 'Magaca kooxda' : 'Group name'}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    required
                  />
                  <Input
                    label={language === 'so' ? 'Sharaxaad' : 'Description'}
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                  />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-[#64748B]"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    fullWidth
                    loading={creating}
                    disabled={!isVerified}
                  >
                    <Users className="w-4 h-4" />
                    <span>{language === 'so' ? 'Abuur Koox' : 'Create Group'}</span>
                  </Button>
                </form>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#DCE4F0]/60 dark:divide-[#1D2F4F]/60">
              {filteredMemberships.length === 0 ? (
                <div className="p-6 text-center space-y-3">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {language === 'so'
                      ? 'Weli koox ma lihid. Riix + si aad u abuurto koox.'
                      : 'No groups yet. Tap + above to create a group.'}
                  </p>
                </div>
              ) : (
                filteredMemberships.map((g) => {
                  const active = selectedGroup?.id === g.groupId;
                  return (
                    <button
                      key={g.groupId}
                      type="button"
                      onClick={() => void openGroup(g.groupId)}
                      className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#1D4ED8]/10 dark:bg-[#1E3A8A]/40'
                          : 'hover:bg-[#F8FAFC] dark:hover:bg-[#101E36]'
                      }`}
                    >
                      <AvatarBadge name={g.groupName} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{g.groupName}</p>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] capitalize">
                          {g.role}
                        </p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right Column: Active Group Chat & Info Inspector */}
          <section
            aria-label="Group conversation"
            className={`${
              selectedGroup ? 'flex' : 'hidden lg:flex'
            } flex-1 min-w-0 flex-col bg-[#F4F7FB] dark:bg-[#060D1A] h-full`}
          >
            {error && (
              <div className="p-3 border-b border-[#FECACA] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2A0E12] text-xs text-[#991B1B] dark:text-[#FECACA] flex items-center justify-between gap-2">
                <span>{error}</span>
                <button type="button" onClick={() => setError(null)} className="cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {!selectedGroup ? (
              <div className="flex-1 flex items-center justify-center p-8 text-center">
                <div className="max-w-sm space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#0B1528] border border-[#DCE4F0] dark:border-[#1D2F4F] flex items-center justify-center mx-auto text-[#1D4ED8] dark:text-[#14B8A6]">
                    <Users className="w-7 h-7" />
                  </div>
                  <h2 className="text-lg font-bold font-display">
                    {language === 'so' ? 'Dooro koox' : 'Select a group'}
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {t.pages.groups.subtitle}
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex min-h-0 overflow-hidden">
                <div className="flex-1 flex flex-col min-w-0">
                  {/* Sticky Group Top Header */}
                  <header className="h-[60px] px-3 sm:px-5 flex items-center justify-between gap-2 border-b border-[#DCE4F0] dark:border-[#1D2F4F] bg-white/95 dark:bg-[#0B1528]/95 backdrop-blur-md shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedGroup(null);
                          setInfoOpen(false);
                        }}
                        aria-label="Back to groups"
                        className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#334155] dark:text-[#E2E8F0] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setInfoOpen(!infoOpen)}
                        className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                      >
                        <AvatarBadge
                          name={selectedGroup.name}
                          avatarUrl={selectedGroup.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <h2 className="text-sm font-bold truncate">{selectedGroup.name}</h2>
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate tabular-nums">
                            {members.length} {language === 'so' ? 'xubnood' : 'members'}
                          </p>
                        </div>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setInfoOpen(!infoOpen)}
                      aria-label={language === 'so' ? 'Xogta kooxda' : 'Group details'}
                      className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer ${
                        infoOpen
                          ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#14B8A6]'
                          : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]'
                      }`}
                    >
                      <Info className="w-4 h-4" />
                    </button>
                  </header>

                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-3">
                    {messages.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-center p-6">
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {language === 'so' ? 'Weli fariimo ma jiraan.' : 'No group messages yet.'}
                        </p>
                      </div>
                    ) : (
                      messages.map((m) => {
                        const mine = m.senderUid === firebaseUser.uid;
                        return (
                          <div
                            key={m.id}
                            className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm space-y-1 shadow-xs ${
                                mine
                                  ? 'bg-[#1D4ED8] dark:bg-[#2563EB] text-white rounded-br-sm'
                                  : 'bg-white dark:bg-[#101E36] text-[#0B1528] dark:text-[#F1F5F9] border border-[#DCE4F0] dark:border-[#1D2F4F] rounded-bl-sm'
                              }`}
                            >
                              {!mine && (
                                <p className="text-[11px] font-semibold text-[#0D9488] dark:text-[#14B8A6]">
                                  {m.senderName}
                                </p>
                              )}
                              {m.type === 'image' && isSafeHttpUrl(m.mediaUrl) ? (
                                <a href={m.mediaUrl} target="_blank" rel="noopener noreferrer">
                                  <img
                                    src={m.mediaUrl}
                                    alt={m.fileName || 'Group image'}
                                    referrerPolicy="no-referrer"
                                    className="max-h-56 rounded-xl object-cover"
                                  />
                                </a>
                              ) : m.type === 'document' && isSafeHttpUrl(m.mediaUrl) ? (
                                <a
                                  href={m.mediaUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs underline"
                                >
                                  <FileText className="w-4 h-4" />
                                  <span>{m.fileName || 'Document'}</span>
                                </a>
                              ) : (
                                <p className="whitespace-pre-wrap break-words">{m.text}</p>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Sticky Composer */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!draft.trim()) return;
                      const txt = draft.trim();
                      setDraft('');
                      await sendGroupMessage('text', txt);
                    }}
                    className="p-3 sm:px-5 sm:py-3.5 border-t border-[#DCE4F0] dark:border-[#1D2F4F] bg-white dark:bg-[#0B1528] flex items-center gap-2 shrink-0"
                  >
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*,.pdf,.doc,.docx,.txt"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f || !selectedGroup) return;
                        const fileErr = validateUploadFile(f, 'attachment');
                        if (fileErr) {
                          setError(fileErr);
                          e.target.value = '';
                          return;
                        }
                        try {
                          const sRef = ref(
                            storage,
                            `groups/${selectedGroup.id}/${Date.now()}_${f.name}`
                          );
                          await uploadBytes(sRef, f);
                          const url = await getDownloadURL(sRef);
                          await sendGroupMessage(
                            f.type.startsWith('image/') ? 'image' : 'document',
                            f.name,
                            url,
                            f.name
                          );
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Group upload failed.');
                        } finally {
                          e.target.value = '';
                        }
                      }}
                    />
                    {(isAdmin || selectedGroup.allowMemberMedia) && (
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        aria-label="Attach media"
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] text-[#475569] dark:text-[#94A3B8] hover:border-[#14B8A6] cursor-pointer"
                      >
                        <Paperclip className="w-4 h-4" />
                      </button>
                    )}
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder={language === 'so' ? 'Fariin kooxda...' : 'Write to group...'}
                      className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl text-sm bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                    />
                    <Button type="submit" size="sm" variant="primary">
                      <Send className="w-4 h-4" />
                      <span className="hidden sm:inline">{language === 'so' ? 'Dir' : 'Send'}</span>
                    </Button>
                  </form>
                </div>

                {/* Group Info & Members Drawer/Panel */}
                {infoOpen && (
                  <>
                    <div
                      className="xl:hidden fixed inset-0 z-30 bg-black/45 backdrop-blur-xs"
                      onClick={() => setInfoOpen(false)}
                      aria-hidden="true"
                    />
                    <aside className="fixed inset-y-0 right-0 z-40 xl:static w-full sm:max-w-[340px] xl:w-[310px] shrink-0 bg-white dark:bg-[#0B1528] border-l border-[#DCE4F0] dark:border-[#1D2F4F] flex flex-col overflow-y-auto shadow-xl xl:shadow-none">
                      <div className="h-[60px] px-4 flex items-center justify-between border-b border-[#DCE4F0] dark:border-[#1D2F4F] shrink-0">
                        <h3 className="text-sm font-bold">
                          {language === 'so' ? 'Faahfaahinta Kooxda' : 'Group Info'}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setInfoOpen(false)}
                          aria-label="Close group info"
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#64748B] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-4 space-y-5">
                        <div className="text-center space-y-2">
                          <div className="flex justify-center">
                            <AvatarBadge
                              name={selectedGroup.name}
                              avatarUrl={selectedGroup.avatarUrl}
                              size="lg"
                            />
                          </div>
                          <h4 className="text-base font-bold">{selectedGroup.name}</h4>
                          {selectedGroup.description && (
                            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                              {selectedGroup.description}
                            </p>
                          )}
                        </div>

                        {(isAdmin || selectedGroup.allowMemberInvite) && (
                          <div className="space-y-2 pt-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F]">
                            <p className="text-xs font-semibold">
                              {language === 'so' ? 'Ku dar saaxiib' : 'Invite Friend'}
                            </p>
                            <div className="flex items-center gap-2">
                              <select
                                value={inviteUid}
                                onChange={(e) => setInviteUid(e.target.value)}
                                className="flex-1 min-w-0 min-h-[38px] px-2.5 rounded-xl text-xs bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F]"
                              >
                                <option value="">
                                  {language === 'so' ? 'Dooro saaxiib...' : 'Select friend...'}
                                </option>
                                {friends
                                  .filter((f) => !members.some((m) => m.uid === f.friendUid))
                                  .map((f) => (
                                    <option key={f.friendUid} value={f.friendUid}>
                                      {f.fullName} (@{f.username})
                                    </option>
                                  ))}
                              </select>
                              <Button
                                size="sm"
                                variant="teal"
                                disabled={!inviteUid}
                                onClick={() => void handleInviteFriend()}
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        )}

                        {isAdmin && (
                          <div className="space-y-2.5 pt-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F] text-xs">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={selectedGroup.allowMemberInvite}
                                onChange={(e) =>
                                  void updateDoc(doc(db, 'groups', selectedGroup.id), {
                                    allowMemberInvite: e.target.checked,
                                    updatedAt: serverTimestamp(),
                                  })
                                }
                              />
                              <span>
                                {language === 'so'
                                  ? 'Xubnuhu way martiqaadi karaan'
                                  : 'Allow members to invite'}
                              </span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={selectedGroup.allowMemberMedia}
                                onChange={(e) =>
                                  void updateDoc(doc(db, 'groups', selectedGroup.id), {
                                    allowMemberMedia: e.target.checked,
                                    updatedAt: serverTimestamp(),
                                  })
                                }
                              />
                              <span>
                                {language === 'so'
                                  ? 'Xubnuhu way wadaagi karaan faylal'
                                  : 'Allow members to share media'}
                              </span>
                            </label>
                          </div>
                        )}

                        <div className="space-y-2 pt-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F]">
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                            {language === 'so' ? 'Xubnaha' : 'Members'} ({members.length})
                          </p>
                          <div className="space-y-2">
                            {members.map((m) => (
                              <div
                                key={m.uid}
                                className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F4F7FB] dark:bg-[#101E36] text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <AvatarBadge name={m.fullName} size="xs" />
                                  <div className="min-w-0">
                                    <p className="font-semibold truncate">{m.fullName}</p>
                                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] capitalize">
                                      {m.role}
                                    </p>
                                  </div>
                                </div>
                                {isAdmin && m.role !== 'owner' && m.uid !== firebaseUser.uid && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      title="Toggle admin"
                                      onClick={() => void toggleMemberAdmin(m)}
                                      className="p-1.5 rounded-lg text-[#0D9488] hover:bg-white/60 dark:hover:bg-[#0B1528] cursor-pointer"
                                    >
                                      <Shield className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      title="Remove member"
                                      onClick={() => setConfirmRemoveMember(m)}
                                      className="p-1.5 rounded-lg text-[#DC2626] hover:bg-white/60 dark:hover:bg-[#0B1528] cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </aside>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmRemoveMember)}
        title={
          language === 'so'
            ? `Ka saar ${confirmRemoveMember?.fullName || ''}?`
            : `Remove ${confirmRemoveMember?.fullName || ''}?`
        }
        description={
          language === 'so'
            ? 'Xubintan waxaa laga saari doonaa kooxda.'
            : 'This member will be removed from the group.'
        }
        confirmLabel={language === 'so' ? 'Haa, ka saar' : 'Remove member'}
        cancelLabel={language === 'so' ? 'Jooji' : 'Cancel'}
        variant="danger"
        onConfirm={async () => {
          if (!confirmRemoveMember) return;
          await handleRemoveMember(confirmRemoveMember.uid);
          setConfirmRemoveMember(null);
        }}
        onCancel={() => setConfirmRemoveMember(null)}
      />
    </AppShell>
  );
}
