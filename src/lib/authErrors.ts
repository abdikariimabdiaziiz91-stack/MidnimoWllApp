import { FirebaseError } from 'firebase/app';
import firebaseConfig from '../../firebase-applet-config.json';
import { Language } from '../types/app';
import { getUsernameValidationError } from './username';

export function extractAuthErrorCode(err: unknown): string {
  if (err instanceof FirebaseError && err.code) {
    return err.code;
  }
  const raw = err instanceof Error ? err.message : String(err);
  const match = raw.match(/\((auth\/[a-z0-9-]+|storage\/[a-z0-9-]+)\)/i);
  if (match) return match[1].toLowerCase();
  if (raw.includes('auth/')) {
    const token = raw.split(/\s+/).find((part) => part.includes('auth/'));
    if (token) return token.replace(/[^a-z0-9/-]/gi, '').toLowerCase();
  }
  return '';
}

export interface NetworkDiagnosis {
  online: boolean;
  identityToolkitReachable: boolean;
  authDomainReachable: boolean;
  summary: string;
}

export async function diagnoseAuthNetworkFailure(language: Language): Promise<NetworkDiagnosis> {
  const online = typeof navigator === 'undefined' ? true : navigator.onLine;
  if (!online) {
    return {
      online: false,
      identityToolkitReachable: false,
      authDomainReachable: false,
      summary:
        language === 'so'
          ? 'Qalabkaagu hadda kuma xirna internet-ka. Hubi Wi-Fi ama xogta mobilka ka dibna mar kale isku day.'
          : 'Your device appears to be offline. Check your Wi-Fi or mobile data connection and try again.',
    };
  }

  let identityToolkitReachable = false;
  let authDomainReachable = false;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v2/recaptchaConfig?key=${encodeURIComponent(firebaseConfig.apiKey)}&clientType=CLIENT_TYPE_WEB&version=RECAPTCHA_ENTERPRISE`,
      { method: 'GET', signal: controller.signal }
    );
    clearTimeout(timer);
    identityToolkitReachable = resp.ok;
  } catch {
    identityToolkitReachable = false;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    await fetch(`https://${firebaseConfig.authDomain}/__/auth/iframe`, {
      method: 'GET',
      mode: 'no-cors',
      signal: controller.signal,
    });
    clearTimeout(timer);
    authDomainReachable = true;
  } catch {
    authDomainReachable = false;
  }

  if (!identityToolkitReachable && !authDomainReachable) {
    return {
      online: true,
      identityToolkitReachable: false,
      authDomainReachable: false,
      summary:
        language === 'so'
          ? 'Shabakaddaadu ama biraawsarku wuxuu xannibayaa xiriirka adeegyada Google/Firebase (googleapis.com & firebaseapp.com). Dami VPN, proxy, ama ad-blocker-ka oo mar kale isku day.'
          : 'Your network or browser is blocking connections to Google/Firebase Auth endpoints (googleapis.com & firebaseapp.com). Disable VPN, proxy, or strict ad/tracker blockers and retry.',
    };
  }

  if (!identityToolkitReachable) {
    return {
      online: true,
      identityToolkitReachable: false,
      authDomainReachable,
      summary:
        language === 'so'
          ? 'Biraawsarku ma gaari karo identitytoolkit.googleapis.com (auth/network-request-failed). Hubi ad-blocker-ka ama xiriirka shabakadda.'
          : 'The browser cannot reach identitytoolkit.googleapis.com (auth/network-request-failed). Check privacy extensions or firewall rules.',
    };
  }

  if (!authDomainReachable) {
    return {
      online: true,
      identityToolkitReachable,
      authDomainReachable: false,
      summary:
        language === 'so'
          ? `Biraawsarku ma gaari karo ${firebaseConfig.authDomain}. Hubi xiriirkaaga ama isticmaal iimayl/eray sir ah markii laga shido Firebase Console.`
          : `The browser cannot reach ${firebaseConfig.authDomain} (used for Google Sign-In popup). Check network filtering or cookie/iframe restrictions.`,
    };
  }

  return {
    online: true,
    identityToolkitReachable: true,
    authDomainReachable: true,
    summary:
      language === 'so'
        ? 'Cillad ku-meel-gaar ah oo shabakadda Firebase ah ayaa dhacday (auth/network-request-failed). Fadlan mar kale isku day.'
        : 'A temporary network interruption occurred while contacting Firebase Authentication (auth/network-request-failed). Please try again.',
  };
}

export function formatAuthErrorMessage(err: unknown, language: Language): string {
  const code = extractAuthErrorCode(err);
  const raw = err instanceof Error ? err.message : String(err);

  if (raw === 'USERNAME_TAKEN' || raw.includes('already taken')) {
    return language === 'so'
      ? '@username-kan horay ayaa loo qaatay. Fadlan dooro mid kale.'
      : 'That @username is already taken. Please choose another.';
  }

  if (raw === 'USERNAME_INVALID' || raw.includes('at least 3 valid characters')) {
    return getUsernameValidationError(language);
  }

  switch (code) {
    case 'auth/network-request-failed':
      return language === 'so'
        ? 'Xiriirka shabakadda ee Firebase Authentication wuu fashilmay (auth/network-request-failed). Fadlan hubi internet-kaaga, dami VPN ama ad-blocker-ka xiraya googleapis.com / firebaseapp.com, ka dibna mar kale isku day.'
        : 'Network request to Firebase Authentication failed (auth/network-request-failed). Check your internet connection, disable any VPN or content blocker restricting googleapis.com or firebaseapp.com, and try again.';

    case 'auth/operation-not-allowed':
      return language === 'so'
        ? 'Habkan gelitaanka (Email/Password) weli lagama shidin Firebase Console. Milkiilaha mashruucu ha ka shido Firebase Console → Authentication → Sign-in method → Email/Password, ama hadda ku gal Google hoose.'
        : 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Enable it in Firebase Console or continue with Google below.';

    case 'auth/email-already-in-use':
      return language === 'so'
        ? 'Cinwaankan iimaylka horay ayaa loo diiwaangeliyay. Fadlan gal akoonkaaga ama soo celi erayga sirta ah.'
        : 'This email address is already registered. Please sign in or reset your password.';

    case 'auth/invalid-email':
      return language === 'so'
        ? 'Cinwaanka iimaylka aad gelisay ma saxna. Fadlan hubi qaabka iimaylka.'
        : 'The email address format is invalid. Please check and try again.';

    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements':
      return language === 'so'
        ? 'Erayga sirta ahi aad buu u daciif yahay. Isticmaal ugu yaraan 8 xaraf oo isugu jira xarfo waaweyn, kuwo yaryar, iyo lambarro.'
        : 'Password is too weak or does not meet security requirements. Use at least 8 characters mixing letters and numbers.';

    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return language === 'so'
        ? 'Iimaylka ama erayga sirta ah waa khalad. Fadlan hubi xogtaada oo mar kale isku day.'
        : 'Invalid email or password. Please verify your credentials and try again.';

    case 'auth/user-disabled':
      return language === 'so'
        ? 'Akoonkan waa la hakiyay. Fadlan la xiriir maamulka MidnimoWllApp.'
        : 'This account has been disabled. Please contact MidnimoWllApp support.';

    case 'auth/too-many-requests':
      return language === 'so'
        ? 'Isku dayo badan oo isku xiga ayaa la sameeyay. Fadlan sug daqiiqad ka hor intaadan mar kale isku dayin.'
        : 'Too many consecutive attempts. Please wait a moment before trying again.';

    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return language === 'so'
        ? `Boggan (${host}) laguma oggola liiska Firebase Authorized Domains. Ku dar boggan Firebase Console → Authentication → Settings → Authorized domains.`
        : `This domain (${host}) is not authorized for Firebase Authentication. Add it in Firebase Console → Authentication → Settings → Authorized domains.`;
    }

    case 'auth/popup-blocked':
      return language === 'so'
        ? 'Biraawsarkaagu wuxuu xannibay daaqadda Google Sign-In (popup). Fadlan u oggolow popups boggan ka dibna mar kale isku day.'
        : 'Your browser blocked the Google Sign-In popup. Please allow popups for this site and try again.';

    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return language === 'so'
        ? 'Daaqadda gelitaanka Google waa la xiray ka hor intaan la dhammaystirin.'
        : 'The Google sign-in window was closed before completing authentication.';

    case 'auth/account-exists-with-different-credential':
      return language === 'so'
        ? 'Iimaylkan wuxuu ku xiran yahay hab kale oo gelitaan. Fadlan ku gal habkii aad markii hore u diiwaangelisay.'
        : 'An account already exists with this email using a different sign-in method.';

    case 'auth/requires-recent-login':
      return language === 'so'
        ? 'Hawshan amniga ahi waxay u baahan tahay inaad mar kale soo gasho akoonkaaga.'
        : 'For security, please sign out and sign back in before completing this action.';

    case 'auth/invalid-api-key':
    case 'auth/app-not-authorized':
      return language === 'so'
        ? 'Habaynta furaha Firebase (API key / project config) waa khalad. Hubi firebase-applet-config.json.'
        : 'Firebase project or API key configuration error. Check firebase-applet-config.json and project restrictions.';

    case 'auth/quota-exceeded':
      return language === 'so'
        ? 'Xadka maalinlaha ah ee codsiyada Firebase Auth waa la gaaray. Fadlan dib u isku day.'
        : 'Daily Firebase Authentication quota has been exceeded. Please try again later.';

    default:
      if (code.startsWith('storage/')) {
        return language === 'so'
          ? 'Sawirka astaanta lama soo gelin karin Firebase Storage. Isku day sawir ka yar 5MB ama iska dhaaf sawirka hadda.'
          : 'Could not upload the profile image to Firebase Storage. Try a smaller image or register without an avatar first.';
      }
      if (raw.startsWith('{') && raw.includes('"error"')) {
        try {
          const parsed = JSON.parse(raw) as { error?: string };
          if (parsed.error) {
            return formatAuthErrorMessage(new Error(parsed.error), language);
          }
        } catch {
          // fall through
        }
      }
      return (
        raw ||
        (language === 'so'
          ? 'Cillad aan la filayn ayaa dhacday intii lagu jiray xaqiijinta.'
          : 'An unexpected authentication error occurred.')
      );
  }
}
