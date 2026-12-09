export type Language = 'so' | 'en';
export type ThemeMode = 'dark' | 'light';

export interface SystemCapabilities {
  app: string;
  serverOnline: boolean;
  firebaseConfigured: boolean;
  firebaseStorageConfigured: boolean;
  geminiConfigured: boolean;
  livekitConfigured: boolean;
  timestamp: string;
}

export type AppRoutePath =
  | '/'
  | '/register'
  | '/login'
  | '/forgot-password'
  | '/dashboard'
  | '/profile'
  | '/friends'
  | '/friend-requests'
  | '/messages'
  | '/calls'
  | '/groups'
  | '/channels'
  | '/meetings'
  | '/notifications'
  | '/privacy'
  | '/settings'
  | '/admin';

export type AudiencePrivacy = 'everyone' | 'friends' | 'nobody';

export interface PrivacySettings {
  onlineStatusVisibility: AudiencePrivacy;
  lastSeenVisibility: AudiencePrivacy;
  messagePermission: 'everyone' | 'friends';
  friendRequestPermission: 'everyone' | 'nobody';
  groupInvitePermission: 'everyone' | 'friends';
  notifyMessages: boolean;
  notifyFriendRequests: boolean;
  notifyCalls: boolean;
  notifyGroupsAndChannels: boolean;
  notifyMeetings: boolean;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  username: string;
  email: string;
  phoneNumber: string;
  country: string;
  preferredLanguage: Language;
  bio: string;
  avatarUrl?: string;
  coverUrl?: string;
  online: boolean;
  lastSeen?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  role: 'user' | 'super_admin';
  privacy: PrivacySettings;
}
