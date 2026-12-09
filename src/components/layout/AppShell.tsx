import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  Bell,
  Menu,
  MessageSquare,
  Phone,
  Search,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../lib/firebase';
import { AvatarBadge } from '../ui/AvatarBadge';
import { BrandLogo } from '../ui/BrandLogo';
import { WorkspaceSidebar } from './WorkspaceSidebar';

interface AppShellProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  fullBleed?: boolean;
  hideMobileBottomNav?: boolean;
}

export function AppShell({
  title,
  subtitle,
  actions,
  children,
  fullBleed = false,
  hideMobileBottomNav = false,
}: AppShellProps) {
  const { t, language } = useLanguage();
  const { firebaseUser, profile, isSuperAdmin, isVerified } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  useEffect(() => {
    return onSnapshot(
      doc(db, 'platformSettings', 'global'),
      (snap) => setMaintenanceMode(Boolean(snap.exists() && snap.data()?.maintenanceMode)),
      () => {}
    );
  }, []);

  useEffect(() => {
    if (!firebaseUser) {
      setUnreadNotifs(0);
      return;
    }
    return onSnapshot(
      query(
        collection(db, 'users', firebaseUser.uid, 'notifications'),
        where('read', '==', false),
        limit(30)
      ),
      (snap) => setUnreadNotifs(snap.size),
      () => {}
    );
  }, [firebaseUser]);

  const mobileTabs = [
    { to: '/dashboard', label: t.nav.chats, icon: MessageSquare },
    { to: '/friends', label: t.nav.friends, icon: UserCheck },
    { to: '/calls', label: t.nav.calls, icon: Phone },
    { to: '/groups', label: t.nav.groups, icon: Users },
    { to: '/settings', label: t.nav.settings, icon: Settings },
  ];

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] dark:bg-[#060D1A] text-[#0B1528] dark:text-[#F1F5F9]">
      {/* Desktop Unified Telegram-Inspired Navigation Sidebar */}
      <aside className="hidden lg:flex w-[256px] shrink-0 flex-col border-r border-[#DCE4F0] dark:border-[#1D2F4F] sticky top-0 h-screen">
        <WorkspaceSidebar />
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Sticky Header */}
        <header className="lg:hidden sticky top-0 z-30 h-[54px] px-3 flex items-center justify-between gap-2 border-b border-[#DCE4F0] dark:border-[#1D2F4F] bg-white/95 dark:bg-[#0B1528]/95 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#334155] dark:text-[#E2E8F0] hover:bg-[#F4F7FB] dark:hover:bg-[#101E36]"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>

          <span className="text-sm font-bold font-display truncate px-1 text-[#0B1528] dark:text-[#F1F5F9]">
            {title}
          </span>

          <div className="flex items-center gap-0.5 shrink-0">
            <Link
              to="/notifications"
              aria-label={t.nav.notifications}
              className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] dark:text-[#94A3B8]"
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadNotifs > 0 && (
                <span className="absolute top-2 right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#1D4ED8] dark:bg-[#14B8A6] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifs > 9 ? '9+' : unreadNotifs}
                </span>
              )}
            </Link>
          </div>
        </header>

        {/* Desktop Sticky Top Header */}
        <header className="hidden lg:flex h-16 px-6 xl:px-8 items-center justify-between gap-6 border-b border-[#DCE4F0] dark:border-[#1D2F4F] bg-white/90 dark:bg-[#0B1528]/90 backdrop-blur-md sticky top-0 z-20">
          <div className="min-w-0">
            <h1 className="text-lg font-bold font-display text-[#0B1528] dark:text-[#F1F5F9] truncate">
              {title}
            </h1>
            {subtitle && (
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard?view=contacts')}
              className="inline-flex items-center gap-2 min-h-[38px] px-3.5 rounded-xl text-xs bg-[#F4F7FB] dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F] text-[#64748B] dark:text-[#94A3B8] hover:border-[#14B8A6] transition-colors cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.messenger.searchPlaceholder}</span>
            </button>

            {actions}

            <Link
              to="/notifications"
              aria-label={t.nav.notifications}
              className="relative min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] text-[#475569] dark:text-[#94A3B8] hover:border-[#14B8A6] transition-colors"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-4 px-1 rounded-full bg-[#1D4ED8] dark:bg-[#14B8A6] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifs > 99 ? '99+' : unreadNotifs}
                </span>
              )}
            </Link>

            {firebaseUser ? (
              <Link
                to="/profile"
                className="inline-flex items-center gap-2.5 min-h-[38px] pl-1.5 pr-3 py-1 rounded-xl border border-[#DCE4F0] dark:border-[#1D2F4F] hover:border-[#14B8A6] transition-colors"
              >
                <AvatarBadge
                  name={profile?.fullName || firebaseUser.email || 'U'}
                  avatarUrl={profile?.avatarUrl}
                  size="xs"
                  online={Boolean(profile?.online)}
                />
                <span className="text-xs font-medium max-w-[140px] truncate">
                  {profile?.fullName || firebaseUser.email}
                </span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center justify-center min-h-[38px] px-3.5 rounded-xl text-xs font-medium bg-[#1D4ED8] dark:bg-[#2563EB] text-white whitespace-nowrap"
              >
                {t.nav.signIn}
              </Link>
            )}
          </div>
        </header>

        {/* Main Scroll Container */}
        <main
          className={
            fullBleed
              ? `flex-1 flex flex-col min-h-0 ${hideMobileBottomNav ? '' : 'pb-16 lg:pb-0'}`
              : 'flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-8 max-w-6xl w-full mx-auto'
          }
        >
          {maintenanceMode && !isSuperAdmin && (
            <div
              className={`${
                fullBleed ? 'm-3 mb-0' : 'mb-5'
              } p-3.5 rounded-xl border border-[#F87171] dark:border-[#991B1B] bg-[#FEF2F2] dark:bg-[#2A0E12] text-xs text-[#991B1B] dark:text-[#FECACA]`}
            >
              {language === 'so'
                ? 'MidnimoWllApp waxaa ka socda dayactir nidaam. Hawlaha qaarkood si ku-meel-gaar ah ayay u xaddidnaan karaan.'
                : 'MidnimoWllApp is currently undergoing scheduled maintenance. Some features may be temporarily limited.'}
            </div>
          )}

          {firebaseUser && !isVerified && location.pathname !== '/profile' && (
            <div
              className={`${
                fullBleed ? 'm-3 mb-0' : 'mb-5'
              } p-3.5 rounded-xl border border-[#FCD34D] dark:border-[#92400E] bg-[#FFFBEB] dark:bg-[#2E1E08]/70 flex flex-wrap items-center justify-between gap-3 text-xs`}
            >
              <span className="text-[#92400E] dark:text-[#FDE68A]">
                {language === 'so'
                  ? 'Iimaylkaaga weli lama xaqiijin. Fariimaha, wicitaanada, iyo asxaabta waxay shaqeeyaan marka la xaqiijiyo iimaylka.'
                  : 'Your email is not verified yet. Messaging, calls, and social actions unlock once your email is verified.'}
              </span>
              <Link
                to="/profile"
                className="font-semibold text-[#1D4ED8] dark:text-[#14B8A6] hover:underline whitespace-nowrap"
              >
                {language === 'so' ? 'Xaqiiji hadda' : 'Verify now'}
              </Link>
            </div>
          )}

          {!fullBleed && (
            <div className="lg:hidden mb-5 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="text-xl font-bold font-display text-[#0B1528] dark:text-[#F1F5F9]">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">{subtitle}</p>
                )}
              </div>
              {actions && <div className="shrink-0">{actions}</div>}
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      {!hideMobileBottomNav && (
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-[#0B1528]/95 backdrop-blur-md border-t border-[#DCE4F0] dark:border-[#1D2F4F] grid grid-cols-5 items-center"
          aria-label="Mobile navigation"
        >
          {mobileTabs.map((tab) => {
            const active = location.pathname === tab.to;
            const Icon = tab.icon;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 ${
                  active
                    ? 'text-[#1D4ED8] dark:text-[#14B8A6]'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] font-medium truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      )}

      {/* Telegram-Style Slide-Out Left Mobile Drawer */}
      {drawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex"
          role="dialog"
          aria-modal="true"
          aria-label="MidnimoWllApp navigation drawer"
        >
          <div className="w-[290px] max-w-[85vw] h-full shadow-2xl">
            <WorkspaceSidebar onCloseDrawer={() => setDrawerOpen(false)} />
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
