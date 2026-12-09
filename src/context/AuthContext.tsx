import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { FirebaseError } from 'firebase/app';
import {
  User,
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  storage,
  SUPER_ADMIN_EMAIL,
} from '../lib/firebase';
import { validateUploadFile } from '../lib/urlSafety';
import { normalizeUsernameInput, USERNAME_REGEX } from '../lib/username';
import { Language, PrivacySettings } from '../types/app';

export interface UserPublicDoc {
  uid: string;
  fullName: string;
  fullNameLower: string;
  username: string;
  usernameLower: string;
  bio: string;
  country: string;
  preferredLanguage: Language;
  avatarUrl?: string;
  coverUrl?: string;
  online: boolean;
  lastSeen?: unknown;
  accountStatus: 'active' | 'suspended';
  privacy: PrivacySettings;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateDoc {
  uid: string;
  email: string;
  phoneNumber: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const DEFAULT_PRIVACY: PrivacySettings = {
  onlineStatusVisibility: 'everyone',
  lastSeenVisibility: 'friends',
  messagePermission: 'friends',
  friendRequestPermission: 'everyone',
  groupInvitePermission: 'friends',
  notifyMessages: true,
  notifyFriendRequests: true,
  notifyCalls: true,
  notifyGroupsAndChannels: true,
  notifyMeetings: true,
};

interface RegisterInput {
  fullName: string;
  username: string;
  email: string;
  phoneNumber: string;
  country: string;
  preferredLanguage: Language;
  password: string;
  avatarFile?: File | null;
}

interface UpdateProfileInput {
  fullName: string;
  username: string;
  bio: string;
  country: string;
  preferredLanguage: Language;
  avatarFile?: File | null;
  coverFile?: File | null;
}

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserPublicDoc | null;
  privateInfo: UserPrivateDoc | null;
  isVerified: boolean;
  isSuperAdmin: boolean;
  registerWithEmail: (input: RegisterInput) => Promise<{ verificationEmailSent: boolean }>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  updateUserProfile: (input: UpdateProfileInput) => Promise<void>;
  updatePrivacySettings: (privacy: PrivacySettings) => Promise<void>;
  updatePrivatePhone: (phoneNumber: string) => Promise<void>;
  confirmPhoneVerification: (phoneNumber: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, '')
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .slice(0, 24);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublicDoc | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateDoc | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setPrivateInfo(null);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const userPath = `users/${uid}`;
    const privatePath = `users/${uid}/private/info`;

    const unsubPublic = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserPublicDoc;
          setProfile(data);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, userPath);
      }
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users', uid, 'private', 'info'),
      (snap) => {
        if (snap.exists()) {
          setPrivateInfo(snap.data() as UserPrivateDoc);
        }
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, privatePath);
      }
    );

    const handlePageHide = () => {
      void updateDoc(doc(db, 'users', uid), {
        online: false,
        lastSeen: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    };
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      unsubPublic();
      unsubPrivate();
    };
  }, [authReady, firebaseUser]);

  const registerWithEmail = useCallback(async (input: RegisterInput) => {
    const cleanUsername = normalizeUsernameInput(input.username);
    const usernameLower = cleanUsername.toLowerCase();
    if (!USERNAME_REGEX.test(cleanUsername)) {
      throw new Error('USERNAME_INVALID');
    }

    if (input.avatarFile) {
      const fileErr = validateUploadFile(input.avatarFile, 'avatar');
      if (fileErr) throw new Error(fileErr);
    }

    const cred = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
    const uid = cred.user.uid;
    let profileCommitted = false;

    try {
      const existingHandle = await getDoc(doc(db, 'usernames', usernameLower));
      if (existingHandle.exists() && existingHandle.data()?.uid !== uid) {
        await deleteUser(cred.user);
        throw new Error('USERNAME_TAKEN');
      }

      let avatarUrl: string | undefined;
      if (input.avatarFile) {
        const avatarRef = ref(storage, `avatars/${uid}/avatar_${Date.now()}`);
        await uploadBytes(avatarRef, input.avatarFile);
        avatarUrl = await getDownloadURL(avatarRef);
      }

      await updateProfile(cred.user, {
        displayName: input.fullName.trim(),
        ...(avatarUrl ? { photoURL: avatarUrl } : {}),
      });

      const batch = writeBatch(db);
      batch.set(doc(db, 'usernames', usernameLower), {
        uid,
        username: usernameLower,
        createdAt: serverTimestamp(),
      });

      const publicPayload: Record<string, unknown> = {
        uid,
        fullName: input.fullName.trim(),
        fullNameLower: input.fullName.trim().toLowerCase(),
        username: cleanUsername,
        usernameLower,
        bio: '',
        country: input.country.trim() || 'Somalia',
        preferredLanguage: input.preferredLanguage,
        online: true,
        lastSeen: serverTimestamp(),
        accountStatus: 'active',
        privacy: DEFAULT_PRIVACY,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (avatarUrl) {
        publicPayload.avatarUrl = avatarUrl;
      }

      batch.set(doc(db, 'users', uid), publicPayload);
      batch.set(doc(db, 'users', uid, 'private', 'info'), {
        uid,
        email: input.email.trim(),
        phoneNumber: input.phoneNumber.trim(),
        emailVerified: cred.user.emailVerified,
        phoneVerified: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      profileCommitted = true;
    } catch (err) {
      // Prevent orphaned Firebase Auth accounts when Firestore profile setup did not commit
      if (!profileCommitted) {
        try {
          if (auth.currentUser?.uid === uid) {
            await deleteUser(cred.user);
          }
        } catch {
          // Best-effort rollback
        }
      }
      if (err instanceof Error && (err.message === 'USERNAME_TAKEN' || err.message.includes('already taken'))) {
        throw err;
      }
      if (err instanceof FirebaseError && (err.code.startsWith('auth/') || err.code.startsWith('storage/'))) {
        throw err;
      }
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }

    let verificationEmailSent = false;
    try {
      await sendEmailVerification(cred.user);
      verificationEmailSent = true;
    } catch (verifyErr) {
      console.warn('Account created, but verification email could not be sent yet:', verifyErr);
    }

    return { verificationEmailSent };
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const uid = cred.user.uid;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        const data = snap.data() as UserPublicDoc;
        const showOnline = data.privacy?.onlineStatusVisibility !== 'nobody';
        await updateDoc(doc(db, 'users', uid), {
          online: showOnline,
          lastSeen: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal presence update
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    const cred = await signInWithPopup(auth, provider);
    const user = cred.user;
    const uid = user.uid;

    try {
      const existingSnap = await getDoc(doc(db, 'users', uid));
      if (!existingSnap.exists()) {
        const baseName = user.displayName?.trim() || user.email?.split('@')[0] || 'Member';
        let candidate = sanitizeUsername(baseName.toLowerCase()).replace(/^_+|_+$/g, '');
        if (!/[a-z0-9]/.test(candidate) || candidate.length < 3) {
          candidate = `user_${uid.slice(0, 6).toLowerCase()}`;
        }

        const handleSnap = await getDoc(doc(db, 'usernames', candidate));
        if (handleSnap.exists() && handleSnap.data()?.uid !== uid) {
          candidate = `${candidate.slice(0, 18)}_${uid.slice(0, 5).toLowerCase()}`;
        }

        const batch = writeBatch(db);
        batch.set(doc(db, 'usernames', candidate), {
          uid,
          username: candidate,
          createdAt: serverTimestamp(),
        });

        const publicPayload: Record<string, unknown> = {
          uid,
          fullName: baseName,
          fullNameLower: baseName.toLowerCase(),
          username: candidate,
          usernameLower: candidate,
          bio: '',
          country: 'Somalia',
          preferredLanguage: 'so',
          online: true,
          lastSeen: serverTimestamp(),
          accountStatus: 'active',
          privacy: DEFAULT_PRIVACY,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (user.photoURL) {
          publicPayload.avatarUrl = user.photoURL;
        }

        batch.set(doc(db, 'users', uid), publicPayload);
        batch.set(doc(db, 'users', uid, 'private', 'info'), {
          uid,
          email: user.email || '',
          phoneNumber: user.phoneNumber || '',
          emailVerified: user.emailVerified,
          phoneVerified: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await updateDoc(doc(db, 'users', uid), {
          online: true,
          lastSeen: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }, []);

  const sendResetEmail = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error('Not signed in.');
    await sendEmailVerification(auth.currentUser);
  }, []);

  const refreshVerificationStatus = useCallback(async () => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    const verified = auth.currentUser.emailVerified;
    if (verified) {
      try {
        await updateDoc(doc(db, 'users', auth.currentUser.uid, 'private', 'info'), {
          emailVerified: true,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}/private/info`);
      }
    }
    return verified;
  }, []);

  const updateUserProfile = useCallback(
    async (input: UpdateProfileInput) => {
      if (!auth.currentUser || !profile) throw new Error('Not authenticated.');
      const uid = auth.currentUser.uid;
      const nextUsername = normalizeUsernameInput(input.username);
      const nextUsernameLower = nextUsername.toLowerCase();

      if (!USERNAME_REGEX.test(nextUsername)) {
        throw new Error('USERNAME_INVALID');
      }

      try {
        if (input.avatarFile) {
          const err = validateUploadFile(input.avatarFile, 'avatar');
          if (err) throw new Error(err);
        }
        if (input.coverFile) {
          const err = validateUploadFile(input.coverFile, 'avatar');
          if (err) throw new Error(err);
        }

        if (nextUsernameLower !== profile.usernameLower) {
          const handleSnap = await getDoc(doc(db, 'usernames', nextUsernameLower));
          if (handleSnap.exists() && handleSnap.data()?.uid !== uid) {
            throw new Error('That @username is already taken.');
          }
        }

        let avatarUrl = profile.avatarUrl;
        let coverUrl = profile.coverUrl;

        if (input.avatarFile) {
          const avatarRef = ref(storage, `avatars/${uid}/avatar_${Date.now()}`);
          await uploadBytes(avatarRef, input.avatarFile);
          avatarUrl = await getDownloadURL(avatarRef);
        }

        if (input.coverFile) {
          const coverRef = ref(storage, `covers/${uid}/cover_${Date.now()}`);
          await uploadBytes(coverRef, input.coverFile);
          coverUrl = await getDownloadURL(coverRef);
        }

        const batch = writeBatch(db);
        if (nextUsernameLower !== profile.usernameLower) {
          batch.delete(doc(db, 'usernames', profile.usernameLower));
          batch.set(doc(db, 'usernames', nextUsernameLower), {
            uid,
            username: nextUsernameLower,
            createdAt: serverTimestamp(),
          });
        }

        const updatePayload: Record<string, unknown> = {
          fullName: input.fullName.trim(),
          fullNameLower: input.fullName.trim().toLowerCase(),
          username: nextUsername,
          usernameLower: nextUsernameLower,
          bio: input.bio.trim().slice(0, 500),
          country: input.country.trim(),
          preferredLanguage: input.preferredLanguage,
          updatedAt: serverTimestamp(),
        };
        if (avatarUrl) updatePayload.avatarUrl = avatarUrl;
        if (coverUrl) updatePayload.coverUrl = coverUrl;

        batch.update(doc(db, 'users', uid), updatePayload);
        await batch.commit();
      } catch (err) {
        if (
          err instanceof Error &&
          (err.message === 'USERNAME_INVALID' ||
            err.message === 'USERNAME_TAKEN' ||
            err.message.includes('already taken') ||
            err.message.includes('smaller than') ||
            err.message.includes('allowed'))
        ) {
          throw err;
        }
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    },
    [profile]
  );

  const updatePrivacySettings = useCallback(async (privacy: PrivacySettings) => {
    if (!auth.currentUser) throw new Error('Not authenticated.');
    const uid = auth.currentUser.uid;
    try {
      await updateDoc(doc(db, 'users', uid), {
        privacy,
        online: privacy.onlineStatusVisibility !== 'nobody',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  }, []);

  const updatePrivatePhone = useCallback(async (phoneNumber: string) => {
    if (!auth.currentUser) throw new Error('Not authenticated.');
    const uid = auth.currentUser.uid;
    try {
      await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
        phoneNumber: phoneNumber.trim().slice(0, 32),
        phoneVerified: false,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/private/info`);
    }
  }, []);

  const confirmPhoneVerification = useCallback(async (phoneNumber: string) => {
    if (!auth.currentUser) throw new Error('Not authenticated.');
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    if (!auth.currentUser.phoneNumber) {
      throw new Error('Phone number verification was not confirmed by Firebase Authentication.');
    }
    const uid = auth.currentUser.uid;
    try {
      await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
        phoneNumber: phoneNumber.trim().slice(0, 32),
        phoneVerified: true,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/private/info`);
    }
  }, []);

  const logout = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (uid) {
      try {
        await updateDoc(doc(db, 'users', uid), {
          online: false,
          lastSeen: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore offline errors during sign out
      }
    }
    await signOut(auth);
  }, []);

  const isVerified = Boolean(firebaseUser && firebaseUser.emailVerified);
  const isSuperAdmin = Boolean(
    firebaseUser &&
      firebaseUser.email === SUPER_ADMIN_EMAIL &&
      firebaseUser.emailVerified === true
  );

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        privateInfo,
        isVerified,
        isSuperAdmin,
        registerWithEmail,
        signInWithEmail,
        signInWithGoogle,
        sendResetEmail,
        resendVerificationEmail,
        refreshVerificationStatus,
        updateUserProfile,
        updatePrivacySettings,
        updatePrivatePhone,
        confirmPhoneVerification,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
