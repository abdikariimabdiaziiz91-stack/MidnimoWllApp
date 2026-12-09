import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { UserPublicDoc } from '../context/AuthContext';

export interface FriendRequestDoc {
  id: string;
  fromUid: string;
  toUid: string;
  fromName: string;
  fromUsername: string;
  toName: string;
  toUsername: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FriendEdgeDoc {
  uid: string;
  friendUid: string;
  fullName: string;
  username: string;
  avatarUrl?: string;
  createdAt?: unknown;
}

export interface BlockedUserDoc {
  uid: string;
  blockedUid: string;
  blockedUsername?: string;
  reason?: string;
  createdAt?: unknown;
}

export function getDeterministicPairId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}_${uidB}` : `${uidB}_${uidA}`;
}

export function createClientId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function createNotification(params: {
  recipientUid: string;
  actorUid: string;
  type:
    | 'message'
    | 'friend_request'
    | 'friend_accepted'
    | 'incoming_call'
    | 'missed_call'
    | 'group_invite'
    | 'channel_update'
    | 'meeting_invite';
  title: string;
  body: string;
  link: string;
}): Promise<void> {
  if (params.recipientUid === params.actorUid) return;
  const id = createClientId('notif');
  const path = `users/${params.recipientUid}/notifications/${id}`;
  try {
    await setDoc(doc(db, 'users', params.recipientUid, 'notifications', id), {
      id,
      recipientUid: params.recipientUid,
      actorUid: params.actorUid,
      type: params.type,
      title: params.title.slice(0, 150),
      body: params.body.slice(0, 400),
      link: params.link.slice(0, 200),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Notification creation failure should not block primary action
  }
}

export async function searchUsers(term: string, currentUid: string): Promise<UserPublicDoc[]> {
  const clean = term.trim().replace(/^@+/, '').toLowerCase();
  if (!clean) return [];

  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('accountStatus', '==', 'active'), limit(100))
    );
    const matches: UserPublicDoc[] = [];
    snap.forEach((d) => {
      const u = d.data() as UserPublicDoc;
      if (
        u.uid !== currentUid &&
        (u.usernameLower.includes(clean) || u.fullNameLower.includes(clean))
      ) {
        matches.push(u);
      }
    });
    matches.sort((a, b) => {
      const aPrefix = a.usernameLower.startsWith(clean) || a.fullNameLower.startsWith(clean) ? 0 : 1;
      const bPrefix = b.usernameLower.startsWith(clean) || b.fullNameLower.startsWith(clean) ? 0 : 1;
      if (aPrefix !== bPrefix) return aPrefix - bPrefix;
      return a.fullName.localeCompare(b.fullName);
    });
    return matches.slice(0, 20);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function sendFriendRequest(
  me: UserPublicDoc,
  target: UserPublicDoc
): Promise<void> {
  if (me.uid === target.uid) {
    throw new Error('You cannot send a friend request to yourself.');
  }
  if (target.privacy?.friendRequestPermission === 'nobody') {
    throw new Error('This user is not accepting friend requests.');
  }

  const reqId = getDeterministicPairId(me.uid, target.uid);
  const reqRef = doc(db, 'friendRequests', reqId);

  try {
    const existingFriend = await getDoc(doc(db, 'users', me.uid, 'friends', target.uid));
    if (existingFriend.exists()) {
      throw new Error('You are already friends with this user.');
    }

    const existingReq = await getDoc(reqRef);
    if (existingReq.exists()) {
      const data = existingReq.data() as FriendRequestDoc;
      if (data.status === 'pending') {
        throw new Error('A friend request is already pending between you and this user.');
      }
      if (data.status === 'declined' || data.status === 'cancelled') {
        await deleteDoc(reqRef);
      }
    }

    await setDoc(reqRef, {
      id: reqId,
      fromUid: me.uid,
      toUid: target.uid,
      fromName: me.fullName.slice(0, 100),
      fromUsername: me.username.slice(0, 30),
      toName: target.fullName.slice(0, 100),
      toUsername: target.username.slice(0, 30),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await createNotification({
      recipientUid: target.uid,
      actorUid: me.uid,
      type: 'friend_request',
      title: `${me.fullName} (@${me.username})`,
      body: 'Sent you a friend request.',
      link: '/friend-requests',
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('cannot') ||
        err.message.includes('already') ||
        err.message.includes('not accepting'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `friendRequests/${reqId}`);
  }
}

export async function acceptFriendRequest(
  req: FriendRequestDoc,
  me: UserPublicDoc
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'friendRequests', req.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });

    const myEdge: Record<string, unknown> = {
      uid: me.uid,
      friendUid: req.fromUid,
      fullName: req.fromName,
      username: req.fromUsername,
      createdAt: serverTimestamp(),
    };
    const otherEdge: Record<string, unknown> = {
      uid: req.fromUid,
      friendUid: me.uid,
      fullName: me.fullName,
      username: me.username,
      createdAt: serverTimestamp(),
    };
    if (me.avatarUrl) otherEdge.avatarUrl = me.avatarUrl;

    batch.set(doc(db, 'users', me.uid, 'friends', req.fromUid), myEdge);
    batch.set(doc(db, 'users', req.fromUid, 'friends', me.uid), otherEdge);
    await batch.commit();

    await createNotification({
      recipientUid: req.fromUid,
      actorUid: me.uid,
      type: 'friend_accepted',
      title: `${me.fullName} (@${me.username})`,
      body: 'Accepted your friend request.',
      link: '/friends',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `friendRequests/${req.id}`);
  }
}

export async function declineFriendRequest(reqId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'friendRequests', reqId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friendRequests/${reqId}`);
  }
}

export async function cancelFriendRequest(reqId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'friendRequests', reqId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `friendRequests/${reqId}`);
  }
}

export async function removeFriend(myUid: string, friendUid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', myUid, 'friends', friendUid));
    batch.delete(doc(db, 'users', friendUid, 'friends', myUid));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${myUid}/friends/${friendUid}`);
  }
}

export async function blockUser(
  myUid: string,
  targetUid: string,
  targetUsername?: string,
  reason?: string
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', myUid, 'blocked', targetUid), {
      uid: myUid,
      blockedUid: targetUid,
      ...(targetUsername ? { blockedUsername: targetUsername.slice(0, 30) } : {}),
      ...(reason ? { reason: reason.slice(0, 300) } : {}),
      createdAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'users', myUid, 'friends', targetUid));
    batch.delete(doc(db, 'users', targetUid, 'friends', myUid));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${myUid}/blocked/${targetUid}`);
  }
}

export async function unblockUser(myUid: string, targetUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', myUid, 'blocked', targetUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${myUid}/blocked/${targetUid}`);
  }
}

export async function submitReport(params: {
  reporterUid: string;
  targetType: 'user' | 'group' | 'channel' | 'message';
  targetId: string;
  reason: string;
  details: string;
  reportedTextExcerpt?: string;
}): Promise<void> {
  const id = createClientId('rep');
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      reporterUid: params.reporterUid,
      targetType: params.targetType,
      targetId: params.targetId.slice(0, 256),
      reason: params.reason.slice(0, 120),
      details: params.details.slice(0, 1500),
      ...(params.reportedTextExcerpt
        ? { reportedTextExcerpt: params.reportedTextExcerpt.slice(0, 1000) }
        : {}),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reports/${id}`);
  }
}
