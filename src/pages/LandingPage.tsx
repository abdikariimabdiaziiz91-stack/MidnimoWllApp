import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  ShieldCheck,
  Users,
  Video,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useCapabilities } from '../context/CapabilitiesContext';
import { PublicHeader } from '../components/layout/PublicHeader';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { ThemeLanguageControls } from '../components/ui/ThemeLanguageControls';
import { BrandLogo } from '../components/ui/BrandLogo';

const HERO_IMAGE = '/src/assets/images/hero_midnimo_network_1796801929954.jpg';
const COMMUNITY_IMAGE = '/src/assets/images/midnimo_community_hub_1796801933097.jpg';

export function LandingPage() {
  const { t } = useLanguage();
  const { capabilities, loading, error, refresh } = useCapabilities();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [communityImgFailed, setCommunityImgFailed] = useState(false);

  const capabilityRows = [
    {
      label: t.capabilities.serverLabel,
      ok: capabilities?.serverOnline ?? false,
    },
    {
      label: t.capabilities.firebaseLabel,
      ok: capabilities?.firebaseConfigured ?? false,
    },
    {
      label: t.capabilities.storageLabel,
      ok: capabilities?.firebaseStorageConfigured ?? false,
    },
    {
      label: t.capabilities.livekitLabel,
      ok: capabilities?.livekitConfigured ?? false,
    },
    {
      label: t.capabilities.geminiLabel,
      ok: capabilities?.geminiConfigured ?? false,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F7FB] dark:bg-[#060D1A] text-[#0B1528] dark:text-[#F1F5F9]">
      <PublicHeader />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 lg:pt-14 lg:pb-20 animate-fade-up">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <p className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0D9488] dark:text-[#14B8A6]">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.landing.heroEyebrow}</span>
                </p>
                <h1 className="font-display font-bold tracking-tight text-balance text-[#0B1528] dark:text-[#F1F5F9] text-[clamp(2.15rem,4vw,3.4rem)] leading-[1.08]">
                  {t.landing.heroTitle}
                </h1>
                <p className="text-base sm:text-lg text-[#475569] dark:text-[#94A3B8] leading-relaxed max-w-xl">
                  {t.landing.heroSubtitle}
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to="/register"
                    className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold bg-[#1D4ED8] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white shadow-sm whitespace-nowrap shrink-0 transition-all"
                  >
                    <span>{t.landing.heroPrimaryCta}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold bg-white hover:bg-[#F8FAFC] dark:bg-[#0B1528] dark:hover:bg-[#101E36] text-[#0B1528] dark:text-[#F1F5F9] border border-[#DCE4F0] dark:border-[#1D2F4F] shadow-xs whitespace-nowrap shrink-0 transition-all"
                  >
                    {t.landing.heroSecondaryCta}
                  </Link>
                </div>

                <div className="pt-4 border-t border-[#DCE4F0] dark:border-[#1D2F4F] flex flex-wrap items-center justify-between gap-4">
                  <ThemeLanguageControls />
                  <Link
                    to="/login"
                    className="text-sm font-semibold text-[#1D4ED8] dark:text-[#14B8A6] hover:underline underline-offset-4 whitespace-nowrap"
                  >
                    {t.nav.signIn}
                  </Link>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full rounded-2xl overflow-hidden border border-[#DCE4F0] dark:border-[#1D2F4F] bg-[#0B1528] shadow-md min-h-[280px] lg:h-full">
                {!heroImgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt={t.landing.heroImageAlt}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover aspect-[16/9] lg:aspect-auto"
                  />
                ) : (
                  <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-[#0B1528] via-[#102A56] to-[#0D4F4B] flex flex-col items-center justify-center p-8 text-center gap-3">
                    <Video className="w-10 h-10 text-[#14B8A6]" aria-hidden="true" />
                    <p className="text-sm font-medium text-[#E2E8F0]">MidnimoWllApp</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Core Communication Pillars (Asymmetric Bento) */}
        <section
          id="features"
          className="border-t border-[#DCE4F0] dark:border-[#1D2F4F] bg-white/70 dark:bg-[#0B1528]/60 py-16 lg:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                {t.landing.pillarsHeading}
              </h2>
              <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {t.landing.pillarsSubheading}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {t.landing.pillars.map((pillar, idx) => {
                const spanClass = idx === 0 || idx === 3 ? 'md:col-span-2' : 'md:col-span-1';
                const Icon =
                  idx === 0
                    ? MessageSquare
                    : idx === 1
                    ? PhoneCall
                    : idx === 2
                    ? Users
                    : Lock;
                return (
                  <Card
                    key={pillar.index}
                    className={`${spanClass} flex flex-col justify-between gap-6 hover:border-[#14B8A6]/60 transition-colors`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-mono text-xs text-[#0D9488] dark:text-[#14B8A6] tabular-nums">
                          {pillar.index}
                        </span>
                        <div className="w-9 h-9 rounded-xl bg-[#1D4ED8]/10 dark:bg-[#1E3A8A]/40 flex items-center justify-center">
                          <Icon
                            className="w-4.5 h-4.5 text-[#1D4ED8] dark:text-[#60A5FA]"
                            aria-hidden="true"
                          />
                        </div>
                      </div>
                      <h3 className="text-lg font-semibold text-[#0B1528] dark:text-[#F1F5F9]">
                        {pillar.title}
                      </h3>
                      <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                        {pillar.description}
                      </p>
                    </div>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] pt-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F]">
                      {pillar.meta}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Cross-Device Community Showcase */}
        <section id="communication" className="py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-6">
                <div className="w-full h-full min-h-[260px] rounded-2xl overflow-hidden border border-[#DCE4F0] dark:border-[#1D2F4F] bg-[#0B1528] shadow-md">
                  {!communityImgFailed ? (
                    <img
                      src={COMMUNITY_IMAGE}
                      alt={t.landing.communityImageAlt}
                      referrerPolicy="no-referrer"
                      onError={() => setCommunityImgFailed(true)}
                      className="w-full h-full object-cover aspect-[4/3] lg:aspect-auto"
                    />
                  ) : (
                    <div className="w-full h-full min-h-[260px] bg-gradient-to-br from-[#0B1528] to-[#1E3A8A] flex items-center justify-center p-8">
                      <Users className="w-10 h-10 text-[#14B8A6]" aria-hidden="true" />
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                  {t.landing.showcaseHeading}
                </h2>
                <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                  {t.landing.showcaseBody}
                </p>
                <ul className="space-y-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F] pt-5">
                  {t.landing.showcasePoints.map((point, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-3 text-sm text-[#334155] dark:text-[#CBD5E1]"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-[#0D9488] dark:text-[#14B8A6] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Security & Integrity */}
        <section
          id="security"
          className="border-t border-[#DCE4F0] dark:border-[#1D2F4F] bg-white/60 dark:bg-[#0B1528]/50 py-16 lg:py-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#0D9488] dark:text-[#14B8A6]">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>MidnimoWllApp</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                {t.landing.securityHeading}
              </h2>
              <p className="text-sm sm:text-base text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                {t.landing.securityBody}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {t.landing.securityItems.map((item, idx) => (
                <Card key={idx} className="space-y-2">
                  <h3 className="text-base font-semibold text-[#0B1528] dark:text-[#F1F5F9]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#475569] dark:text-[#94A3B8] leading-relaxed">
                    {item.detail}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Real System Capabilities Status */}
        <section id="readiness" className="border-t border-[#DCE4F0] dark:border-[#1D2F4F] py-16 lg:py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1.5 max-w-xl">
                <h2 className="text-2xl font-bold tracking-tight">
                  {t.landing.readinessHeading}
                </h2>
                <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                  {t.landing.readinessSubheading}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => void refresh()} loading={loading}>
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.capabilities.retry}</span>
              </Button>
            </div>

            <Card padding="none" className="overflow-hidden">
              {error ? (
                <div className="p-6 text-sm text-[#DC2626] dark:text-[#F87171]">
                  {t.capabilities.error}
                </div>
              ) : (
                <div className="divide-y divide-[#DCE4F0] dark:divide-[#1D2F4F]">
                  {capabilityRows.map((row) => (
                    <div
                      key={row.label}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <span className="font-medium text-[#0B1528] dark:text-[#F1F5F9]">
                        {row.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums whitespace-nowrap ${
                          loading
                            ? 'text-[#64748B] dark:text-[#94A3B8]'
                            : row.ok
                            ? 'text-[#16A34A] dark:text-[#4ADE80]'
                            : 'text-[#D97706] dark:text-[#FBBF24]'
                        }`}
                      >
                        {loading ? (
                          <span>{t.capabilities.checking}</span>
                        ) : row.ok ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>{t.capabilities.ready}</span>
                          </>
                        ) : (
                          <>
                            <Clock className="w-4 h-4" aria-hidden="true" />
                            <span>{t.capabilities.needsConfig}</span>
                          </>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#DCE4F0] dark:border-[#1D2F4F] bg-white dark:bg-[#0B1528] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <BrandLogo />
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {t.landing.footerTagline}
            </p>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {t.landing.footerCopyright}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
            <Link to="/login" className="hover:text-[#0B1528] dark:hover:text-[#F1F5F9]">
              {t.nav.signIn}
            </Link>
            <Link to="/register" className="hover:text-[#0B1528] dark:hover:text-[#F1F5F9]">
              {t.nav.createAccount}
            </Link>
            <Link to="/dashboard" className="hover:text-[#0B1528] dark:hover:text-[#F1F5F9]">
              {t.nav.dashboard}
            </Link>
            <ThemeLanguageControls compact />
          </div>
        </div>
      </footer>
    </div>
  );
}
