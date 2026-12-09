import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ban, Flag, MessageSquare, Phone, Search, UserMinus, UserPlus } from 'lucide-react';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { AppShell } from '../components/layout/AppShell';
import { AvatarBadge } from '../components/ui/AvatarBadge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Input } from '../components/ui/Input';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { useAuth, UserPublicDoc } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  blockUser,
  BlockedUserDoc,
  FriendEdgeDoc,
  removeFriend,
  searchUsers,
  sendFriendRequest,
  submitReport,
} from '../lib/socialService';

export function FriendsPage() {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser, profile, isVerified } = useAuth();
  const navigate = useNavigate();

  const [friends, setFriends] = useState<FriendEdgeDoc[]>([]);
  const [blocked, setBlocked] = useState<BlockedUserDoc[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [friendFilter, setFriendFilter] = useState('');
  const [searchResults, setSearchResults] = useState<UserPublicDoc[]>([]);
  const [searching, setSearching] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loadingFriends, setLoadingFriends] = useState(true);

  const [pendingAction, setPendingAction] = useState<
    | { type: 'remove'; uid: string; name: string }
    | { type: 'block'; uid: string; name: string; username: string }
    | null
  >(null);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setLoadingFriends(false);
      return;
    }
    const uid = firebaseUser.uid;
    const unsubFriends = onSnapshot(
      query(collection(db, 'users', uid, 'friends'), limit(100)),
      (snap) => {
        setFriends(snap.docs.map((d) => d.data() as FriendEdgeDoc));
        setLoadingFriends(false);
      },
      (err) => {
        setLoadingFriends(false);
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/friends`);
      }
    );

    const unsubBlocked = onSnapshot(
      query(collection(db, 'users', uid, 'blocked'), limit(100)),
      (snap) => {
        setBlocked(snap.docs.map((d) => d.data() as BlockedUserDoc));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/blocked`);
      }
    );

    return () => {
      unsubFriends();
      unsubBlocked();
    };
  }, [authReady, firebaseUser]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !searchTerm.trim()) return;
    setFeedback(null);
    setSearching(true);
    try {
      const results = await searchUsers(searchTerm, firebaseUser.uid);
      setSearchResults(results);
      if (results.length === 0) {
        setFeedback({
          type: 'error',
          text: language === 'so' ? 'Cidna lagama helin raadintaas.' : 'No matching users found.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Search failed.',
      });
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (target: UserPublicDoc) => {
    if (!profile) return;
    setFeedback(null);
    try {
      await sendFriendRequest(profile, target);
      setFeedback({
        type: 'success',
        text:
          language === 'so'
            ? `Codsiga saaxiibtinimada waxaa loo diray @${target.username}.`
            : `Friend request sent to @${target.username}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not send request.',
      });
    }
  };

  const handleReport = async (targetUid: string, targetUsername: string) => {
    if (!firebaseUser) return;
    try {
      await submitReport({
        reporterUid: firebaseUser.uid,
        targetType: 'user',
        targetId: targetUid,
        reason: 'User abuse / harassment report',
        details: `Reported @${targetUsername} from Friends directory.`,
      });
      setFeedback({
        type: 'success',
        text:
          language === 'so'
            ? 'Warbixinta waxaa loo diray kooxda hubinta.'
            : 'Report submitted for moderation review.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Report failed.',
      });
    }
  };

  const blockedSet = new Set(blocked.map((b) => b.blockedUid));
  const friendSet = new Set(friends.map((f) => f.friendUid));

  const filteredFriends = useMemo(() => {
    const q = friendFilter.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter(
      (f) => f.fullName.toLowerCase().includes(q) || f.username.toLowerCase().includes(q)
    );
  }, [friends, friendFilter]);

  return (
    <AppShell
      title={t.pages.friends.title}
      subtitle={t.pages.friends.subtitle}
      actions={
        <Link
          to="/friend-requests"
          className="inline-flex items-center justify-center min-h-[38px] px-3.5 rounded-xl text-xs font-medium bg-[#0D9488] hover:bg-[#0F766E] text-white whitespace-nowrap"
        >
          {t.nav.friendRequests}
        </Link>
      }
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
          {/* Global Directory Search */}
          <Card className="space-y-4">
            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
              <div className="flex-1">
                <Input
                  label={language === 'so' ? 'Raadi isticmaalayaal' : 'Find people'}
                  placeholder={language === 'so' ? 'Magac ama @username...' : 'Full name or @username...'}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Button type="submit" variant="primary" loading={searching}>
                <Search className="w-4 h-4" />
                <span>{language === 'so' ? 'Raadi' : 'Search'}</span>
              </Button>
            </form>

            {feedback && (
              <StateView
                variant={feedback.type}
                title={feedback.type === 'success' ? t.states.successTitle : t.states.errorTitle}
                description={feedback.text}
              />
            )}

            {searchResults.length > 0 && (
              <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F] border-t border-[#DCE4F0] dark:border-[#1D2F4F] pt-2">
                {searchResults.map((u) => {
                  const isFriend = friendSet.has(u.uid);
                  const isBlocked = blockedSet.has(u.uid);
                  return (
                    <div
                      key={u.uid}
                      className="py-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarBadge name={u.fullName} avatarUrl={u.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">{u.fullName}</p>
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                            @{u.username}
                            <span className="mx-1.5">·</span>
                            {u.country}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!isFriend && !isBlocked && (
                          <Button
                            size="sm"
                            variant="teal"
                            disabled={!isVerified}
                            onClick={() => void handleSendRequest(u)}
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{language === 'so' ? 'Dir codsi' : 'Add friend'}</span>
                          </Button>
                        )}
                        {isFriend && (
                          <Link
                            to={`/messages?peer=${u.uid}`}
                            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-medium bg-[#1D4ED8] text-white"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>{t.nav.messages}</span>
                          </Link>
                        )}
                        {!isBlocked && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={!isVerified}
                            onClick={() =>
                              setPendingAction({
                                type: 'block',
                                uid: u.uid,
                                name: u.fullName,
                                username: u.username,
                              })
                            }
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>{language === 'so' ? 'Xannib' : 'Block'}</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Accepted Friends List */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold">
                  {language === 'so' ? 'Asxaabtaada' : 'Your Friends'}
                </h2>
                <span className="text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  ({friends.length})
                </span>
              </div>
              {friends.length > 0 && (
                <div className="relative w-full sm:w-64">
                  <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={friendFilter}
                    onChange={(e) => setFriendFilter(e.target.value)}
                    placeholder={language === 'so' ? 'Shaandhee asxaabta...' : 'Filter friends...'}
                    className="w-full min-h-[36px] pl-8 pr-3 rounded-xl text-xs bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                  />
                </div>
              )}
            </div>

            {loadingFriends ? (
              <StateView variant="loading" title={t.states.loading} />
            ) : filteredFriends.length === 0 ? (
              <StateView
                variant="empty"
                title={language === 'so' ? 'Weli asxaab ma lihid' : 'No friends found'}
                description={
                  language === 'so'
                    ? 'Raadi dadka sare ku jira oo u dir codsi saaxiibtinimo.'
                    : 'Search for people above and send a friend request to connect.'
                }
              />
            ) : (
              <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F]">
                {filteredFriends.map((friend) => (
                  <div
                    key={friend.friendUid}
                    className="py-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarBadge
                        name={friend.fullName}
                        avatarUrl={friend.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{friend.fullName}</p>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                          @{friend.username}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        to={`/messages?peer=${friend.friendUid}`}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-medium bg-[#1D4ED8] hover:bg-[#1E40AF] text-white transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{t.nav.messages}</span>
                      </Link>
                      <Link
                        to={`/calls?peer=${friend.friendUid}`}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-medium border border-[#DCE4F0] dark:border-[#1D2F4F] hover:border-[#14B8A6] transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{t.nav.calls}</span>
                      </Link>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!isVerified}
                        onClick={() =>
                          setPendingAction({
                            type: 'remove',
                            uid: friend.friendUid,
                            name: friend.fullName,
                          })
                        }
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>{language === 'so' ? 'Ka saar' : 'Remove'}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!isVerified}
                        onClick={() =>
                          setPendingAction({
                            type: 'block',
                            uid: friend.friendUid,
                            name: friend.fullName,
                            username: friend.username,
                          })
                        }
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>{language === 'so' ? 'Xannib' : 'Block'}</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!isVerified}
                        onClick={() => void handleReport(friend.friendUid, friend.username)}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>{language === 'so' ? 'Warbixi' : 'Report'}</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction?.type === 'block'
            ? language === 'so'
              ? `Ma hubtaa inaad xannibto ${pendingAction.name}?`
              : `Block ${pendingAction.name}?`
            : language === 'so'
            ? `Ka saar ${pendingAction?.name || ''}?`
            : `Remove ${pendingAction?.name || ''}?`
        }
        description={
          pendingAction?.type === 'block'
            ? language === 'so'
              ? 'Qofkan ma awoodi doono inuu kuu soo diro fariimo ama wicitaano.'
              : 'This user will be blocked from messaging or calling you.'
            : language === 'so'
            ? 'Waxaad markasta dib u diri kartaa codsi saaxiibtinimo.'
            : 'They will be removed from your friends list.'
        }
        confirmLabel={
          pendingAction?.type === 'block'
            ? language === 'so'
              ? 'Haa, xannib'
              : 'Block'
            : language === 'so'
            ? 'Haa, ka saar'
            : 'Remove'
        }
        cancelLabel={language === 'so' ? 'Jooji' : 'Cancel'}
        variant="danger"
        onConfirm={async () => {
          if (!firebaseUser || !pendingAction) return;
          if (pendingAction.type === 'remove') {
            await removeFriend(firebaseUser.uid, pendingAction.uid);
          } else {
            await blockUser(firebaseUser.uid, pendingAction.uid, pendingAction.username);
          }
          setPendingAction(null);
        }}
        onCancel={() => setPendingAction(null)}
      />
    </AppShell>
  );
}
