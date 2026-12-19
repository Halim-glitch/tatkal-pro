import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  type AuthSession,
  type AuthUser,
  fetchAuthSession,
  getStoredToken,
  signOutSession,
} from '../lib/auth';
import type { Profile } from '../lib/types';

interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  profile: Profile | null;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  refreshProfile: (overrideSession?: AuthSession | null) => Promise<Profile | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const inflightRef = useRef<Promise<Profile | null> | null>(null);

  const loadSessionAndProfile = useCallback(async (overrideSession?: AuthSession | null): Promise<Profile | null> => {
    if (inflightRef.current) return inflightRef.current;

    const work = (async (): Promise<Profile | null> => {
      try {
        const res = await fetchAuthSession();
        if (!res.authenticated || !res.user || !res.profile) {
          setSession(null);
          setProfile(null);
          return null;
        }
        if (!res.profile.is_active || res.accountStatus.blocked) {
          const reason = res.accountStatus.blocked_reason?.trim() || res.profile.blocked_reason?.trim();
          setAuthError(reason ? `Account blocked: ${reason}` : 'Your account has been blocked. Contact your administrator.');
          await signOutSession();
          setSession(null);
          setProfile(null);
          return null;
        }

        const nextSession: AuthSession = overrideSession ?? {
          token: getStoredToken() || 'cookie-session',
          expires_at: new Date(Date.now() + 86400000).toISOString(),
          user: res.user,
        };
        setAuthError(null);
        setSession(nextSession);
        setProfile(res.profile);
        return res.profile;
      } catch (err) {
        setAuthError((err as Error).message || 'Failed to validate account session.');
        setSession(null);
        setProfile(null);
        return null;
      } finally {
        inflightRef.current = null;
      }
    })();

    inflightRef.current = work;
    return work;
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await loadSessionAndProfile();
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadSessionAndProfile]);

  const refreshProfile = useCallback(
    async (overrideSession?: AuthSession | null) => {
      return loadSessionAndProfile(overrideSession);
    },
    [loadSessionAndProfile],
  );

  const signOut = useCallback(async () => {
    await signOutSession();
    setSession(null);
    setProfile(null);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        profile,
        loading,
        authError,
        clearAuthError,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
