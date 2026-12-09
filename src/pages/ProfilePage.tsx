import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, MailWarning, Phone, RefreshCw } from 'lucide-react';
import { ConfirmationResult, linkWithPhoneNumber, RecaptchaVerifier } from 'firebase/auth';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { StateView } from '../components/ui/StateView';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { auth } from '../lib/firebase';
import { formatAuthErrorMessage } from '../lib/authErrors';
import {
  getUsernameValidationError,
  normalizeUsernameInput,
  USERNAME_REGEX,
} from '../lib/username';
import { isSafeHttpUrl } from '../lib/urlSafety';

export function ProfilePage() {
  const { t, language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const {
    authReady,
    firebaseUser,
    profile,
    privateInfo,
    isVerified,
    resendVerificationEmail,
    refreshVerificationStatus,
    updateUserProfile,
    updatePrivatePhone,
    confirmPhoneVerification,
  } = useAuth();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [country, setCountry] = useState('');
  const [phone, setPhone] = useState('');
  const [prefLang, setPrefLang] = useState<'so' | 'en'>(language);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [otpConfirmation, setOtpConfirmation] = useState<ConfirmationResult | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setUsername(profile.username);
      setBio(profile.bio || '');
      setCountry(profile.country || '');
      setPrefLang(profile.preferredLanguage || 'so');
    }
    if (privateInfo) {
      setPhone(privateInfo.phoneNumber || '');
    }
  }, [profile, privateInfo]);

  useEffect(() => {
    return () => {
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const cleanUsername = normalizeUsernameInput(username);
    if (!USERNAME_REGEX.test(cleanUsername)) {
      setStatusMsg({
        type: 'error',
        text: getUsernameValidationError(language),
      });
      return;
    }
    setSaving(true);
    try {
      await updateUserProfile({
        fullName,
        username: cleanUsername,
        bio,
        country,
        preferredLanguage: prefLang,
        avatarFile,
        coverFile,
      });
      if (phone !== (privateInfo?.phoneNumber || '')) {
        await updatePrivatePhone(phone);
      }
      setLanguage(prefLang);
      setAvatarFile(null);
      setCoverFile(null);
      setStatusMsg({
        type: 'success',
        text: language === 'so' ? 'Astaan-qofeedka waa la cusbooneysiiyay.' : 'Profile updated successfully.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: formatAuthErrorMessage(err, language),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshVerify = async () => {
    setVerifying(true);
    try {
      const ok = await refreshVerificationStatus();
      setStatusMsg(
        ok
          ? {
              type: 'success',
              text: language === 'so' ? 'Iimaylkaaga waa la xaqiijiyay.' : 'Your email is now verified.',
            }
          : {
              type: 'error',
              text:
                language === 'so'
                  ? 'Iimaylkaaga weli lama xaqiijin. Fadlan guji xiriirka ku jira sanduuqa iimaylkaaga.'
                  : 'Email is not verified yet. Please click the verification link in your inbox first.',
            }
      );
    } finally {
      setVerifying(false);
    }
  };

  const handleSendPhoneOtp = async () => {
    if (!auth.currentUser) return;
    const formatted = phone.trim();
    if (!/^\+[1-9]\d{6,14}$/.test(formatted)) {
      setStatusMsg({
        type: 'error',
        text:
          language === 'so'
            ? 'Geli lambar telefoon oo leh furaha caalamiga ah (tusaale +25261xxxxxxx).'
            : 'Enter a phone number in E.164 international format (e.g. +25261xxxxxxx).',
      });
      return;
    }
    setOtpBusy(true);
    setStatusMsg(null);
    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(auth, 'phone-otp-recaptcha', {
          size: 'invisible',
        });
      }
      const confirmation = await linkWithPhoneNumber(auth.currentUser, formatted, recaptchaRef.current);
      setOtpConfirmation(confirmation);
      setStatusMsg({
        type: 'success',
        text:
          language === 'so'
            ? 'Koodhka OTP waxaa loo diray lambarkaaga.'
            : 'Verification SMS code sent to your phone.',
      });
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      setStatusMsg({
        type: 'error',
        text:
          code === 'auth/operation-not-allowed'
            ? language === 'so'
              ? 'Firebase Phone Auth weli lagama shidin Console-ka. Fadlan ka shid Firebase Authentication -> Sign-in method -> Phone.'
              : 'Phone OTP Authentication is not enabled in Firebase Console yet. Enable Phone sign-in provider in Firebase Authentication.'
            : formatAuthErrorMessage(err, language),
      });
      recaptchaRef.current?.clear();
      recaptchaRef.current = null;
    } finally {
      setOtpBusy(false);
    }
  };

  const handleConfirmPhoneOtp = async () => {
    if (!otpConfirmation || !otpCode.trim()) return;
    setOtpBusy(true);
    setStatusMsg(null);
    try {
      await otpConfirmation.confirm(otpCode.trim());
      await confirmPhoneVerification(phone.trim());
      setOtpConfirmation(null);
      setOtpCode('');
      setStatusMsg({
        type: 'success',
        text:
          language === 'so'
            ? 'Lambarkaaga telefoonka si guul ah ayaa loo xaqiijiyay.'
            : 'Your phone number is now verified.',
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Invalid or expired OTP code.',
      });
    } finally {
      setOtpBusy(false);
    }
  };

  return (
    <AppShell title={t.pages.profile.title} subtitle={t.pages.profile.subtitle}>
      {!authReady ? (
        <StateView variant="loading" title={t.states.loading} />
      ) : !firebaseUser ? (
        <StateView
          variant="empty"
          title={language === 'so' ? 'Soo gal si aad u maamusho astaantaada' : 'Sign in to view and edit your profile'}
          description={t.auth.loginSubtitle}
          actionLabel={t.nav.signIn}
          onAction={() => navigate('/login')}
        />
      ) : !profile ? (
        <StateView
          variant="loading"
          title={t.states.loading}
          description={
            language === 'so'
              ? 'Waxaa la soo dejinayaa xogta astaantaada...'
              : 'Loading your profile record from Firestore...'
          }
        />
      ) : (
        <div className="space-y-6 max-w-3xl animate-fade-up">
          <div id="phone-otp-recaptcha" />
          {/* Verification Banner (Never fakes email or phone verification) */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                {isVerified ? (
                  <CheckCircle2 className="w-5 h-5 text-[#16A34A] dark:text-[#4ADE80] shrink-0 mt-0.5" />
                ) : (
                  <MailWarning className="w-5 h-5 text-[#D97706] dark:text-[#FBBF24] shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="text-sm font-semibold">
                    {isVerified
                      ? language === 'so'
                        ? 'Iimaylka waa la xaqiijiyay'
                        : 'Email Verified'
                      : language === 'so'
                      ? 'Xaqiijinta Iimaylka ayaa la sugayaa'
                      : 'Email Verification Required'}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {privateInfo?.email || firebaseUser.email}
                    <span className="mx-2">·</span>
                    {privateInfo?.phoneVerified
                      ? language === 'so'
                        ? 'Telefoon la xaqiijiyay'
                        : 'Phone verified'
                      : language === 'so'
                      ? 'Telefoon aan la xaqiijin'
                      : 'Phone unverified'}
                  </p>
                </div>
              </div>

              {!isVerified && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      await resendVerificationEmail();
                      setStatusMsg({
                        type: 'success',
                        text:
                          language === 'so'
                            ? 'Xiriir cusub oo xaqiijin ah ayaa la diray.'
                            : 'Verification email sent.',
                      });
                    }}
                  >
                    {language === 'so' ? 'Dir mar kale' : 'Resend email'}
                  </Button>
                  <Button size="sm" variant="teal" loading={verifying} onClick={handleRefreshVerify}>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{language === 'so' ? 'Hubi xaqiijinta' : 'Refresh status'}</span>
                  </Button>
                </div>
              )}
            </div>

            {!privateInfo?.phoneVerified && (
              <div className="pt-3 border-t border-[#DCE4F0] dark:border-[#1D2F4F] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {language === 'so'
                    ? 'Xaqiijinta OTP ee telefoonka (waxay shaqeysaa marka Phone Auth laga shido Firebase).'
                    : 'Optional SMS Phone OTP verification (works when Phone Auth is enabled in Firebase Console).'}
                </div>
                {!otpConfirmation ? (
                  <Button size="sm" variant="secondary" loading={otpBusy} onClick={() => void handleSendPhoneOtp()}>
                    <Phone className="w-3.5 h-3.5" />
                    <span>{language === 'so' ? 'Dir OTP Telefoonka' : 'Send Phone OTP'}</span>
                  </Button>
                ) : (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      className="w-28 px-3 py-1.5 rounded-xl text-xs bg-white dark:bg-[#060D1A] border border-[#DCE4F0] dark:border-[#1D2F4F]"
                    />
                    <Button size="sm" variant="teal" loading={otpBusy} onClick={() => void handleConfirmPhoneOtp()}>
                      <span>{language === 'so' ? 'Xaqiiji OTP' : 'Verify OTP'}</span>
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Cover & Avatar Header */}
          <Card padding="none" className="overflow-hidden">
            <div className="h-36 sm:h-44 w-full bg-gradient-to-r from-[#0B1528] via-[#1E3A8A] to-[#0D9488] relative">
              {isSafeHttpUrl(profile.coverUrl) && (
                <img
                  src={profile.coverUrl}
                  alt="Cover"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="px-6 pb-6 -mt-10 relative flex flex-wrap items-end justify-between gap-4">
              <div className="flex items-end gap-4">
                <div className="w-20 h-20 rounded-2xl border-4 border-white dark:border-[#0B1528] bg-[#101E36] overflow-hidden flex items-center justify-center text-xl font-bold text-white shrink-0">
                  {isSafeHttpUrl(profile.avatarUrl) ? (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    profile.fullName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="pb-1">
                  <h2 className="text-lg font-bold">{profile.fullName}</h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    @{profile.username}
                    <span className="mx-1.5">·</span>
                    {profile.country}
                    <span className="mx-1.5">·</span>
                    {profile.online
                      ? language === 'so'
                        ? 'Online'
                        : 'Online'
                      : language === 'so'
                      ? 'Offline'
                      : 'Offline'}
                  </p>
                </div>
              </div>
              <Link
                to="/privacy"
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#14B8A6] hover:underline"
              >
                {t.nav.privacy}
              </Link>
            </div>
          </Card>

          {/* Edit Profile Form */}
          <Card>
            <form onSubmit={handleSave} className="space-y-4">
              <h3 className="text-base font-semibold">
                {language === 'so' ? 'Tafatir Macluumaadkaaga' : 'Edit Profile'}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={t.auth.fullName}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
                <Input
                  id="profile-username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  label={t.auth.username}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-[#0B1528] dark:text-[#E2E8F0]">
                  {language === 'so' ? 'Taariikh kooban (Bio)' : 'Biography'}
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-white dark:bg-[#060D1A] text-[#0B1528] dark:text-[#F1F5F9] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label={t.auth.country}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  required
                />
                <Input
                  label={t.auth.phone}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
                <div className="space-y-1.5">
                  <label className="block text-sm font-medium text-[#0B1528] dark:text-[#E2E8F0]">
                    {t.languageLabel}
                  </label>
                  <select
                    value={prefLang}
                    onChange={(e) => setPrefLang(e.target.value as 'so' | 'en')}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm bg-white dark:bg-[#060D1A] text-[#0B1528] dark:text-[#F1F5F9] border border-[#DCE4F0] dark:border-[#1D2F4F] focus:outline-none focus:ring-2 focus:ring-[#14B8A6]"
                  >
                    <option value="so">{t.somali}</option>
                    <option value="en">{t.english}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                    {language === 'so' ? 'Beddel sawirka astaanta' : 'Update profile photo'}
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-[#475569] dark:text-[#94A3B8] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[#DCE4F0] dark:file:border-[#1D2F4F] file:text-xs file:font-medium file:bg-[#F4F7FB] dark:file:bg-[#101E36]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                    {language === 'so' ? 'Beddel sawirka daboolka' : 'Update cover image'}
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-[#475569] dark:text-[#94A3B8] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-[#DCE4F0] dark:file:border-[#1D2F4F] file:text-xs file:font-medium file:bg-[#F4F7FB] dark:file:bg-[#101E36]"
                  />
                </div>
              </div>

              {statusMsg && (
                <StateView
                  variant={statusMsg.type}
                  title={statusMsg.type === 'success' ? t.states.successTitle : t.states.errorTitle}
                  description={statusMsg.text}
                />
              )}

              <Button type="submit" variant="primary" loading={saving}>
                {language === 'so' ? 'Keydi Isbeddelada' : 'Save Changes'}
              </Button>
            </form>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
