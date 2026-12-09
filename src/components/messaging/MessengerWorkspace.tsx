import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  Ban,
  Bookmark,
  Check,
  CheckCheck,
  Contact,
  Edit3,
  FileText,
  Flag,
  Globe,
  Info,
  MapPin,
  Menu,
  MessageSquare,
  Paperclip,
  Phone,
  Pin,
  Reply,
  Search,
  Send,
  Settings,
  Smile,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  arrayRemove,
  arrayUnion,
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
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { AvatarBadge } from '../ui/AvatarBadge';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { StateView } from '../ui/StateView';
import { WorkspaceSidebar } from '../layout/WorkspaceSidebar';
import { VoicePlayer } from './VoicePlayer';
import { VoiceRecorder } from './VoiceRecorder';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth, UserPublicDoc } from '../../context/AuthContext';
import { useCapabilities } from '../../context/CapabilitiesContext';
import { db, handleFirestoreError, OperationType, storage } from '../../lib/firebase';
import {
  blockUser,
  createClientId,
  createNotification,
  FriendEdgeDoc,
  getDeterministicPairId,
  removeFriend,
  searchUsers,
  sendFriendRequest,
  submitReport,
} from '../../lib/socialService';
import { isSafeHttpUrl, validateUploadFile } from '../../lib/urlSafety';

interface ConversationDoc {
  id: string;
  memberUids: string[];
  lastMessageText: string;
  lastMessageType: 'text' | 'image' | 'document' | 'voice' | 'none';
  lastSenderUid?: string;
  pinnedBy: string[];
  archivedBy: string[];
  typingBy: Record<string, boolean>;
  unreadCounts?: Record<string, number>;
  createdAt?: { toDate?: () => Date };
  updatedAt?: { toDate?: () => Date };
}

interface MessageItem {
  id: string;
  conversationId?: string;
  senderUid?: string;
  uid?: string;
  type: 'text' | 'image' | 'document' | 'voice';
  text: string;
  mediaUrl?: string;
  fileName?: string;
  fileSize?: number;
  voiceDurationSec?: number;
  waveform?: number[];
  replyToId?: string;
  replyPreview?: string;
  edited: boolean;
  deleted: boolean;
  readBy?: string[];
  deliveredTo?: string[];
  createdAt?: { toDate?: () => Date };
}

type SelectedTarget =
  | { kind: 'chat'; convId: string }
  | { kind: 'saved' }
  | null;

type LeftPanelMode = 'chats' | 'contacts';
type ChatFilter = 'all' | 'unread' | 'archived';

const EMOJI_PALETTE = [
  '😊',
  '👍',
  '❤️',
  '🤝',
  '🙏',
  '🎉',
  '👏',
  '✨',
  '🔥',
  '✅',
  '😂',
  '😍',
  '🤔',
  '🙌',
  '💯',
  '📌',
  '📝',
  '📞',
];

function formatShortTime(ts?: { toDate?: () => Date }, language: 'so' | 'en' = 'so'): string {
  if (!ts?.toDate) return '';
  const date = ts.toDate();
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return language === 'so' ? 'Shalay' : 'Yesterday';
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatMessageTime(ts?: { toDate?: () => Date }): string {
  if (!ts?.toDate) return '';
  return ts.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function MessengerWorkspace({ defaultView }: { defaultView?: 'chats' | 'contacts' | 'saved' }) {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser, profile, isVerified, isSuperAdmin } = useAuth();
  const { capabilities } = useCapabilities();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [leftMode, setLeftMode] = useState<LeftPanelMode>(
    defaultView === 'contacts' ? 'contacts' : 'chats'
  );
  const [chatFilter, setChatFilter] = useState<ChatFilter>('all');
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>(
    defaultView === 'saved' ? { kind: 'saved' } : null
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);

  const [friends, setFriends] = useState<FriendEdgeDoc[]>([]);
  const [conversations, setConversations] = useState<ConversationDoc[]>([]);
  const [peerProfiles, setPeerProfiles] = useState<Record<string, UserPublicDoc>>({});
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [savedMessages, setSavedMessages] = useState<MessageItem[]>([]);
  const [maintenanceMode, setMaintenanceMode] = useState(false);

  const [listSearch, setListSearch] = useState('');
  const [directoryResults, setDirectoryResults] = useState<UserPublicDoc[]>([]);
  const [searchingDirectory, setSearchingDirectory] = useState(false);
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');

  const [draft, setDraft] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [replyTarget, setReplyTarget] = useState<MessageItem | null>(null);
  const [editingMsg, setEditingMsg] = useState<MessageItem | null>(null);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [confirmBlockUid, setConfirmBlockUid] = useState<string | null>(null);
  const [confirmRemoveFriendUid, setConfirmRemoveFriendUid] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const peerSubsRef = useRef<Map<string, () => void>>(new Map());

  // Sync URL query params (?view=saved | ?view=contacts | ?peer=uid)
  useEffect(() => {
    const viewParam = searchParams.get('view');
    if (viewParam === 'saved') {
      setSelectedTarget({ kind: 'saved' });
      setLeftMode('chats');
    } else if (viewParam === 'contacts') {
      setLeftMode('contacts');
    }
  }, [searchParams]);

  // Platform maintenance status
  useEffect(() => {
    return onSnapshot(
      doc(db, 'platformSettings', 'global'),
      (snap) => setMaintenanceMode(Boolean(snap.exists() && snap.data()?.maintenanceMode)),
      () => {}
    );
  }, []);

  // Load accepted friends
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setFriends([]);
      return;
    }
    const uid = firebaseUser.uid;
    return onSnapshot(
      query(collection(db, 'users', uid, 'friends'), limit(100)),
      (snap) => setFriends(snap.docs.map((d) => d.data() as FriendEdgeDoc)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/friends`)
    );
  }, [authReady, firebaseUser]);

  // Load accepted friends

  // Load active conversations (verified users)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isVerified) {
      setConversations([]);
      return;
    }
    const uid = firebaseUser.uid;
    return onSnapshot(
      query(collection(db, 'conversations'), where('memberUids', 'array-contains', uid), limit(50)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as ConversationDoc);
        list.sort((a, b) => {
          const aPinned = a.pinnedBy?.includes(uid) ? 1 : 0;
          const bPinned = b.pinnedBy?.includes(uid) ? 1 : 0;
          if (aPinned !== bPinned) return bPinned - aPinned;
          const aTime = a.updatedAt?.toDate ? a.updatedAt.toDate().getTime() : 0;
          const bTime = b.updatedAt?.toDate ? b.updatedAt.toDate().getTime() : 0;
          return bTime - aTime;
        });
        setConversations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations')
    );
  }, [authReady, firebaseUser, isVerified]);

  // Load personal Saved Messages (owner-only, works as soon as signed in)
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setSavedMessages([]);
      return;
    }
    const uid = firebaseUser.uid;
    return onSnapshot(
      query(
        collection(db, 'users', uid, 'savedMessages'),
        orderBy('createdAt', 'asc'),
        limit(120)
      ),
      (snap) => setSavedMessages(snap.docs.map((d) => d.data() as MessageItem)),
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/savedMessages`)
    );
  }, [authReady, firebaseUser]);

  // Live subscribe to peer public profiles (for avatar, online indicator, bio, privacy)
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      peerSubsRef.current.forEach((unsub) => unsub());
      peerSubsRef.current.clear();
      setPeerProfiles({});
      return;
    }

    const uid = firebaseUser.uid;
    const neededUids = new Set<string>();
    friends.forEach((f) => neededUids.add(f.friendUid));
    conversations.forEach((c) => {
      const other = c.memberUids.find((m) => m !== uid);
      if (other) neededUids.add(other);
    });

    // Unsubscribe stale peers
    peerSubsRef.current.forEach((unsub, peerId) => {
      if (!neededUids.has(peerId)) {
        unsub();
        peerSubsRef.current.delete(peerId);
      }
    });

    // Subscribe newly seen peers (capped at 60)
    Array.from(neededUids)
      .slice(0, 60)
      .forEach((peerId) => {
        if (!peerSubsRef.current.has(peerId)) {
          const unsub = onSnapshot(
            doc(db, 'users', peerId),
            (snap) => {
              if (snap.exists()) {
                setPeerProfiles((prev) => ({
                  ...prev,
                  [peerId]: snap.data() as UserPublicDoc,
                }));
              }
            },
            () => {}
          );
          peerSubsRef.current.set(peerId, unsub);
        }
      });
  }, [authReady, firebaseUser, friends, conversations]);

  useEffect(() => {
    const subs = peerSubsRef.current;
    return () => {
      subs.forEach((unsub) => unsub());
      subs.clear();
    };
  }, []);

  // Directory search in Contacts mode or when searching >= 2 characters
  useEffect(() => {
    if (!firebaseUser) return;
    const q = listSearch.trim();
    if (q.length < 2) {
      setDirectoryResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setSearchingDirectory(true);
      try {
        const res = await searchUsers(q, firebaseUser.uid);
        setDirectoryResults(res);
      } catch {
        setDirectoryResults([]);
      } finally {
        setSearchingDirectory(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [listSearch, firebaseUser]);

  // Helper to open or create 1-to-1 conversation cleanly respecting privacy & block rules
  const openPeerConversation = async (peerUid: string) => {
    if (!firebaseUser) return;
    if (!isVerified) {
      setFeedback({
        type: 'error',
        text:
          language === 'so'
            ? 'Fadlan marka hore xaqiiji iimaylkaaga bogga Astaan-qofeedka si aad u bilowdo wada-sheekeysi.'
            : 'Please verify your email in Profile settings before opening private chats.',
      });
      return;
    }
    if (peerUid === firebaseUser.uid) {
      setSelectedTarget({ kind: 'saved' });
      return;
    }

    setFeedback(null);
    try {
      const convId = getDeterministicPairId(firebaseUser.uid, peerUid);
      const convRef = doc(db, 'conversations', convId);
      const snap = await getDoc(convRef);

      if (!snap.exists()) {
        const [peerSnap, myBlockSnap] = await Promise.all([
          getDoc(doc(db, 'users', peerUid)),
          getDoc(doc(db, 'users', firebaseUser.uid, 'blocked', peerUid)),
        ]);
        if (!peerSnap.exists()) {
          setFeedback({
            type: 'error',
            text: language === 'so' ? 'Isticmaalaha lama helin.' : 'User not found.',
          });
          return;
        }
        if (myBlockSnap.exists()) {
          setFeedback({
            type: 'error',
            text:
              language === 'so'
                ? 'Isticmaalahan waad xannibtay. Ka qaad xannibaadda bogga Asturnaanta.'
                : 'You blocked this user. Unblock them in Privacy Settings to message.',
          });
          return;
        }
        const peerData = peerSnap.data() as UserPublicDoc;
        if (peerData.privacy?.messagePermission !== 'everyone') {
          const friendSnap = await getDoc(doc(db, 'users', peerUid, 'friends', firebaseUser.uid));
          if (!friendSnap.exists()) {
            setFeedback({
              type: 'error',
              text:
                language === 'so'
                  ? 'Isticmaalahan wuxuu ogolaadaa fariimaha asxaabtiisa oo keliya.'
                  : 'This user only accepts private messages from accepted friends.',
            });
            return;
          }
        }
        await setDoc(convRef, {
          id: convId,
          memberUids: [firebaseUser.uid, peerUid].sort(),
          lastMessageText: '',
          lastMessageType: 'none',
          pinnedBy: [],
          archivedBy: [],
          typingBy: {},
          unreadCounts: { [firebaseUser.uid]: 0, [peerUid]: 0 },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      setSelectedTarget({ kind: 'chat', convId });
      setLeftMode('chats');
      setInfoOpen(false);
    } catch {
      setFeedback({
        type: 'error',
        text:
          language === 'so'
            ? 'Wada-sheekeysiga lama furi karin (hubi xannibaadda ama asturnaanta).'
            : 'Unable to open conversation due to privacy or block settings.',
      });
    }
  };

  // Handle ?peer=uid from Friends / Notifications / Calls
  useEffect(() => {
    const peerUid = searchParams.get('peer');
    if (!peerUid || !firebaseUser || !isVerified) return;
    void openPeerConversation(peerUid);
    // Clear peer param after opening so switching chats remains natural
    const next = new URLSearchParams(searchParams);
    next.delete('peer');
    setSearchParams(next, { replace: true });
  }, [searchParams, firebaseUser, isVerified]);

  const selectedConvId = selectedTarget?.kind === 'chat' ? selectedTarget.convId : null;

  // Load messages for selected conversation & clear unread counter + mark read receipts
  useEffect(() => {
    if (!selectedConvId || !firebaseUser || !isVerified) {
      setMessages([]);
      return;
    }
    const uid = firebaseUser.uid;
    return onSnapshot(
      query(
        collection(db, 'conversations', selectedConvId, 'messages'),
        orderBy('createdAt', 'asc'),
        limit(120)
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as MessageItem);
        setMessages(list);

        const unread = list.filter((m) => m.senderUid !== uid && !m.readBy?.includes(uid));
        if (unread.length > 0) {
          const batch = writeBatch(db);
          unread.slice(0, 20).forEach((m) => {
            batch.update(doc(db, 'conversations', selectedConvId, 'messages', m.id), {
              readBy: arrayUnion(uid),
              deliveredTo: arrayUnion(uid),
              updatedAt: serverTimestamp(),
            });
          });
          batch.update(doc(db, 'conversations', selectedConvId), {
            [`unreadCounts.${uid}`]: 0,
            updatedAt: serverTimestamp(),
          });
          void batch.commit();
        }
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `conversations/${selectedConvId}/messages`)
    );
  }, [selectedConvId, firebaseUser, isVerified]);

  // Also ensure unreadCounts[uid] clears when opening conversation even if messages array already cached
  useEffect(() => {
    if (!selectedConvId || !firebaseUser || !isVerified) return;
    const conv = conversations.find((c) => c.id === selectedConvId);
    const uid = firebaseUser.uid;
    if (conv && (conv.unreadCounts?.[uid] ?? 0) > 0) {
      void updateDoc(doc(db, 'conversations', selectedConvId), {
        [`unreadCounts.${uid}`]: 0,
        updatedAt: serverTimestamp(),
      });
    }
  }, [selectedConvId, conversations, firebaseUser, isVerified]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, savedMessages.length, selectedTarget]);

  const friendMap = useMemo(() => {
    const map = new Map<string, FriendEdgeDoc>();
    friends.forEach((f) => map.set(f.friendUid, f));
    return map;
  }, [friends]);

  const selectedConv = useMemo(
    () => (selectedConvId ? conversations.find((c) => c.id === selectedConvId) || null : null),
    [conversations, selectedConvId]
  );

  const selectedPeerUid = useMemo(() => {
    if (!selectedConv || !firebaseUser) return null;
    return selectedConv.memberUids.find((m) => m !== firebaseUser.uid) || null;
  }, [selectedConv, firebaseUser]);

  const getPeerDisplay = (peerUid: string) => {
    const userDoc = peerProfiles[peerUid];
    const friendDoc = friendMap.get(peerUid);
    const fullName = userDoc?.fullName || friendDoc?.fullName || peerUid.slice(0, 12);
    const username = userDoc?.username || friendDoc?.username || '';
    const avatarUrl = userDoc?.avatarUrl || friendDoc?.avatarUrl;

    const isFriend = friendMap.has(peerUid);
    const onlineAllowed =
      userDoc?.privacy?.onlineStatusVisibility === 'everyone' ||
      (userDoc?.privacy?.onlineStatusVisibility === 'friends' && isFriend);
    const lastSeenAllowed =
      userDoc?.privacy?.lastSeenVisibility === 'everyone' ||
      (userDoc?.privacy?.lastSeenVisibility === 'friends' && isFriend);

    const isOnline = Boolean(onlineAllowed && userDoc?.online);
    const lastSeenText = !lastSeenAllowed
      ? t.messenger.privacyHidden
      : userDoc?.lastSeen && typeof userDoc.lastSeen === 'object' && 'toDate' in userDoc.lastSeen
      ? formatShortTime(userDoc.lastSeen as { toDate?: () => Date }, language)
      : '';

    return {
      fullName,
      username,
      avatarUrl,
      userDoc,
      isFriend,
      isOnline,
      onlineAllowed,
      lastSeenAllowed,
      lastSeenText,
    };
  };

  const totalUnreadChats = useMemo(() => {
    if (!firebaseUser) return 0;
    const uid = firebaseUser.uid;
    return conversations.reduce((sum, c) => {
      if (c.archivedBy?.includes(uid)) return sum;
      return sum + (c.unreadCounts?.[uid] ?? 0);
    }, 0);
  }, [conversations, firebaseUser]);

  const visibleConversations = useMemo(() => {
    if (!firebaseUser) return [];
    const uid = firebaseUser.uid;
    const q = listSearch.trim().toLowerCase();

    return conversations.filter((c) => {
      const archived = c.archivedBy?.includes(uid);
      if (chatFilter === 'archived' && !archived) return false;
      if (chatFilter !== 'archived' && archived) return false;
      if (chatFilter === 'unread' && (c.unreadCounts?.[uid] ?? 0) === 0) return false;

      if (!q) return true;
      const peerUid = c.memberUids.find((m) => m !== uid) || '';
      const peer = getPeerDisplay(peerUid);
      return (
        peer.fullName.toLowerCase().includes(q) ||
        peer.username.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [conversations, firebaseUser, chatFilter, listSearch, peerProfiles, friendMap]);

  const activeFeed = useMemo(() => {
    const raw = selectedTarget?.kind === 'saved' ? savedMessages : messages;
    const q = chatSearchQuery.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter(
      (m) =>
        m.text.toLowerCase().includes(q) ||
        (m.fileName && m.fileName.toLowerCase().includes(q))
    );
  }, [selectedTarget, savedMessages, messages, chatSearchQuery]);

  const peerIsTyping = useMemo(() => {
    if (!selectedConv || !selectedPeerUid) return false;
    return Boolean(selectedConv.typingBy?.[selectedPeerUid]);
  }, [selectedConv, selectedPeerUid]);

  const setTypingState = (isTyping: boolean) => {
    if (!selectedConvId || !firebaseUser) return;
    void updateDoc(doc(db, 'conversations', selectedConvId), {
      [`typingBy.${firebaseUser.uid}`]: isTyping,
      updatedAt: serverTimestamp(),
    });
  };

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (selectedTarget?.kind !== 'chat' || !selectedConvId || !firebaseUser) return;
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    setTypingState(val.trim().length > 0);
    typingTimerRef.current = window.setTimeout(() => {
      setTypingState(false);
    }, 2000);
  };

  const sendMessageRecord = async (payload: {
    type: 'text' | 'image' | 'document' | 'voice';
    text: string;
    mediaUrl?: string;
    fileName?: string;
    fileSize?: number;
    voiceDurationSec?: number;
    waveform?: number[];
  }) => {
    if (!firebaseUser) return;
    setFeedback(null);
    const uid = firebaseUser.uid;
    const msgId = createClientId(selectedTarget?.kind === 'saved' ? 'saved' : 'msg');

    // Saved Messages flow
    if (selectedTarget?.kind === 'saved') {
      try {
        const savedData: Record<string, unknown> = {
          id: msgId,
          uid,
          type: payload.type,
          text: payload.text.slice(0, 4000),
          edited: false,
          deleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (payload.mediaUrl) savedData.mediaUrl = payload.mediaUrl;
        if (payload.fileName) savedData.fileName = payload.fileName.slice(0, 255);
        if (payload.fileSize !== undefined) savedData.fileSize = payload.fileSize;
        if (payload.voiceDurationSec !== undefined)
          savedData.voiceDurationSec = payload.voiceDurationSec;
        if (payload.waveform) savedData.waveform = payload.waveform;
        if (replyTarget) {
          savedData.replyToId = replyTarget.id;
          savedData.replyPreview = (
            replyTarget.text ||
            replyTarget.fileName ||
            replyTarget.type
          ).slice(0, 200);
        }
        await setDoc(doc(db, 'users', uid, 'savedMessages', msgId), savedData);
        setReplyTarget(null);
      } catch (err) {
        setFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to save message.',
        });
      }
      return;
    }

    // 1-to-1 Private Chat flow
    if (!selectedConvId || !profile || !selectedConv) return;
    const otherUid = selectedConv.memberUids.find((m) => m !== uid);
    try {
      const batch = writeBatch(db);
      const msgData: Record<string, unknown> = {
        id: msgId,
        conversationId: selectedConvId,
        senderUid: uid,
        type: payload.type,
        text: payload.text.slice(0, 4000),
        edited: false,
        deleted: false,
        readBy: [uid],
        deliveredTo: [uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.mediaUrl) msgData.mediaUrl = payload.mediaUrl;
      if (payload.fileName) msgData.fileName = payload.fileName.slice(0, 255);
      if (payload.fileSize !== undefined) msgData.fileSize = payload.fileSize;
      if (payload.voiceDurationSec !== undefined)
        msgData.voiceDurationSec = payload.voiceDurationSec;
      if (payload.waveform) msgData.waveform = payload.waveform;
      if (replyTarget) {
        msgData.replyToId = replyTarget.id;
        msgData.replyPreview = (
          replyTarget.text ||
          replyTarget.fileName ||
          replyTarget.type
        ).slice(0, 200);
      }

      batch.set(doc(db, 'conversations', selectedConvId, 'messages', msgId), msgData);
      const convUpdates: Record<string, unknown> = {
        lastMessageText: (payload.text || payload.fileName || payload.type).slice(0, 500),
        lastMessageType: payload.type,
        lastSenderUid: uid,
        [`typingBy.${uid}`]: false,
        [`unreadCounts.${uid}`]: 0,
        updatedAt: serverTimestamp(),
      };
      if (otherUid) {
        convUpdates[`unreadCounts.${otherUid}`] = increment(1);
      }
      batch.update(doc(db, 'conversations', selectedConvId), convUpdates);
      await batch.commit();

      if (otherUid) {
        await createNotification({
          recipientUid: otherUid,
          actorUid: uid,
          type: 'message',
          title: profile.fullName,
          body: (payload.text || payload.fileName || payload.type).slice(0, 200),
          link: `/messages?peer=${uid}`,
        });
      }
      setReplyTarget(null);
    } catch {
      setFeedback({
        type: 'error',
        text:
          language === 'so'
            ? 'Fariinta lama diri karin (hubi haddii qofku ku xannibay ama asturnaanta).'
            : 'Unable to send message (recipient may have blocked you or rules denied access).',
      });
    }
  };

  const handleSubmitText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !firebaseUser || !selectedTarget) return;
    setSending(true);
    setFeedback(null);
    try {
      if (editingMsg) {
        const refDoc =
          selectedTarget.kind === 'saved'
            ? doc(db, 'users', firebaseUser.uid, 'savedMessages', editingMsg.id)
            : doc(db, 'conversations', selectedTarget.convId, 'messages', editingMsg.id);
        await updateDoc(refDoc, {
          text: draft.trim().slice(0, 4000),
          edited: true,
          updatedAt: serverTimestamp(),
        });
        setEditingMsg(null);
        setDraft('');
      } else {
        const textToSend = draft.trim();
        setDraft('');
        setShowEmojis(false);
        await sendMessageRecord({ type: 'text', text: textToSend });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser || !selectedTarget) return;
    const fileErr = validateUploadFile(file, 'attachment');
    if (fileErr) {
      setFeedback({ type: 'error', text: fileErr });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    setSending(true);
    setFeedback(null);
    try {
      const pathPrefix =
        selectedTarget.kind === 'saved'
          ? `saved_media/${firebaseUser.uid}`
          : `chat_media/${selectedTarget.convId}`;
      const storageRef = ref(storage, `${pathPrefix}/${Date.now()}_${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      const isImage = file.type.startsWith('image/');
      await sendMessageRecord({
        type: isImage ? 'image' : 'document',
        text: isImage ? '' : file.name,
        mediaUrl: url,
        fileName: file.name,
        fileSize: file.size,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'File upload failed.',
      });
    } finally {
      setSending(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSendVoice = async (blob: Blob, durationSec: number, waveform: number[]) => {
    if (!firebaseUser || !selectedTarget) return;
    setFeedback(null);
    try {
      const pathPrefix =
        selectedTarget.kind === 'saved'
          ? `saved_voice/${firebaseUser.uid}`
          : `voice_notes/${selectedTarget.convId}`;
      const storageRef = ref(storage, `${pathPrefix}/${Date.now()}.webm`);
      await uploadBytes(storageRef, blob);
      const url = await getDownloadURL(storageRef);
      await sendMessageRecord({
        type: 'voice',
        text: language === 'so' ? 'Fariin cod ah' : 'Voice message',
        mediaUrl: url,
        voiceDurationSec: durationSec,
        waveform,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Voice message upload failed.',
      });
    }
  };

  const handleDeleteMessage = async (msg: MessageItem) => {
    if (!firebaseUser || !selectedTarget) return;
    if (selectedTarget.kind === 'saved') {
      await deleteDoc(doc(db, 'users', firebaseUser.uid, 'savedMessages', msg.id));
    } else {
      await updateDoc(doc(db, 'conversations', selectedTarget.convId, 'messages', msg.id), {
        deleted: true,
        text: '',
        updatedAt: serverTimestamp(),
      });
    }
  };

  const togglePin = async (conv: ConversationDoc) => {
    if (!firebaseUser) return;
    const pinned = conv.pinnedBy?.includes(firebaseUser.uid);
    await updateDoc(doc(db, 'conversations', conv.id), {
      pinnedBy: pinned ? arrayRemove(firebaseUser.uid) : arrayUnion(firebaseUser.uid),
      updatedAt: serverTimestamp(),
    });
  };

  const toggleArchive = async (conv: ConversationDoc) => {
    if (!firebaseUser) return;
    const archived = conv.archivedBy?.includes(firebaseUser.uid);
    await updateDoc(doc(db, 'conversations', conv.id), {
      archivedBy: archived ? arrayRemove(firebaseUser.uid) : arrayUnion(firebaseUser.uid),
      updatedAt: serverTimestamp(),
    });
  };

  const handleAddFriendFromDirectory = async (targetUser: UserPublicDoc) => {
    if (!firebaseUser || !profile) return;
    if (!isVerified) {
      setFeedback({
        type: 'error',
        text:
          language === 'so'
            ? 'Xaqiiji iimaylkaaga si aad u dirto codsi saaxiibtinimo.'
            : 'Verify your email first to send friend requests.',
      });
      return;
    }
    try {
      const mePublic: UserPublicDoc = {
        uid: profile.uid,
        fullName: profile.fullName,
        fullNameLower: profile.fullName.toLowerCase(),
        username: profile.username,
        usernameLower: profile.username.toLowerCase(),
        bio: profile.bio,
        country: profile.country,
        preferredLanguage: profile.preferredLanguage,
        avatarUrl: profile.avatarUrl,
        coverUrl: profile.coverUrl,
        online: profile.online,
        accountStatus: 'active',
        privacy: profile.privacy,
      };
      await sendFriendRequest(mePublic, targetUser);
      setFeedback({
        type: 'success',
        text:
          language === 'so'
            ? `Codsiga saaxiibtinimada waxaa loo diray ${targetUser.fullName}.`
            : `Friend request sent to ${targetUser.fullName}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send friend request.',
      });
    }
  };

  const lastSavedNote = savedMessages.length > 0 ? savedMessages[savedMessages.length - 1] : null;

  // Loading / Signed Out Guard
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB] dark:bg-[#060D1A] p-6">
        <StateView variant="loading" title={t.states.loading} />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB] dark:bg-[#060D1A] p-6">
        <div className="max-w-md w-full animate-fade-up">
          <StateView
            variant="empty"
            title={language === 'so' ? 'Ku soo dhowow MidnimoWllApp' : 'Welcome to MidnimoWllApp'}
            description={
              language === 'so'
                ? 'Soo gal akoonkaaga si aad u furto fariimaha, asxaabta, kooxaha, iyo shirarka.'
                : 'Sign in to access your real-time chats, contacts, saved messages, calls, and meetings.'
            }
            actionLabel={t.nav.signIn}
            onAction={() => navigate('/login')}
          />
        </div>
      </div>
    );
  }

  const activePeer = selectedPeerUid ? getPeerDisplay(selectedPeerUid) : null;
  const activeMessengerTab: 'chats' | 'contacts' | 'saved' =
    selectedTarget?.kind === 'saved' ? 'saved' : leftMode;

  const handleSelectMessengerTab = (tab: 'chats' | 'contacts' | 'saved') => {
    if (tab === 'saved') {
      setSelectedTarget({ kind: 'saved' });
      setInfoOpen(false);
      return;
    }
    setLeftMode(tab);
    if (tab === 'chats' && selectedTarget?.kind === 'saved') {
      setSelectedTarget(null);
    }
    if (searchParams.get('view')) {
      setSearchParams({}, { replace: true });
    }
  };

  const mobileChatOpen = selectedTarget !== null;

  return (
    <div className="h-[100dvh] w-full flex overflow-hidden bg-[#F4F7FB] dark:bg-[#060D1A] text-[#0B1528] dark:text-[#F1F5F9]">
      {/* Column 1: Desktop Unified Navigation & Profile Rail */}
      <aside className="hidden lg:flex w-[256px] shrink-0 flex-col border-r border-[#DCE4F0] dark:border-[#1D2F4F]">
        <WorkspaceSidebar
          activeMessengerTab={activeMessengerTab}
          onSelectMessengerTab={handleSelectMessengerTab}
        />
      </aside>

      {/* Column 2: Chat List / Contacts Column (Desktop 340px, Mobile Full-Screen when no chat open) */}
      <section
        aria-label={leftMode === 'contacts' ? t.nav.contacts : t.nav.chats}
        className={`${
          mobileChatOpen ? 'hidden lg:flex' : 'flex'
        } w-full lg:w-[340px] xl:w-[360px] shrink-0 flex-col border-r border-[#DCE4F0] dark:border-[#1D2F4F] bg-white dark:bg-[#0B1528] h-full`}
      >
        {/* Mobile Top Bar (Telegram-style Menu + Title + Quick Saved Messages/Profile) */}
        <header className="lg:hidden h-[54px] px-3 flex items-center justify-between gap-2 border-b border-[#DCE4F0] dark:border-[#1D2F4F] bg-white/95 dark:bg-[#0B1528]/95 backdrop-blur-md shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#334155] dark:text-[#E2E8F0] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="font-display font-bold text-base tracking-tight truncate">
              MidnimoWllApp
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSelectedTarget({ kind: 'saved' })}
            aria-label={t.nav.savedMessages}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#1D4ED8] dark:text-[#14B8A6] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]"
          >
            <Bookmark className="w-5 h-5" />
          </button>
        </header>

        {/* Search Input + Filter Tabs */}
        <div className="p-3 border-b border-[#DCE4F0] dark:border-[#1D2F4F] space-y-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder={
                  leftMode === 'contacts'
                    ? t.messenger.searchContactsPlaceholder
                    : t.messenger.searchPlaceholder
                }
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl text-sm bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
              />
            </div>
            <button
              type="button"
              onClick={() => setLeftMode(leftMode === 'contacts' ? 'chats' : 'contacts')}
              aria-label={leftMode === 'contacts' ? t.nav.chats : t.nav.contacts}
              title={leftMode === 'contacts' ? t.nav.chats : t.nav.contacts}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] text-[#475569] dark:text-[#94A3B8] hover:border-[#14B8A6] hover:text-[#1D4ED8] dark:hover:text-[#14B8A6] cursor-pointer"
            >
              {leftMode === 'contacts' ? (
                <MessageSquare className="w-4 h-4" />
              ) : (
                <Contact className="w-4 h-4" />
              )}
            </button>
          </div>

          {leftMode === 'chats' && (
            <div className="flex items-center gap-1 border-b border-[#DCE4F0]/60 dark:border-[#1D2F4F]/60 -mx-3 px-3">
              {(['all', 'unread', 'archived'] as ChatFilter[]).map((tab) => {
                const active = chatFilter === tab;
                const label =
                  tab === 'all'
                    ? t.messenger.all
                    : tab === 'unread'
                    ? t.messenger.unread
                    : t.messenger.archived;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setChatFilter(tab)}
                    className={`flex-1 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1D4ED8] dark:border-[#14B8A6] text-[#1D4ED8] dark:text-[#14B8A6]'
                        : 'border-transparent text-[#64748B] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-white'
                    }`}
                  >
                    {label}
                    {tab === 'unread' && totalUnreadChats > 0 && (
                      <span className="ml-1.5 text-[11px] tabular-nums">({totalUnreadChats})</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Chat List or Contacts List */}
        <div className="flex-1 overflow-y-auto pb-20 lg:pb-2 divide-y divide-[#DCE4F0]/60 dark:divide-[#1D2F4F]/60">
          {leftMode === 'contacts' ? (
            <div className="p-2 space-y-2">
              <div className="px-2 pt-1 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                  {t.nav.friends} ({friends.length})
                </span>
                <Link
                  to="/friends"
                  className="text-xs font-medium text-[#1D4ED8] dark:text-[#14B8A6] hover:underline"
                >
                  {language === 'so' ? 'Maamul' : 'Manage'}
                </Link>
              </div>

              {friends
                .filter((f) => {
                  const q = listSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    f.fullName.toLowerCase().includes(q) || f.username.toLowerCase().includes(q)
                  );
                })
                .map((f) => {
                  const peer = getPeerDisplay(f.friendUid);
                  return (
                    <button
                      key={f.friendUid}
                      type="button"
                      onClick={() => void openPeerConversation(f.friendUid)}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-[#F4F7FB] dark:hover:bg-[#101E36] text-left transition-colors cursor-pointer"
                    >
                      <AvatarBadge
                        name={peer.fullName}
                        avatarUrl={peer.avatarUrl}
                        online={peer.isOnline}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold truncate">{peer.fullName}</p>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                          @{peer.username}
                          {peer.isOnline && (
                            <span className="ml-2 text-[#0D9488] dark:text-[#14B8A6]">
                              · {t.messenger.online}
                            </span>
                          )}
                        </p>
                      </div>
                    </button>
                  );
                })}

              {friends.length === 0 && !listSearch.trim() && (
                <div className="p-4 text-center space-y-3">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {language === 'so'
                      ? 'Weli saaxiib ma lihid. Ku raadi dadka magacooda ama @username.'
                      : 'No accepted friends yet. Search by name or @username above.'}
                  </p>
                  <Link
                    to="/friends"
                    className="inline-flex items-center justify-center min-h-[38px] px-4 rounded-xl text-xs font-medium bg-[#1D4ED8] text-white"
                  >
                    {t.nav.friends}
                  </Link>
                </div>
              )}

              {listSearch.trim().length >= 2 && (
                <div className="pt-2 border-t border-[#DCE4F0] dark:border-[#1D2F4F] space-y-1.5">
                  <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    {language === 'so' ? 'Natiijooyinka Raadinta' : 'Directory Results'}
                  </p>
                  {searchingDirectory ? (
                    <p className="px-2 py-3 text-xs text-[#64748B]">{t.states.loading}</p>
                  ) : directoryResults.length === 0 ? (
                    <p className="px-2 py-3 text-xs text-[#64748B]">{t.messenger.noResults}</p>
                  ) : (
                    directoryResults.map((u) => {
                      const alreadyFriend = friendMap.has(u.uid);
                      return (
                        <div
                          key={u.uid}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F4F7FB]/60 dark:bg-[#101E36]/60"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <AvatarBadge name={u.fullName} avatarUrl={u.avatarUrl} size="sm" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate">{u.fullName}</p>
                              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                                @{u.username}
                              </p>
                            </div>
                          </div>
                          {alreadyFriend || u.privacy?.messagePermission === 'everyone' ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => void openPeerConversation(u.uid)}
                            >
                              {t.messenger.startChat}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="teal"
                              onClick={() => void handleAddFriendFromDirectory(u)}
                            >
                              <UserPlus className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Pinned Saved Messages Row in All Chats */}
              {chatFilter === 'all' &&
                (!listSearch.trim() ||
                  t.nav.savedMessages.toLowerCase().includes(listSearch.trim().toLowerCase())) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTarget({ kind: 'saved' });
                      setInfoOpen(false);
                    }}
                    className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      selectedTarget?.kind === 'saved'
                        ? 'bg-[#1D4ED8]/10 dark:bg-[#1E3A8A]/40'
                        : 'hover:bg-[#F8FAFC] dark:hover:bg-[#101E36]'
                    }`}
                  >
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#1D4ED8] to-[#0D9488] text-white flex items-center justify-center shrink-0">
                      <Bookmark className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold truncate">{t.nav.savedMessages}</p>
                        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums shrink-0">
                          {lastSavedNote?.createdAt
                            ? formatShortTime(lastSavedNote.createdAt, language)
                            : ''}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                          {lastSavedNote
                            ? lastSavedNote.text || lastSavedNote.fileName || lastSavedNote.type
                            : t.messenger.savedSubtitle}
                        </p>
                        <Pin className="w-3 h-3 text-[#0D9488] dark:text-[#14B8A6] shrink-0" />
                      </div>
                    </div>
                  </button>
                )}

              {/* Active 1-to-1 Conversations */}
              {visibleConversations.map((conv) => {
                const otherUid =
                  conv.memberUids.find((m) => m !== firebaseUser.uid) || conv.memberUids[0];
                const peer = getPeerDisplay(otherUid);
                const active =
                  selectedTarget?.kind === 'chat' && selectedTarget.convId === conv.id;
                const pinned = conv.pinnedBy?.includes(firebaseUser.uid);
                const unreadCount = conv.unreadCounts?.[firebaseUser.uid] ?? 0;
                const isTyping = Boolean(conv.typingBy?.[otherUid]);

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setSelectedTarget({ kind: 'chat', convId: conv.id });
                      setInfoOpen(false);
                    }}
                    className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1D4ED8]/10 dark:bg-[#1E3A8A]/40'
                        : 'hover:bg-[#F8FAFC] dark:hover:bg-[#101E36]'
                    }`}
                  >
                    <AvatarBadge
                      name={peer.fullName}
                      avatarUrl={peer.avatarUrl}
                      online={peer.isOnline}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold truncate">{peer.fullName}</p>
                        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums shrink-0">
                          {formatShortTime(conv.updatedAt, language)}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-0.5">
                        <p
                          className={`text-xs truncate ${
                            isTyping
                              ? 'text-[#0D9488] dark:text-[#14B8A6] font-medium'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {isTyping
                            ? t.messenger.typing
                            : conv.lastMessageText ||
                              (language === 'so' ? 'Bilow sheeko' : 'Start chatting')}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {pinned && (
                            <Pin className="w-3 h-3 text-[#64748B] dark:text-[#94A3B8]" />
                          )}
                          {unreadCount > 0 && (
                            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#1D4ED8] dark:bg-[#14B8A6] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                              {unreadCount > 99 ? '99+' : unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Quick Friends List when searching or no active chats yet */}
              {visibleConversations.length === 0 && chatFilter === 'all' && (
                <div className="p-4 space-y-2.5">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {friends.length > 0
                      ? language === 'so'
                        ? 'Dooro saaxiib si aad u bilowdo wada-sheekeysi:'
                        : 'Select a friend to start a private conversation:'
                      : language === 'so'
                      ? 'Weli wada-sheekeysi ma lihid. Ku dar asxaab bogga Asxaabta.'
                      : 'No conversations yet. Find friends to start chatting.'}
                  </p>
                  {friends.slice(0, 8).map((f) => {
                    const peer = getPeerDisplay(f.friendUid);
                    return (
                      <button
                        key={f.friendUid}
                        type="button"
                        onClick={() => void openPeerConversation(f.friendUid)}
                        className="w-full flex items-center gap-2.5 p-2 rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] hover:border-[#14B8A6] text-left cursor-pointer"
                      >
                        <AvatarBadge
                          name={peer.fullName}
                          avatarUrl={peer.avatarUrl}
                          size="sm"
                          online={peer.isOnline}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{peer.fullName}</p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            @{peer.username}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  {friends.length === 0 && (
                    <Link
                      to="/friends"
                      className="inline-flex items-center justify-center min-h-[38px] px-4 rounded-xl text-xs font-medium bg-[#1D4ED8] text-white"
                    >
                      {t.nav.friends}
                    </Link>
                  )}
                </div>
              )}

              {/* Quick Directory Search Results directly from Chats Search */}
              {listSearch.trim().length >= 2 && directoryResults.length > 0 && (
                <div className="p-3 space-y-1.5 bg-[#F4F7FB]/50 dark:bg-[#060D1A]/40">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                    {t.nav.contacts}
                  </p>
                  {directoryResults.slice(0, 5).map((u) => (
                    <div
                      key={u.uid}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-[#0B1528] border border-[#DCE4F0] dark:border-[#1D2F4F]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarBadge name={u.fullName} avatarUrl={u.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{u.fullName}</p>
                          <p className="text-[11px] text-[#64748B] truncate">@{u.username}</p>
                        </div>
                      </div>
                      {friendMap.has(u.uid) || u.privacy?.messagePermission === 'everyone' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => void openPeerConversation(u.uid)}
                        >
                          {t.messenger.startChat}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="teal"
                          onClick={() => void handleAddFriendFromDirectory(u)}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Telegram-Inspired Mobile Bottom Navigation Bar (Visible on Mobile Chat List only) */}
        <nav
          aria-label="Mobile messenger navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-[#0B1528]/95 backdrop-blur-md border-t border-[#DCE4F0] dark:border-[#1D2F4F] grid grid-cols-5 items-center"
        >
          <button
            type="button"
            onClick={() => setLeftMode('chats')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
              leftMode === 'chats'
                ? 'text-[#1D4ED8] dark:text-[#14B8A6]'
                : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[10px] font-medium truncate">{t.nav.chats}</span>
          </button>

          <button
            type="button"
            onClick={() => setLeftMode('contacts')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 ${
              leftMode === 'contacts'
                ? 'text-[#1D4ED8] dark:text-[#14B8A6]'
                : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            <Contact className="w-5 h-5" />
            <span className="text-[10px] font-medium truncate">{t.nav.contacts}</span>
          </button>

          <Link
            to="/calls"
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[#64748B] dark:text-[#94A3B8]"
          >
            <Phone className="w-5 h-5" />
            <span className="text-[10px] font-medium truncate">{t.nav.calls}</span>
          </Link>

          <Link
            to="/groups"
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[#64748B] dark:text-[#94A3B8]"
          >
            <Users className="w-5 h-5" />
            <span className="text-[10px] font-medium truncate">{t.nav.groups}</span>
          </Link>

          <Link
            to="/settings"
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[#64748B] dark:text-[#94A3B8]"
          >
            <Settings className="w-5 h-5" />
            <span className="text-[10px] font-medium truncate">{t.nav.settings}</span>
          </Link>
        </nav>
      </section>

      {/* Column 3: Main Conversation Panel (Full-Screen on Mobile when selected) */}
      <main
        className={`${
          mobileChatOpen ? 'flex' : 'hidden lg:flex'
        } flex-1 min-w-0 flex-col bg-[#F4F7FB] dark:bg-[#060D1A] h-full relative`}
      >
        {/* Optional Honest System Notices */}
        {maintenanceMode && !isSuperAdmin && (
          <div className="px-4 py-2 bg-[#FEF2F2] dark:bg-[#2A0E12] border-b border-[#F87171] dark:border-[#991B1B] text-xs text-[#991B1B] dark:text-[#FECACA]">
            {language === 'so'
              ? 'MidnimoWllApp waxaa ka socda dayactir nidaam. Hawlaha qaarkood si ku-meel-gaar ah ayay u xaddidnaan karaan.'
              : 'MidnimoWllApp is undergoing scheduled maintenance.'}
          </div>
        )}

        {!selectedTarget ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="max-w-md space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-white dark:bg-[#0B1528] border border-[#DCE4F0] dark:border-[#1D2F4F] flex items-center justify-center mx-auto text-[#1D4ED8] dark:text-[#14B8A6]">
                <MessageSquare className="w-8 h-8" />
              </div>
              <h1 className="text-xl font-bold font-display">{t.messenger.selectChatTitle}</h1>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                {t.messenger.selectChatBody}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setSelectedTarget({ kind: 'saved' })}
                >
                  <Bookmark className="w-4 h-4" />
                  <span>{t.nav.savedMessages}</span>
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setLeftMode('contacts')}>
                  <Contact className="w-4 h-4" />
                  <span>{t.nav.contacts}</span>
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Sticky Chat Window Top Header */}
            <header className="h-[60px] px-3 sm:px-5 flex items-center justify-between gap-2 border-b border-[#DCE4F0] dark:border-[#1D2F4F] bg-white/95 dark:bg-[#0B1528]/95 backdrop-blur-md shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTarget(null);
                    setInfoOpen(false);
                    setChatSearchOpen(false);
                    setChatSearchQuery('');
                    setReplyTarget(null);
                    setEditingMsg(null);
                  }}
                  aria-label="Back to chats"
                  className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#334155] dark:text-[#E2E8F0] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>

                {selectedTarget.kind === 'saved' ? (
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#1D4ED8] to-[#0D9488] text-white flex items-center justify-center shrink-0">
                      <Bookmark className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold truncate">{t.nav.savedMessages}</h2>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                        {t.messenger.savedSubtitle}
                      </p>
                    </div>
                  </div>
                ) : activePeer ? (
                  <button
                    type="button"
                    onClick={() => setInfoOpen(!infoOpen)}
                    className="flex items-center gap-3 min-w-0 text-left hover:opacity-90 cursor-pointer"
                  >
                    <AvatarBadge
                      name={activePeer.fullName}
                      avatarUrl={activePeer.avatarUrl}
                      size="sm"
                      online={activePeer.isOnline}
                    />
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold truncate">{activePeer.fullName}</h2>
                      <p className="text-xs truncate">
                        {peerIsTyping ? (
                          <span className="text-[#0D9488] dark:text-[#14B8A6] font-medium">
                            {t.messenger.typing}
                          </span>
                        ) : activePeer.isOnline ? (
                          <span className="text-[#0D9488] dark:text-[#14B8A6]">
                            {t.messenger.online}
                          </span>
                        ) : activePeer.lastSeenText ? (
                          <span className="text-[#64748B] dark:text-[#94A3B8]">
                            {activePeer.lastSeenAllowed
                              ? `${t.messenger.lastSeen}: ${activePeer.lastSeenText}`
                              : activePeer.lastSeenText}
                          </span>
                        ) : (
                          <span className="text-[#64748B] dark:text-[#94A3B8]">
                            @{activePeer.username || 'user'}
                          </span>
                        )}
                      </p>
                    </div>
                  </button>
                ) : null}
              </div>

              {/* Right Chat Actions */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setChatSearchOpen(!chatSearchOpen)}
                  aria-label={t.messenger.searchInChat}
                  title={t.messenger.searchInChat}
                  className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                    chatSearchOpen
                      ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#14B8A6]'
                      : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]'
                  }`}
                >
                  <Search className="w-4 h-4" />
                </button>

                {selectedTarget.kind === 'chat' && selectedConv && (
                  <>
                    <Link
                      to={selectedPeerUid ? `/calls?peer=${selectedPeerUid}` : '/calls'}
                      title={
                        capabilities?.livekitConfigured
                          ? t.messenger.audioCall
                          : t.messenger.livekitNote
                      }
                      aria-label={t.messenger.audioCall}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#94A3B8] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]"
                    >
                      <Phone className="w-4 h-4" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => void togglePin(selectedConv)}
                      title={
                        selectedConv.pinnedBy?.includes(firebaseUser.uid)
                          ? t.messenger.unpin
                          : t.messenger.pin
                      }
                      className={`hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl cursor-pointer ${
                        selectedConv.pinnedBy?.includes(firebaseUser.uid)
                          ? 'text-[#0D9488] dark:text-[#14B8A6]'
                          : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]'
                      }`}
                    >
                      <Pin className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setInfoOpen(!infoOpen)}
                      aria-label={t.messenger.contactInfo}
                      title={t.messenger.contactInfo}
                      className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer ${
                        infoOpen
                          ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#14B8A6]'
                          : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]'
                      }`}
                    >
                      <Info className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </header>

            {/* Expandable Search-in-Chat Bar */}
            {chatSearchOpen && (
              <div className="px-4 py-2 bg-white dark:bg-[#0B1528] border-b border-[#DCE4F0] dark:border-[#1D2F4F] flex items-center gap-2 shrink-0">
                <Search className="w-4 h-4 text-[#64748B]" />
                <input
                  type="search"
                  autoFocus
                  value={chatSearchQuery}
                  onChange={(e) => setChatSearchQuery(e.target.value)}
                  placeholder={t.messenger.searchInChat}
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                />
                {chatSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setChatSearchQuery('')}
                    className="text-xs text-[#64748B] hover:text-[#0B1528] dark:hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {/* Inline Feedback / Errors */}
            {feedback && (
              <div
                className={`mx-4 mt-3 px-3.5 py-2.5 rounded-xl text-xs flex items-center justify-between gap-2 border shrink-0 ${
                  feedback.type === 'error'
                    ? 'bg-[#FEF2F2] dark:bg-[#2A0E12] border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FECACA]'
                    : 'bg-[#ECFDF5] dark:bg-[#062E26] border-[#A7F3D0] dark:border-[#065F46] text-[#065F46] dark:text-[#A7F3D0]'
                }`}
              >
                <span>{feedback.text}</span>
                <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Scrollable Messages Stream */}
            <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 space-y-3">
              {activeFeed.length === 0 ? (
                <div className="h-full flex items-center justify-center p-6">
                  <div className="max-w-sm text-center space-y-2">
                    <p className="text-sm font-semibold">
                      {selectedTarget.kind === 'saved'
                        ? t.messenger.savedEmptyTitle
                        : t.messenger.noMessages}
                    </p>
                    {selectedTarget.kind === 'saved' && (
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                        {t.messenger.savedEmptyBody}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                activeFeed.map((msg) => {
                  const mine =
                    selectedTarget.kind === 'saved' || msg.senderUid === firebaseUser.uid;
                  const readByOther = msg.readBy?.some((u) => u !== firebaseUser.uid);

                  return (
                    <div
                      key={msg.id}
                      className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-sm space-y-1.5 shadow-xs ${
                          mine
                            ? 'bg-[#1D4ED8] dark:bg-[#2563EB] text-white rounded-br-sm'
                            : 'bg-white dark:bg-[#101E36] text-[#0B1528] dark:text-[#F1F5F9] border border-[#DCE4F0] dark:border-[#1D2F4F] rounded-bl-sm'
                        }`}
                      >
                        {msg.replyPreview && (
                          <div className="text-[11px] opacity-85 px-2.5 py-1 rounded-lg bg-black/15 border-l-2 border-[#5EEAD4] truncate">
                            {msg.replyPreview}
                          </div>
                        )}

                        {msg.deleted ? (
                          <p className="italic opacity-75 text-xs">{t.messenger.deleted}</p>
                        ) : msg.type === 'image' && isSafeHttpUrl(msg.mediaUrl) ? (
                          <a href={msg.mediaUrl} target="_blank" rel="noopener noreferrer">
                            <img
                              src={msg.mediaUrl}
                              alt={msg.fileName || 'Shared image'}
                              referrerPolicy="no-referrer"
                              className="rounded-xl max-h-64 object-cover"
                            />
                          </a>
                        ) : msg.type === 'document' && isSafeHttpUrl(msg.mediaUrl) ? (
                          <a
                            href={msg.mediaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 underline text-xs"
                          >
                            <FileText className="w-4 h-4 shrink-0" />
                            <span>{msg.fileName || 'Document'}</span>
                          </a>
                        ) : msg.type === 'voice' && isSafeHttpUrl(msg.mediaUrl) ? (
                          <VoicePlayer
                            src={msg.mediaUrl!}
                            durationSec={msg.voiceDurationSec}
                            waveform={msg.waveform}
                          />
                        ) : (
                          <p className="whitespace-pre-wrap break-words leading-relaxed">
                            {msg.text}
                          </p>
                        )}

                        <div className="flex items-center justify-end gap-1.5 text-[10px] opacity-80 tabular-nums">
                          {msg.edited && <span>{t.messenger.edited}</span>}
                          <span>{formatMessageTime(msg.createdAt)}</span>
                          {mine &&
                            selectedTarget.kind === 'chat' &&
                            (readByOther ? (
                              <CheckCheck className="w-3.5 h-3.5 text-[#5EEAD4]" />
                            ) : (
                              <Check className="w-3.5 h-3.5" />
                            ))}
                        </div>
                      </div>

                      {!msg.deleted && (
                        <div className="flex items-center gap-3 mt-1 px-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          <button
                            type="button"
                            onClick={() => setReplyTarget(msg)}
                            className="hover:text-[#0B1528] dark:hover:text-white cursor-pointer"
                          >
                            <Reply className="w-3 h-3 inline mr-0.5" />
                            {t.messenger.reply}
                          </button>

                          {mine && msg.type === 'text' && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsg(msg);
                                setDraft(msg.text);
                              }}
                              className="hover:text-[#0B1528] dark:hover:text-white cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3 inline mr-0.5" />
                              {t.messenger.edit}
                            </button>
                          )}

                          {mine && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteMessage(msg)}
                              className="hover:text-[#DC2626] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3 inline mr-0.5" />
                              {t.messenger.deleteMsg}
                            </button>
                          )}

                          {!mine && selectedTarget.kind === 'chat' && (
                            <button
                              type="button"
                              onClick={() => {
                                void submitReport({
                                  reporterUid: firebaseUser.uid,
                                  targetType: 'message',
                                  targetId: `${selectedTarget.convId}/${msg.id}`,
                                  reason: 'Reported private message',
                                  details: 'User flagged message for review.',
                                  reportedTextExcerpt: msg.text,
                                });
                                setFeedback({
                                  type: 'success',
                                  text:
                                    language === 'so'
                                      ? 'Warbixinta fariinta waa la diray.'
                                      : 'Message reported for review.',
                                });
                              }}
                              className="hover:text-[#D97706] cursor-pointer"
                            >
                              <Flag className="w-3 h-3 inline mr-0.5" />
                              {t.messenger.reportMsg}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Bottom Composer */}
            <div className="p-3 sm:px-5 sm:py-3.5 border-t border-[#DCE4F0] dark:border-[#1D2F4F] bg-white dark:bg-[#0B1528] space-y-2 shrink-0">
              {(replyTarget || editingMsg) && (
                <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#F4F7FB] dark:bg-[#101E36] text-xs">
                  <span className="truncate">
                    {editingMsg
                      ? `${t.messenger.edit}: ${editingMsg.text}`
                      : `${t.messenger.reply}: ${replyTarget?.text || replyTarget?.fileName}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setReplyTarget(null);
                      setEditingMsg(null);
                      setDraft('');
                    }}
                    className="underline cursor-pointer shrink-0"
                  >
                    {language === 'so' ? 'Jooji' : 'Cancel'}
                  </button>
                </div>
              )}

              {showEmojis && (
                <div className="flex flex-wrap gap-1.5 pb-1">
                  {EMOJI_PALETTE.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setDraft((d) => d + em)}
                      className="min-w-[36px] min-h-[36px] rounded-lg bg-[#F4F7FB] dark:bg-[#101E36] text-base hover:scale-105 transition-transform cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={handleSubmitText} className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf,.doc,.docx,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => setShowEmojis(!showEmojis)}
                  aria-label="Toggle emojis"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] text-[#475569] dark:text-[#94A3B8] hover:border-[#14B8A6] cursor-pointer"
                >
                  <Smile className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach image or document"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] text-[#475569] dark:text-[#94A3B8] hover:border-[#14B8A6] cursor-pointer"
                >
                  <Paperclip className="w-4 h-4" />
                </button>

                <VoiceRecorder
                  language={language}
                  disabled={sending}
                  onSendVoice={handleSendVoice}
                />

                <input
                  type="text"
                  value={draft}
                  onChange={(e) => handleDraftChange(e.target.value)}
                  placeholder={
                    selectedTarget.kind === 'saved'
                      ? t.messenger.writeSavedNote
                      : t.messenger.writeMessage
                  }
                  className="flex-1 min-w-[140px] min-h-[42px] px-3.5 rounded-xl text-sm bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                />

                <Button type="submit" size="sm" variant="primary" loading={sending}>
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">{language === 'so' ? 'Dir' : 'Send'}</span>
                </Button>
              </form>
            </div>
          </>
        )}
      </main>

      {/* Contact Profile Inspector Panel (Desktop Inline on xl: or Overlay Sheet) */}
      {infoOpen && selectedTarget?.kind === 'chat' && activePeer && selectedPeerUid && selectedConv && (
        <>
          <div
            className="xl:hidden fixed inset-0 z-30 bg-black/45 backdrop-blur-xs"
            onClick={() => setInfoOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label={t.messenger.contactInfo}
            className="fixed inset-y-0 right-0 z-40 xl:static w-full sm:max-w-[340px] xl:w-[320px] shrink-0 bg-white dark:bg-[#0B1528] border-l border-[#DCE4F0] dark:border-[#1D2F4F] flex flex-col overflow-y-auto shadow-xl xl:shadow-none"
          >
          <div className="h-[60px] px-4 flex items-center justify-between border-b border-[#DCE4F0] dark:border-[#1D2F4F] shrink-0">
            <h3 className="text-sm font-bold">{t.messenger.contactInfo}</h3>
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              aria-label="Close contact info"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#94A3B8] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-5">
            {/* Cover & Avatar */}
            <div className="text-center space-y-3">
              {isSafeHttpUrl(activePeer.userDoc?.coverUrl) && (
                <div className="h-24 -mx-5 -mt-5 mb-4 overflow-hidden bg-[#101E36]">
                  <img
                    src={activePeer.userDoc!.coverUrl}
                    alt={activePeer.fullName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className="flex justify-center">
                <AvatarBadge
                  name={activePeer.fullName}
                  avatarUrl={activePeer.avatarUrl}
                  size="lg"
                  online={activePeer.isOnline}
                />
              </div>
              <div>
                <h4 className="text-base font-bold">{activePeer.fullName}</h4>
                {activePeer.username && (
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    @{activePeer.username}
                  </p>
                )}
              </div>
            </div>

            {/* Call Shortcuts */}
            <div className="grid grid-cols-2 gap-2">
              <Link
                to={`/calls?peer=${selectedPeerUid}`}
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] flex items-center justify-center gap-2 text-xs font-medium hover:border-[#14B8A6]"
              >
                <Phone className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#14B8A6]" />
                <span>{t.messenger.audioCall}</span>
              </Link>
              <Link
                to={`/calls?peer=${selectedPeerUid}`}
                className="min-h-[40px] px-3 rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] flex items-center justify-center gap-2 text-xs font-medium hover:border-[#14B8A6]"
              >
                <Video className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#14B8A6]" />
                <span>{t.messenger.videoCall}</span>
              </Link>
            </div>
            {!capabilities?.livekitConfigured && (
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                {t.messenger.livekitNote}
              </p>
            )}

            {/* Profile Details */}
            <div className="space-y-3 pt-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F] text-xs">
              <div>
                <p className="text-[#64748B] dark:text-[#94A3B8] mb-0.5">{t.messenger.statusLabel}</p>
                <p className="font-medium">
                  {activePeer.isOnline
                    ? t.messenger.online
                    : activePeer.lastSeenText
                    ? activePeer.lastSeenAllowed
                      ? `${t.messenger.lastSeen}: ${activePeer.lastSeenText}`
                      : activePeer.lastSeenText
                    : t.messenger.offline}
                </p>
              </div>

              {activePeer.userDoc?.bio && (
                <div>
                  <p className="text-[#64748B] dark:text-[#94A3B8] mb-0.5">{t.messenger.bioLabel}</p>
                  <p className="leading-relaxed">{activePeer.userDoc.bio}</p>
                </div>
              )}

              {activePeer.userDoc?.country && (
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>{activePeer.userDoc.country}</span>
                </div>
              )}

              {activePeer.userDoc?.preferredLanguage && (
                <div className="flex items-center gap-2">
                  <Globe className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>
                    {activePeer.userDoc.preferredLanguage === 'so' ? t.somali : t.english}
                  </span>
                </div>
              )}
            </div>

            {/* Conversation & Safety Actions */}
            <div className="space-y-1.5 pt-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F]">
              <button
                type="button"
                onClick={() => void togglePin(selectedConv)}
                className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium hover:bg-[#F4F7FB] dark:hover:bg-[#101E36] cursor-pointer"
              >
                <Pin className="w-4 h-4 text-[#0D9488]" />
                <span>
                  {selectedConv.pinnedBy?.includes(firebaseUser.uid)
                    ? t.messenger.unpin
                    : t.messenger.pin}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void toggleArchive(selectedConv)}
                className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium hover:bg-[#F4F7FB] dark:hover:bg-[#101E36] cursor-pointer"
              >
                <Archive className="w-4 h-4 text-[#64748B]" />
                <span>
                  {selectedConv.archivedBy?.includes(firebaseUser.uid)
                    ? t.messenger.unarchive
                    : t.messenger.archive}
                </span>
              </button>

              {activePeer.isFriend && (
                <button
                  type="button"
                  onClick={() => setConfirmRemoveFriendUid(selectedPeerUid)}
                  className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36] cursor-pointer"
                >
                  <UserMinus className="w-4 h-4" />
                  <span>{t.messenger.removeFriend}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmBlockUid(selectedPeerUid)}
                className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#2A0E12] cursor-pointer"
              >
                <Ban className="w-4 h-4" />
                <span>{t.messenger.blockUser}</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  await submitReport({
                    reporterUid: firebaseUser.uid,
                    targetType: 'user',
                    targetId: selectedPeerUid,
                    reason: 'Reported from chat contact profile',
                    details: `User reported @${activePeer.username || selectedPeerUid}.`,
                  });
                  setFeedback({
                    type: 'success',
                    text:
                      language === 'so'
                        ? 'Warbixinta isticmaalaha waa la diray.'
                        : 'User report submitted for review.',
                  });
                }}
                className="w-full min-h-[40px] px-3 rounded-xl flex items-center gap-2.5 text-xs font-medium text-[#D97706] hover:bg-[#FFFBEB] dark:hover:bg-[#2E1E08]/40 cursor-pointer"
              >
                <Flag className="w-4 h-4" />
                <span>{t.messenger.reportUser}</span>
              </button>
            </div>
          </div>
          </aside>
        </>
      )}

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={Boolean(confirmRemoveFriendUid)}
        title={
          language === 'so'
            ? `Ka saar ${activePeer?.fullName || ''}?`
            : `Remove ${activePeer?.fullName || ''} from friends?`
        }
        description={
          language === 'so'
            ? 'Waxaad markasta dib u diri kartaa codsi saaxiibtinimo haddii aad u baahato.'
            : 'They will be removed from your accepted friends list.'
        }
        confirmLabel={language === 'so' ? 'Haa, ka saar' : 'Remove friend'}
        cancelLabel={language === 'so' ? 'Jooji' : 'Cancel'}
        variant="danger"
        onConfirm={async () => {
          if (!confirmRemoveFriendUid) return;
          await removeFriend(firebaseUser.uid, confirmRemoveFriendUid);
          setConfirmRemoveFriendUid(null);
          setFeedback({
            type: 'success',
            text: language === 'so' ? 'Saaxiibka waa laga saaray liiska.' : 'Friend removed.',
          });
        }}
        onCancel={() => setConfirmRemoveFriendUid(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmBlockUid)}
        title={
          language === 'so'
            ? `Ma hubtaa inaad xannibto ${activePeer?.fullName || ''}?`
            : `Block ${activePeer?.fullName || ''}?`
        }
        description={
          language === 'so'
            ? 'Qofkan ma awoodi doono inuu kuu soo diro fariimo ama wicitaano. Waxaad ka qaadi kartaa bogga Asturnaanta.'
            : 'This person will no longer be able to message or call you. You can unblock them anytime in Privacy Settings.'
        }
        confirmLabel={language === 'so' ? 'Haa, xannib' : 'Block user'}
        cancelLabel={language === 'so' ? 'Jooji' : 'Cancel'}
        variant="danger"
        onConfirm={async () => {
          if (!confirmBlockUid || !activePeer) return;
          await blockUser(
            firebaseUser.uid,
            confirmBlockUid,
            activePeer.username,
            'Blocked from contact inspector'
          );
          setConfirmBlockUid(null);
          setInfoOpen(false);
          setSelectedTarget(null);
        }}
        onCancel={() => setConfirmBlockUid(null)}
      />

      {/* Mobile Slide-Out Left Navigation Drawer */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex"
          role="dialog"
          aria-modal="true"
          aria-label="MidnimoWllApp navigation drawer"
        >
          <div className="w-[290px] max-w-[85vw] h-full shadow-2xl">
            <WorkspaceSidebar
              onCloseDrawer={() => setDrawerOpen(false)}
              activeMessengerTab={activeMessengerTab}
              onSelectMessengerTab={handleSelectMessengerTab}
            />
          </div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1"
            onClick={() => setDrawerOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
