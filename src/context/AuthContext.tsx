import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { fetchAdminProfile, syncStudentUserProfile } from '../lib/firestoreService';
import { SUPER_ADMIN_EMAIL, type AdminProfile, type UserProfile } from '../types/campus';

interface AuthContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  adminProfile: AdminProfile | null;
  isAdmin: boolean;
  isFullAdmin: boolean;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Sign-in window was closed before completing authentication.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups for this site.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console -> Authentication -> Sign-in method. You can use Google Sign-In immediately or enable Email/Password in Firebase Console.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setUserProfile(null);
        setAdminProfile(null);
        setLoading(false);
        return;
      }

      try {
        const [profile, adminDoc] = await Promise.all([
          syncStudentUserProfile(firebaseUser),
          fetchAdminProfile(firebaseUser.uid),
        ]);
        setUserProfile(profile);

        if (adminDoc) {
          setAdminProfile(adminDoc);
        } else if (
          firebaseUser.emailVerified &&
          firebaseUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase()
        ) {
          setAdminProfile({
            uid: firebaseUser.uid,
            email: firebaseUser.email,
            displayName: firebaseUser.displayName || 'Campus Super Administrator',
            role: 'admin',
            assignedDepartment: 'All',
            isActive: true,
          });
        } else {
          setAdminProfile(null);
        }
      } catch (err) {
        console.error('Failed to sync profile:', err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const isSuperAdmin =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  const isAdmin = Boolean(isSuperAdmin || (user?.emailVerified && adminProfile?.isActive));
  const isFullAdmin = Boolean(
    isSuperAdmin || (user?.emailVerified && adminProfile?.isActive && adminProfile?.role === 'admin')
  );

  const loginWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = friendlyFirebaseAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const msg = friendlyFirebaseAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: name.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-fatal if verification email dispatch is throttled
      }
      await syncStudentUserProfile(cred.user);
    } catch (err) {
      const msg = friendlyFirebaseAuthError(err);
      setAuthError(msg);
      throw new Error(msg);
    }
  };

  const resendVerification = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const logout = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        adminProfile,
        isAdmin,
        isFullAdmin,
        loading,
        authError,
        clearAuthError: () => setAuthError(null),
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        resendVerification,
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
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
