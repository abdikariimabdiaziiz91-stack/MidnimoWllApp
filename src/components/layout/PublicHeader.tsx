import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../ui/BrandLogo';

export function PublicHeader() {
  const { t } = useLanguage();
  const { firebaseUser } = useAuth();

  return (
    <header className="sticky top-0 z-30 border-b border-[#DCE4F0] dark:border-[#1D2F4F] bg-[#F4F7FB]/95 dark:bg-[#060D1A]/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <Link
          to="/"
          className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14B8A6] rounded-lg"
        >
          <BrandLogo />
        </Link>

        <nav
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569] dark:text-[#94A3B8]"
          aria-label="Primary"
        >
          <a
            href="#features"
            className="hover:text-[#0B1528] dark:hover:text-[#F1F5F9] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.features}
          </a>
          <a
            href="#communication"
            className="hover:text-[#0B1528] dark:hover:text-[#F1F5F9] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.communication}
          </a>
          <a
            href="#security"
            className="hover:text-[#0B1528] dark:hover:text-[#F1F5F9] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.security}
          </a>
          <a
            href="#readiness"
            className="hover:text-[#0B1528] dark:hover:text-[#F1F5F9] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.readiness}
          </a>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {firebaseUser ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white whitespace-nowrap shrink-0 transition-colors"
            >
              {t.nav.openWorkspace}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex items-center justify-center min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium border border-[#DCE4F0] dark:border-[#1D2F4F] bg-white dark:bg-[#0B1528] text-[#0B1528] dark:text-[#F1F5F9] hover:border-[#14B8A6] whitespace-nowrap shrink-0 transition-colors"
              >
                {t.nav.signIn}
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white whitespace-nowrap shrink-0 transition-colors"
              >
                {t.nav.createAccount}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
