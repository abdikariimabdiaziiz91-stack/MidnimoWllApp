import React, { useState } from 'react';
import { Link } from 'react-router-dom';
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

export function ForgotPasswordPage() {
  const { t, language } = useLanguage();
  const { sendResetEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSent(false);

    if (!email.includes('@')) {
      setError(
        language === 'so'
          ? 'Fadlan geli cinwaan iimayl oo sax ah.'
          : 'Please enter a valid email address.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await sendResetEmail(email);
      setSent(true);
    } catch (err) {
      setError(formatAuthErrorMessage(err, language));
      if (extractAuthErrorCode(err) === 'auth/network-request-failed') {
        const diagnosis = await diagnoseAuthNetworkFailure(language);
        setError(diagnosis.summary);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title={t.auth.forgotTitle} subtitle={t.auth.forgotSubtitle}>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label={t.auth.email}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="user@example.com"
          required
        />

        {error && <StateView variant="error" title={t.states.errorTitle} description={error} />}

        {sent && (
          <StateView
            variant="success"
            title={t.states.successTitle}
            description={
              language === 'so'
                ? 'Haddii akoonkaagu jiro, xiriirka dib-u-dejinta waxaa loo diray iimaylkaaga.'
                : 'If an account matches this email, a password reset link has been sent.'
            }
          />
        )}

        <Button type="submit" variant="primary" fullWidth loading={submitting}>
          {t.auth.submitReset}
        </Button>

        <p className="text-xs text-center text-[#475569] dark:text-[#94A3B8] pt-2">
          <Link to="/login" className="text-[#1D4ED8] dark:text-[#14B8A6] font-medium hover:underline">
            {t.auth.backToLogin}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
