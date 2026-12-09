import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { BrandLogo } from '../ui/BrandLogo';
import { Card } from '../ui/Card';
import { ThemeLanguageControls } from '../ui/ThemeLanguageControls';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB] dark:bg-[#060D1A] text-[#0B1528] dark:text-[#F1F5F9]">
      <header className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <Link to="/" className="inline-flex items-center gap-3 whitespace-nowrap shrink-0">
          <BrandLogo />
        </Link>
        <ThemeLanguageControls compact />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6 sm:py-10">
        <div className="w-full max-w-lg space-y-4 animate-fade-up">
          <Link
            to="/"
            className="inline-flex items-center gap-2 min-h-[36px] text-xs font-medium text-[#475569] dark:text-[#94A3B8] hover:text-[#0B1528] dark:hover:text-[#F1F5F9] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.nav.backToLanding}</span>
          </Link>

          <Card padding="lg" className="space-y-6">
            <div className="space-y-1.5 border-b border-[#DCE4F0] dark:border-[#1D2F4F] pb-4">
              <h1 className="text-2xl font-bold font-display tracking-tight text-balance">
                {title}
              </h1>
              <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {subtitle}
              </p>
            </div>
            {children}
          </Card>
        </div>
      </main>
    </div>
  );
}
