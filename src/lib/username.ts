import { Language } from '../types/app';

export const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

export function normalizeUsernameInput(raw: string): string {
  return raw.trim().replace(/^@+/, '');
}

export function isValidUsername(raw: string): boolean {
  return USERNAME_REGEX.test(normalizeUsernameInput(raw));
}

export function getUsernameValidationError(language: Language): string {
  return language === 'so'
    ? 'Magaca isticmaaluhu waa inuu ahaadaa 3–24 xaraf (a-z, 0-9, _).'
    : 'Username must be 3–24 characters (a-z, 0-9, _).';
}
