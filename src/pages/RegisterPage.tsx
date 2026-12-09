import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import {
  diagnoseAuthNetworkFailure,
  extractAuthErrorCode,
  formatAuthErrorMessage,
} from '../lib/authErrors';
import {
  getUsernameValidationError,
  normalizeUsernameInput,
  USERNAME_REGEX,
} from '../lib/username';

const COUNTRY_CODES = [
  { code: 'SO', dial: '+252', nameSo: 'Soomaaliya', nameEn: 'Somalia' },
  { code: 'KE', dial: '+254', nameSo: 'Kenya', nameEn: 'Kenya' },
  { code: 'ET', dial: '+251', nameSo: 'Itoobiya', nameEn: 'Ethiopia' },
  { code: 'DJ', dial: '+253', nameSo: 'Jabuuti', nameEn: 'Djibouti' },
  { code: 'GB', dial: '+44', nameSo: 'Boqortooyada Midowday', nameEn: 'United Kingdom' },
  { code: 'US', dial: '+1', nameSo: 'Maraykanka', nameEn: 'United States' },
  { code: 'CA', dial: '+1', nameSo: 'Kanada', nameEn: 'Canada' },
  { code: 'SE', dial: '+46', nameSo: 'Iswiidhan', nameEn: 'Sweden' },
  { code: 'NO', dial: '+47', nameSo: 'Norway', nameEn: 'Norway' },
  { code: 'AE', dial: '+971', nameSo: 'Imaaraadka Carabta', nameEn: 'United Arab Emirates' },
  { code: 'TR', dial: '+90', nameSo: 'Turkiga', nameEn: 'Turkey' },
];

export function RegisterPage() {
  const { t, language } = useLanguage();
  const { registerWithEmail, signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+252');
  const [country, setCountry] = useState('Soomaaliya');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [registrationsOpen, setRegistrationsOpen] = useState(true);

  useEffect(() => {
    void getDoc(doc(db, 'platformSettings', 'global'))
      .then((snap) => {
        if (snap.exists() && snap.data()?.allowNewRegistrations === false) {
          setRegistrationsOpen(false);
        }
      })
      .catch(() => {});
  }, []);

  const handleAuthFailure = async (err: unknown) => {
    setFormError(formatAuthErrorMessage(err, language));
    if (extractAuthErrorCode(err) === 'auth/network-request-failed') {
      const diagnosis = await diagnoseAuthNetworkFailure(language);
      setFormError(diagnosis.summary);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setUsernameError(null);
    setSuccessInfo(null);

    if (fullName.trim().length < 2) {
      setFormError(
        language === 'so' ? 'Fadlan geli magacaaga oo buuxa.' : 'Please enter your full name.'
      );
      return;
    }
    const cleanUsername = normalizeUsernameInput(username);
    if (!USERNAME_REGEX.test(cleanUsername)) {
      const msg = getUsernameValidationError(language);
      setUsernameTouched(true);
      setUsernameError(msg);
      setFormError(msg);
      return;
    }
    if (!email.includes('@')) {
      setFormError(
        language === 'so'
          ? 'Fadlan geli cinwaan iimayl oo sax ah.'
          : 'Please enter a valid email address.'
      );
      return;
    }
    if (password.length < 8) {
      setFormError(
        language === 'so'
          ? 'Erayga sirta ahi waa inuu ka koobnaadaa ugu yaraan 8 xaraf.'
          : 'Password must be at least 8 characters.'
      );
      return;
    }
    if (password !== confirmPassword) {
      setFormError(
        language === 'so'
          ? 'Labada eray ee sirta ahi isma waafaqsana.'
          : 'Passwords do not match.'
      );
      return;
    }
    if (phone.trim().replace(/\D/g, '').length < 6) {
      setFormError(
        language === 'so'
          ? 'Fadlan geli lambar telefoon oo sax ah.'
          : 'Please enter a valid phone number.'
      );
      return;
    }
    if (!registrationsOpen) {
      setFormError(
        language === 'so'
          ? 'Diiwaangelinta cusub hadda way xiran tahay.'
          : 'New registrations are currently paused by the platform administrator.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const normalizedPhone = phone.trim().startsWith('+')
        ? phone.trim()
        : `${countryCode} ${phone.trim()}`.trim();
      const result = await registerWithEmail({
        fullName,
        username: cleanUsername,
        email,
        phoneNumber: normalizedPhone,
        country,
        preferredLanguage: language,
        password,
        avatarFile,
      });
      setSuccessInfo(
        result.verificationEmailSent
          ? language === 'so'
            ? 'Akoonka waa la abuuray, xiriirka xaqiijintana waxaa loo diray iimaylkaaga. Fadlan xaqiiji iimaylkaaga ka hor intaadan isticmaalin fariimaha iyo wicitaanada.'
            : 'Account created and a verification email has been sent. Please verify your email inbox before using messaging and calls.'
          : language === 'so'
          ? 'Akoonka waa la abuuray, balse dirista iimaylka xaqiijinta hadda way dib u dhacday. Fadlan bogga Astaan-qofeedka ka guji "Dib u dir iimaylka xaqiijinta".'
          : 'Account created, though the verification email could not be delivered right now. Please click "Resend verification email" on your Profile page.'
      );
      setTimeout(() => navigate('/profile'), 1600);
    } catch (err) {
      await handleAuthFailure(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setFormError(null);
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
    <AuthLayout title={t.auth.registerTitle} subtitle={t.auth.registerSubtitle}>
      {!registrationsOpen && (
        <div className="mb-4">
          <StateView
            variant="error"
            title={language === 'so' ? 'Diiwaangelintu way xiran tahay' : 'Registrations Paused'}
            description={
              language === 'so'
                ? 'Maamulka Sare ayaa si ku-meel-gaar ah u hakiyay akoonnada cusub.'
                : 'New user registrations are temporarily paused by the platform owner.'
            }
          />
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={t.auth.fullName}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Amina Hassan"
            required
          />
          <Input
            id="register-username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            label={t.auth.username}
            value={username}
            onChange={(e) => {
              const next = e.target.value;
              setUsername(next);
              if (usernameTouched) {
                const trimmed = normalizeUsernameInput(next);
                setUsernameError(
                  trimmed.length > 0 && !USERNAME_REGEX.test(trimmed)
                    ? getUsernameValidationError(language)
                    : null
                );
              }
            }}
            onBlur={() => {
              setUsernameTouched(true);
              const trimmed = normalizeUsernameInput(username);
              setUsernameError(
                trimmed.length > 0 && !USERNAME_REGEX.test(trimmed)
                  ? getUsernameValidationError(language)
                  : null
              );
            }}
            error={usernameError || undefined}
            placeholder="amina_h"
            required
          />
        </div>

        <Input
          label={t.auth.email}
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="amina@example.com"
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="register-country"
              className="block text-sm font-medium text-[#0B1528] dark:text-[#E2E8F0]"
            >
              {t.auth.country}
            </label>
            <select
              id="register-country"
              value={country}
              onChange={(e) => {
                const selected = COUNTRY_CODES.find(
                  (c) => (language === 'so' ? c.nameSo : c.nameEn) === e.target.value
                );
                setCountry(e.target.value);
                if (selected) setCountryCode(selected.dial);
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm bg-white dark:bg-[#060D1A] text-[#0B1528] dark:text-[#F1F5F9] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
            >
              {COUNTRY_CODES.map((c) => {
                const label = language === 'so' ? c.nameSo : c.nameEn;
                return (
                  <option key={c.code} value={label}>
                    {label} ({c.dial})
                  </option>
                );
              })}
            </select>
          </div>

          <Input
            label={t.auth.phone}
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={`${countryCode} 61 500 0000`}
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={t.auth.password}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
          <Input
            label={t.auth.confirmPassword}
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="register-avatar"
            className="block text-sm font-medium text-[#0B1528] dark:text-[#E2E8F0]"
          >
            {language === 'so'
              ? 'Sawirka astaanta (ikhtiyaari)'
              : 'Profile picture (optional)'}
          </label>
          <input
            id="register-avatar"
            type="file"
            accept="image/*"
            onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-[#475569] dark:text-[#94A3B8] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[#DCE4F0] dark:file:border-[#1D2F4F] file:text-xs file:font-medium file:bg-[#F4F7FB] dark:file:bg-[#101E36] file:text-[#0B1528] dark:file:text-[#F1F5F9]"
          />
        </div>

        {formError && (
          <StateView variant="error" title={t.states.errorTitle} description={formError} />
        )}

        {successInfo && (
          <StateView variant="success" title={t.states.successTitle} description={successInfo} />
        )}

        <Button type="submit" variant="primary" fullWidth loading={submitting}>
          {t.auth.submitRegister}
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
          {t.auth.haveAccount}{' '}
          <Link to="/login" className="text-[#1D4ED8] dark:text-[#14B8A6] font-medium hover:underline">
            {t.nav.signIn}
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
