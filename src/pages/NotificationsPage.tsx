import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  MessageSquare,
  PhoneIncoming,
  Trash2,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface NotificationDoc {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  createdAt?: { toDate?: () => Date };
}

function NotificationIcon({ type }: { type: string }) {
  if (type === 'message') return <MessageSquare className="w-4 h-4" />;
  if (type === 'friend_request' || type === 'friend_accepted') return <UserPlus className="w-4 h-4" />;
  if (type === 'incoming_call' || type === 'missed_call') return <PhoneIncoming className="w-4 h-4" />;
  if (type === 'group_invite') return <Users className="w-4 h-4" />;
  if (type === 'meeting_invite') return <Video className="w-4 h-4" />;
  return <Bell className="w-4 h-4" />;
}

export function NotificationsPage() {
  const { t, language } = useLanguage();
  const { authReady, firebaseUser } = useAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState<NotificationDoc[]>([]);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setLoading(false);
      return;
    }
    const uid = firebaseUser.uid;
    return onSnapshot(
      query(
        collection(db, 'users', uid, 'notifications'),
        orderBy('createdAt', 'desc'),
        limit(50)
      ),
      (snap) => {
        setItems(snap.docs.map((d) => d.data() as NotificationDoc));
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/notifications`);
      }
    );
  }, [authReady, firebaseUser]);

  const markAllRead = async () => {
    if (!firebaseUser) return;
    const unread = items.filter((i) => !i.read);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'users', firebaseUser.uid, 'notifications', n.id), { read: true });
    });
    await batch.commit();
  };

  const unreadCount = items.filter((i) => !i.read).length;
  const visibleItems = useMemo(
    () => (filter === 'unread' ? items.filter((i) => !i.read) : items),
    [items, filter]
  );

  return (
    <AppShell
      title={t.pages.notifications.title}
      subtitle={t.pages.notifications.subtitle}
      actions={
        unreadCount > 0 ? (
          <Button size="sm" variant="teal" onClick={() => void markAllRead()}>
            <CheckCheck className="w-3.5 h-3.5" />
            <span>{language === 'so' ? 'Dhammaan calaamadee' : 'Mark all read'}</span>
          </Button>
        ) : undefined
      }
    >
      {!authReady || loading ? (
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
        <div className="space-y-4 animate-fade-up">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                  : 'bg-white dark:bg-[#0B1528] border-[#DCE4F0] dark:border-[#1D2F4F] text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              {t.messenger.all} ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                filter === 'unread'
                  ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                  : 'bg-white dark:bg-[#0B1528] border-[#DCE4F0] dark:border-[#1D2F4F] text-[#475569] dark:text-[#94A3B8]'
              }`}
            >
              {t.messenger.unread} ({unreadCount})
            </button>
          </div>

          {visibleItems.length === 0 ? (
            <StateView
              variant="empty"
              title={language === 'so' ? 'Ma jiraan ogeysiisyo cusub' : 'No notifications yet'}
              description={t.pages.notifications.subtitle}
            />
          ) : (
            <Card padding="none" className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F] overflow-hidden">
              {visibleItems.map((item) => (
                <div
                  key={item.id}
                  className={`p-4 flex items-center justify-between gap-3 ${
                    item.read ? '' : 'bg-[#1D4ED8]/5 dark:bg-[#1E3A8A]/20'
                  }`}
                >
                  <Link
                    to={item.link || '/dashboard'}
                    onClick={() => {
                      if (!item.read) {
                        void updateDoc(doc(db, 'users', firebaseUser.uid, 'notifications', item.id), {
                          read: true,
                        });
                      }
                    }}
                    className="flex-1 min-w-0 flex items-start gap-3"
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        item.read
                          ? 'bg-[#F4F7FB] dark:bg-[#101E36] text-[#64748B] dark:text-[#94A3B8]'
                          : 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:text-[#14B8A6]'
                      }`}
                    >
                      <NotificationIcon type={item.type} />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-semibold truncate">{item.title}</p>
                      <p className="text-xs text-[#475569] dark:text-[#94A3B8]">{item.body}</p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                        {item.createdAt?.toDate ? item.createdAt.toDate().toLocaleString() : ''}
                      </p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    aria-label="Delete notification"
                    onClick={() =>
                      void deleteDoc(doc(db, 'users', firebaseUser.uid, 'notifications', item.id))
                    }
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-[#64748B] hover:text-[#DC2626] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}
    </AppShell>
  );
}
