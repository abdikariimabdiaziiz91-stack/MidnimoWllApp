import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StateView } from '../components/ui/StateView';
import { ThemeLanguageControls } from '../components/ui/ThemeLanguageControls';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { formatAuthErrorMessage } from '../lib/authErrors';

export function AccountSettingsPage() {
  const { t, language } = useLanguage();
  const { theme } = useTheme();
  const { firebaseUser, privateInfo, isVerified, sendResetEmail, logout } = useAuth();
  const navigate = useNavigate();

  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const handlePasswordReset = async () => {
    const email = privateInfo?.email || firebaseUser?.email;
    if (!email) return;
    try {
      await sendResetEmail(email);
      setMsg({
        type: 'success',
        text:
          language === 'so'
            ? 'Xiriirka beddelka erayga sirta ah waxaa loo diray iimaylkaaga.'
            : 'Password reset email sent to your inbox.',
      });
    } catch (err) {
      setMsg({
        type: 'error',
        text: formatAuthErrorMessage(err, language),
      });
    }
  };

  return (
    <AppShell title={t.pages.settings.title} subtitle={t.pages.settings.subtitle}>
      <div className="space-y-6 max-w-2xl animate-fade-up">
        <Card className="space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">
              {language === 'so' ? 'Luuqadda & Muuqaalka' : 'Language & Appearance'}
            </h2>
            <p className="text-xs text-[#475569] dark:text-[#94A3B8]">
              {language === 'so'
                ? 'Soomaaligu waa luuqadda aasaasiga ah ee MidnimoWllApp. Doorashadaadu waxay ku keydsamaysaa aaladdan.'
                : 'Somali is the default language of MidnimoWllApp. Your preference is saved on this device.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F]">
            <div className="text-sm">
              <span className="font-medium">
                {language === 'so' ? t.somali : t.english}
              </span>
              <span className="mx-2 text-[#94A3B8]" aria-hidden="true">·</span>
              <span className="text-[#475569] dark:text-[#94A3B8]">
                {theme === 'dark' ? t.themeDark : t.themeLight}
              </span>
            </div>
            <ThemeLanguageControls />
          </div>
        </Card>

        {firebaseUser ? (
          <Card className="space-y-4">
            <h2 className="text-base font-semibold">
              {language === 'so' ? 'Amniga Akoonka' : 'Account & Security'}
            </h2>
            <div className="text-xs text-[#64748B] dark:text-[#94A3B8] space-y-1">
              <p>
                {t.auth.email}: {privateInfo?.email || firebaseUser.email}
              </p>
              <p>
                {language === 'so' ? 'Xaqiijinta Iimaylka' : 'Email verification'}:{' '}
                {isVerified ? t.capabilities.ready : t.capabilities.needsConfig}
              </p>
            </div>
            {msg && (
              <StateView
                variant={msg.type}
                title={msg.type === 'success' ? t.states.successTitle : t.states.errorTitle}
                description={msg.text}
              />
            )}
            <div className="flex flex-wrap gap-3">
              <Button size="sm" variant="secondary" onClick={() => void handlePasswordReset()}>
                {language === 'so' ? 'Beddel Erayga Sirta ah' : 'Send Password Reset Email'}
              </Button>
              <Link
                to="/privacy"
                className="inline-flex items-center justify-center min-h-[40px] px-3.5 rounded-xl text-xs font-medium border border-[#DCE4F0] dark:border-[#1D2F4F] hover:border-[#14B8A6]"
              >
                {t.nav.privacy}
              </Link>
              <Button size="sm" variant="danger" onClick={() => setConfirmLogout(true)}>
                {language === 'so' ? 'Ka bax akoonka' : 'Sign Out'}
              </Button>
            </div>
          </Card>
        ) : (
          <StateView
            variant="empty"
            title={language === 'so' ? 'Soo gal akoonkaaga' : 'Sign in required'}
            description={t.auth.loginSubtitle}
            actionLabel={t.nav.signIn}
            onAction={() => navigate('/login')}
          />
        )}
      </div>

      <ConfirmDialog
        open={confirmLogout}
        title={language === 'so' ? 'Ka bax MidnimoWllApp?' : 'Sign out of MidnimoWllApp?'}
        description={
          language === 'so'
            ? 'Waxaad dib ugu soo laaban kartaa waqti kasta adigoo isticmaalaya iimaylkaaga iyo eraygaaga sirta ah.'
            : 'You can sign back in anytime with your account credentials.'
        }
        confirmLabel={language === 'so' ? 'Haa, ka bax' : 'Sign out'}
        cancelLabel={language === 'so' ? 'Jooji' : 'Cancel'}
        variant="danger"
        onConfirm={async () => {
          setConfirmLogout(false);
          await logout();
          navigate('/login');
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </AppShell>
  );
}
