import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  diagnoseAuthNetworkFailure,
  extractAuthErrorCode,
  formatAuthErrorMessage,
} from '../lib/authErrors';

export function LoginPage() {
  const { t, language } = useLanguage();
  const { signInWithEmail, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleAuthFailure = async (err: unknown) => {
    setError(formatAuthErrorMessage(err, language));
    if (extractAuthErrorCode(err) === 'auth/network-request-failed') {
      const diagnosis = await diagnoseAuthNetworkFailure(language);
      setError(diagnosis.summary);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.includes('@') || password.length < 6) {
      setError(
        language === 'so'
          ? 'Fadlan geli iimayl iyo eray sir ah oo sax ah.'
          : 'Please enter a valid email and password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
      navigate('/dashboard');
    } catch (err) {
      await handleAuthFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
      navigate('/dashboard');
    } catch (err) {
      await handleAuthFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title={t.auth.loginTitle} subtitle={t.auth.loginSubtitle}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label={t.auth.email}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="user@example.com"
          required
        />

        <Input
          label={t.auth.password}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
          required
        />

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-medium text-[#1D4ED8] dark:text-[#14B8A6] hover:underline"
          >
            {t.auth.forgotLink}
          </Link>
        </div>

        {error && <StateView variant="error" title={t.states.errorTitle} description={error} />}

        <Button type="submit" variant="primary" fullWidth loading={submitting}>
          {t.auth.submitLogin}
        </Button>

        <div className="relative py-2 flex items-center">
          <div className="flex-grow border-t border-[#DCE4F0] dark:border-[#1D2F4F]" />
          <span className="mx-3 text-xs text-[#64748B] dark:text-[#94A3B8]">
            {language === 'so' ? 'ama' : 'or'}
          </span>
          <div className="flex-grow border-t border-[#DCE4F0] dark:border-[#1D2F4F]" />
        </div>

        <Button type="button" variant="secondary" fullWidth onClick={handleGoogle} disabled={submitting}>
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          <span>{language === 'so' ? 'Ku gal Google' : 'Continue with Google'}</span>
        </Button>

        <p className="text-xs text-center text-[#475569] dark:text-[#94A3B8] pt-2">
          {t.auth.noAccount}{' '}
          <Link to="/register" className="text-[#1D4ED8] dark:text-[#14B8A6] font-medium hover:underline">
            {t.nav.createAccount}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
