import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Bookmark,
  Contact,
  LogOut,
  MessageSquare,
  Phone,
  Radio,
  Settings,
  Shield,
  ShieldAlert,
  User,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../lib/firebase';
import { AvatarBadge } from '../ui/AvatarBadge';
import { BrandLogo } from '../ui/BrandLogo';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ThemeLanguageControls } from '../ui/ThemeLanguageControls';

interface WorkspaceSidebarProps {
  onCloseDrawer?: () => void;
  activeMessengerTab?: 'chats' | 'contacts' | 'saved' | null;
  onSelectMessengerTab?: (tab: 'chats' | 'contacts' | 'saved') => void;
}

export function WorkspaceSidebar({
  onCloseDrawer,
  activeMessengerTab,
  onSelectMessengerTab,
}: WorkspaceSidebarProps) {
  const { t, language } = useLanguage();
  const { firebaseUser, profile, isVerified, isSuperAdmin, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [unreadChats, setUnreadChats] = useState(0);
  const [pendingRequests, setPendingRequests] = useState(0);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  useEffect(() => {
    if (!firebaseUser) {
      setUnreadChats(0);
      setPendingRequests(0);
      setUnreadNotifs(0);
      return;
    }
    const uid = firebaseUser.uid;

    const unsubNotifs = onSnapshot(
      query(collection(db, 'users', uid, 'notifications'), where('read', '==', false), limit(30)),
      (snap) => setUnreadNotifs(snap.size),
      () => {}
    );

    if (!isVerified) {
      return () => unsubNotifs();
    }

    const unsubReqs = onSnapshot(
      query(
        collection(db, 'friendRequests'),
        where('toUid', '==', uid),
        where('status', '==', 'pending'),
        limit(30)
      ),
      (snap) => setPendingRequests(snap.size),
      () => {}
    );

    const unsubConvs = onSnapshot(
      query(collection(db, 'conversations'), where('memberUids', 'array-contains', uid), limit(50)),
      (snap) => {
        let sum = 0;
        snap.forEach((d) => {
          const data = d.data() as {
            archivedBy?: string[];
            unreadCounts?: Record<string, number>;
          };
          if (!data.archivedBy?.includes(uid)) {
            sum += data.unreadCounts?.[uid] ?? 0;
          }
        });
        setUnreadChats(sum);
      },
      () => {}
    );

    return () => {
      unsubNotifs();
      unsubReqs();
      unsubConvs();
    };
  }, [firebaseUser, isVerified]);

  const handleLogout = async () => {
    setConfirmSignOut(false);
    onCloseDrawer?.();
    await logout();
    navigate('/login');
  };

  const currentFull = `${location.pathname}${location.search}`;
  const inMessenger = location.pathname === '/dashboard' || location.pathname === '/messages';

  const isActive = (key: string, to?: string) => {
    if (inMessenger && activeMessengerTab) {
      if (key === 'chats') return activeMessengerTab === 'chats';
      if (key === 'contacts') return activeMessengerTab === 'contacts';
      if (key === 'saved') return activeMessengerTab === 'saved';
    }
    if (!to) return false;
    if (to.includes('?')) return currentFull === to;
    if (to === '/dashboard') {
      return (
        (location.pathname === '/dashboard' || location.pathname === '/messages') &&
        !location.search.includes('view=')
      );
    }
    return location.pathname === to;
  };

  const primaryNav = [
    {
      key: 'chats',
      label: t.nav.chats,
      icon: MessageSquare,
      badge: unreadChats > 0 ? unreadChats : undefined,
      to: '/dashboard',
      messengerTab: 'chats' as const,
    },
    {
      key: 'contacts',
      label: t.nav.contacts,
      icon: Contact,
      to: '/dashboard?view=contacts',
      messengerTab: 'contacts' as const,
    },
    {
      key: 'friends',
      label: t.nav.friends,
      icon: UserCheck,
      to: '/friends',
    },
    {
      key: 'requests',
      label: t.nav.friendRequests,
      icon: UserPlus,
      badge: pendingRequests > 0 ? pendingRequests : undefined,
      to: '/friend-requests',
    },
    {
      key: 'groups',
      label: t.nav.groups,
      icon: Users,
      to: '/groups',
    },
    {
      key: 'channels',
      label: t.nav.channels,
      icon: Radio,
      to: '/channels',
    },
    {
      key: 'calls',
      label: t.nav.calls,
      icon: Phone,
      to: '/calls',
    },
    {
      key: 'saved',
      label: t.nav.savedMessages,
      icon: Bookmark,
      to: '/dashboard?view=saved',
      messengerTab: 'saved' as const,
    },
    {
      key: 'meetings',
      label: t.nav.meetings,
      icon: Video,
      to: '/meetings',
    },
  ];

  const accountNav = [
    {
      key: 'notifications',
      label: t.nav.notifications,
      icon: Bell,
      badge: unreadNotifs > 0 ? unreadNotifs : undefined,
      to: '/notifications',
    },
    {
      key: 'profile',
      label: t.nav.profile,
      icon: User,
      to: '/profile',
    },
    {
      key: 'privacy',
      label: t.nav.privacy,
      icon: Shield,
      to: '/privacy',
    },
    {
      key: 'settings',
      label: t.nav.settings,
      icon: Settings,
      to: '/settings',
    },
    ...(isSuperAdmin
      ? [
          {
            key: 'admin',
            label: t.nav.admin,
            icon: ShieldAlert,
            to: '/admin',
          },
        ]
      : []),
  ];

  const renderNavItem = (item: {
    key: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    to: string;
    messengerTab?: 'chats' | 'contacts' | 'saved';
  }) => {
    const active = isActive(item.key, item.to);
    const Icon = item.icon;
    const classes = `w-full flex items-center justify-between gap-2.5 min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
      active
        ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-[#1E3A8A]/50 dark:text-[#14B8A6]'
        : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36] hover:text-[#0B1528] dark:hover:text-[#F1F5F9]'
    }`;

    const content = (
      <>
        <span className="flex items-center gap-3 min-w-0">
          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{item.label}</span>
        </span>
        {item.badge !== undefined && (
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#1D4ED8] dark:bg-[#14B8A6] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
            {item.badge > 99 ? '99+' : item.badge}
          </span>
        )}
      </>
    );

    if (item.messengerTab && onSelectMessengerTab) {
      return (
        <button
          key={item.key}
          type="button"
          onClick={() => {
            onSelectMessengerTab(item.messengerTab!);
            onCloseDrawer?.();
          }}
          className={classes}
        >
          {content}
        </button>
      );
    }

    return (
      <Link key={item.key} to={item.to} onClick={onCloseDrawer} className={classes}>
        {content}
      </Link>
    );
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-[#0B1528] text-[#0B1528] dark:text-[#F1F5F9]">
      {/* Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[#DCE4F0] dark:border-[#1D2F4F] shrink-0">
        <Link to="/" onClick={onCloseDrawer} className="whitespace-nowrap shrink-0">
          <BrandLogo size="sm" />
        </Link>
        {onCloseDrawer && (
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Close navigation menu"
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#94A3B8] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* User Profile Summary */}
      <div className="p-3.5 border-b border-[#DCE4F0] dark:border-[#1D2F4F] shrink-0">
        {firebaseUser ? (
          <>
            <Link
              to="/profile"
              onClick={onCloseDrawer}
              className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#F4F7FB] dark:hover:bg-[#101E36] transition-colors"
            >
              <AvatarBadge
                name={profile?.fullName || firebaseUser.email || 'User'}
                avatarUrl={profile?.avatarUrl}
                size="md"
                online={Boolean(profile?.online)}
              />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">
                  {profile?.fullName || firebaseUser.email}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                  {profile?.username ? `@${profile.username}` : firebaseUser.email}
                </p>
              </div>
            </Link>
            {!isVerified && (
              <Link
                to="/profile"
                onClick={onCloseDrawer}
                className="mt-2 block px-2.5 py-1.5 rounded-lg bg-[#FFFBEB] dark:bg-[#2E1E08]/70 border border-[#FCD34D] dark:border-[#92400E] text-[11px] font-medium text-[#92400E] dark:text-[#FDE68A]"
              >
                {language === 'so'
                  ? 'Xaqiiji iimaylka si aad u hadasho →'
                  : 'Verify email to unlock chats →'}
              </Link>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              onClick={onCloseDrawer}
              className="flex-1 min-h-[40px] flex items-center justify-center rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] text-xs font-medium hover:border-[#14B8A6]"
            >
              {t.nav.signIn}
            </Link>
            <Link
              to="/register"
              onClick={onCloseDrawer}
              className="flex-1 min-h-[40px] flex items-center justify-center rounded-xl bg-[#1D4ED8] dark:bg-[#2563EB] text-white text-xs font-medium"
            >
              {t.nav.createAccount}
            </Link>
          </div>
        )}
      </div>

      {/* Navigation Links */}
      <nav
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5"
        aria-label="MidnimoWllApp Navigation"
      >
        <div className="space-y-0.5">{primaryNav.map(renderNavItem)}</div>
        <div className="pt-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F] space-y-0.5">
          {accountNav.map(renderNavItem)}
        </div>
      </nav>

      {/* Footer Preferences & Sign Out */}
      <div className="p-3.5 border-t border-[#DCE4F0] dark:border-[#1D2F4F] space-y-3 shrink-0">
        <ThemeLanguageControls />
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <Link
            to="/"
            onClick={onCloseDrawer}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-white min-h-[32px]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.nav.backToLanding}</span>
          </Link>
          {firebaseUser && (
            <button
              type="button"
              onClick={() => setConfirmSignOut(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:underline cursor-pointer min-h-[32px]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{language === 'so' ? 'Ka bax' : 'Sign out'}</span>
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmSignOut}
        title={language === 'so' ? 'Ka bax MidnimoWllApp?' : 'Sign out of MidnimoWllApp?'}
        description={
          language === 'so'
            ? 'Waxaad dib ugu soo laaban kartaa waqti kasta adigoo isticmaalaya iimaylkaaga iyo eraygaaga sirta ah.'
            : 'You can sign back in anytime with your account credentials.'
        }
        confirmLabel={language === 'so' ? 'Haa, ka bax' : 'Sign out'}
        cancelLabel={language === 'so' ? 'Jooji' : 'Cancel'}
        variant="danger"
        onConfirm={handleLogout}
        onCancel={() => setConfirmSignOut(false)}
      />
    </div>
  );
}
