import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, limit, onSnapshot, query } from 'firebase/firestore';
import { AppShell } from '../components/layout/AppShell';
import { AvatarBadge } from '../components/ui/AvatarBadge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { DEFAULT_PRIVACY, useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { BlockedUserDoc, unblockUser } from '../lib/socialService';
import { PrivacySettings } from '../types/app';

export function PrivacySettingsPage() {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser, profile, updatePrivacySettings, isVerified } = useAuth();
  const navigate = useNavigate();
  const [privacy, setPrivacy] = useState<PrivacySettings>(DEFAULT_PRIVACY);
  const [blocked, setBlocked] = useState<BlockedUserDoc[]>([]);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmUnblock, setConfirmUnblock] = useState<BlockedUserDoc | null>(null);

  useEffect(() => {
    if (profile?.privacy) {
      setPrivacy(profile.privacy);
    }
  }, [profile]);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    return onSnapshot(
      query(collection(db, 'users', uid, 'blocked'), limit(100)),
      (snap) => {
        setBlocked(snap.docs.map((d) => d.data() as BlockedUserDoc));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/blocked`);
      }
    );
  }, [authReady, firebaseUser]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      await updatePrivacySettings(privacy);
      setStatusMsg({
        type: 'success',
        text: language === 'so' ? 'Dejinta asturnaanta waa la keydiyay.' : 'Privacy settings saved.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save privacy settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell title={t.pages.privacy.title} subtitle={t.pages.privacy.subtitle}>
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
        <div className="space-y-6 max-w-3xl animate-fade-up">
          <Card>
            <form onSubmit={handleSave} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium">
                    {language === 'so' ? 'Xaaladda Online-ka' : 'Who can see online status'}
                  </label>
                  <select
                    value={privacy.onlineStatusVisibility}
                    onChange={(e) =>
                      setPrivacy({
                        ...privacy,
                        onlineStatusVisibility: e.target.value as PrivacySettings['onlineStatusVisibility'],
                      })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl text-sm bg-white dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F]"
                  >
                    <option value="everyone">{language === 'so' ? 'Qof walba' : 'Everyone'}</option>
                    <option value="friends">{language === 'so' ? 'Asxaabta oo keliya' : 'Friends only'}</option>
                    <option value="nobody">{language === 'so' ? 'Cidna' : 'Nobody'}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium">
                    {language === 'so' ? 'Markii u dambeysay (Last seen)' : 'Who can see last seen'}
                  </label>
                  <select
                    value={privacy.lastSeenVisibility}
                    onChange={(e) =>
                      setPrivacy({
                        ...privacy,
                        lastSeenVisibility: e.target.value as PrivacySettings['lastSeenVisibility'],
                      })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl text-sm bg-white dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F]"
                  >
                    <option value="everyone">{language === 'so' ? 'Qof walba' : 'Everyone'}</option>
                    <option value="friends">{language === 'so' ? 'Asxaabta oo keliya' : 'Friends only'}</option>
                    <option value="nobody">{language === 'so' ? 'Cidna' : 'Nobody'}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium">
                    {language === 'so' ? 'Cidda ku soo diri karta fariin' : 'Who can send messages'}
                  </label>
                  <select
                    value={privacy.messagePermission}
                    onChange={(e) =>
                      setPrivacy({
                        ...privacy,
                        messagePermission: e.target.value as PrivacySettings['messagePermission'],
                      })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl text-sm bg-white dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F]"
                  >
                    <option value="friends">{language === 'so' ? 'Asxaabta oo keliya' : 'Friends only'}</option>
                    <option value="everyone">{language === 'so' ? 'Qof walba' : 'Everyone'}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium">
                    {language === 'so' ? 'Cidda diri karta codsi saaxiibtinimo' : 'Who can send friend requests'}
                  </label>
                  <select
                    value={privacy.friendRequestPermission}
                    onChange={(e) =>
                      setPrivacy({
                        ...privacy,
                        friendRequestPermission: e.target.value as PrivacySettings['friendRequestPermission'],
                      })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl text-sm bg-white dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F]"
                  >
                    <option value="everyone">{language === 'so' ? 'Qof walba' : 'Everyone'}</option>
                    <option value="nobody">{language === 'so' ? 'Cidna' : 'Nobody'}</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-sm font-medium">
                    {language === 'so' ? 'Cidda kugu dari karta kooxaha' : 'Who can invite you to groups'}
                  </label>
                  <select
                    value={privacy.groupInvitePermission}
                    onChange={(e) =>
                      setPrivacy({
                        ...privacy,
                        groupInvitePermission: e.target.value as PrivacySettings['groupInvitePermission'],
                      })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl text-sm bg-white dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F]"
                  >
                    <option value="friends">{language === 'so' ? 'Asxaabta oo keliya' : 'Friends only'}</option>
                    <option value="everyone">{language === 'so' ? 'Qof walba' : 'Everyone'}</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-[#DCE4F0] dark:border-[#1D2F4F] space-y-3">
                <h2 className="text-sm font-semibold">
                  {language === 'so' ? 'Doorbidyada Ogeysiisyada' : 'Notification Preferences'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  {(
                    [
                      ['notifyMessages', language === 'so' ? 'Fariimo cusub' : 'New messages'],
                      ['notifyFriendRequests', language === 'so' ? 'Codsiyada saaxiibtinimada' : 'Friend requests'],
                      ['notifyCalls', language === 'so' ? 'Wicitaanada' : 'Incoming & missed calls'],
                      ['notifyGroupsAndChannels', language === 'so' ? 'Kooxaha & Kanaalada' : 'Groups & channels'],
                      ['notifyMeetings', language === 'so' ? 'Martiqaadyada shirarka' : 'Meeting invitations'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={privacy[key]}
                        onChange={(e) => setPrivacy({ ...privacy, [key]: e.target.checked })}
                        className="w-4 h-4 accent-[#0D9488]"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {statusMsg && (
                <StateView
                  variant={statusMsg.type}
                  title={statusMsg.type === 'success' ? t.states.successTitle : t.states.errorTitle}
                  description={statusMsg.text}
                />
              )}

              <Button type="submit" variant="primary" loading={saving}>
                {language === 'so' ? 'Keydi Asturnaanta' : 'Save Privacy Settings'}
              </Button>
            </form>
          </Card>

          {/* Blocked Users */}
          <Card className="space-y-4">
            <h2 className="text-base font-semibold">
              {language === 'so' ? 'Isticmaalayaasha La Xannibay' : 'Blocked Accounts'}
            </h2>
            {blocked.length === 0 ? (
              <StateView
                variant="empty"
                title={language === 'so' ? 'Cidna ma xannibin' : 'No blocked accounts'}
              />
            ) : (
              <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F]">
                {blocked.map((b) => (
                  <div key={b.blockedUid} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <AvatarBadge name={b.blockedUsername || b.blockedUid} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {b.blockedUsername ? `@${b.blockedUsername}` : b.blockedUid}
                        </p>
                        {b.reason && (
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                            {b.reason}
                          </p>
                        )}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!isVerified}
                      onClick={() => setConfirmUnblock(b)}
                    >
                      {language === 'so' ? 'Ka qaad xannibaadda' : 'Unblock'}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmUnblock)}
        title={
          language === 'so'
            ? `Ka qaad xannibaadda ${
                confirmUnblock?.blockedUsername ? `@${confirmUnblock.blockedUsername}` : ''
              }?`
            : `Unblock ${
                confirmUnblock?.blockedUsername ? `@${confirmUnblock.blockedUsername}` : 'user'
              }?`
        }
        description={
          language === 'so'
            ? 'Isticmaalahan wuxuu markale awoodi doonaa inuu kula soo xiriiro iyadoo loo eegayo dejintaada asturnaanta.'
            : 'This account will be able to contact you again according to your privacy settings.'
        }
        confirmLabel={language === 'so' ? 'Haa, ka qaad' : 'Unblock'}
        cancelLabel={language === 'so' ? 'Jooji' : 'Cancel'}
        variant="primary"
        onConfirm={async () => {
          if (!firebaseUser || !confirmUnblock) return;
          await unblockUser(firebaseUser.uid, confirmUnblock.blockedUid);
          setConfirmUnblock(null);
        }}
        onCancel={() => setConfirmUnblock(null)}
      />
    </AppShell>
  );
}
