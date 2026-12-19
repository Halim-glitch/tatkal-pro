import type { Profile } from './types';

export interface AuthUser {
  id: string;
  email: string;
  role: Profile['role'];
}

export interface AuthSession {
  token: string;
  expires_at: string;
  user: AuthUser;
}

const SESSION_PREF_KEY = 'humera_pro_remember_session';
const TOKEN_STORAGE_KEY = 'nasa_auth_token';

export function getRememberPreference(): boolean {
  try {
    return window.localStorage.getItem(SESSION_PREF_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function setRememberPreference(remember: boolean): void {
  try {
    window.localStorage.setItem(SESSION_PREF_KEY, remember ? 'true' : 'false');
    if (!remember) {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getStoredToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (!token) {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      return;
    }
    if (getRememberPreference()) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function apiFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body && typeof init.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = { error: text || `HTTP ${res.status}` };
  }

  if (!res.ok) {
    throw new Error(String(data.error || `Request failed with status ${res.status}`));
  }
  return data as T;
}

export async function signInWithPassword(email: string, password: string): Promise<{ session: AuthSession; profile: Profile }> {
  const res = await apiFetch<{ token: string; expires_at: string; user: AuthUser; profile: Profile }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, remember: getRememberPreference() }),
  });
  setStoredToken(res.token);
  return {
    session: { token: res.token, expires_at: res.expires_at, user: res.user },
    profile: res.profile,
  };
}

export async function signOutSession(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } catch {
    // ignore network errors on signout
  } finally {
    setStoredToken(null);
  }
}

export async function fetchAuthSession(): Promise<{
  authenticated: boolean;
  user: AuthUser | null;
  profile: Profile | null;
  accountStatus: { found: boolean; is_active: boolean; blocked: boolean; blocked_reason: string | null };
}> {
  return apiFetch('/api/auth/session');
}

export async function updateCurrentPassword(password: string): Promise<void> {
  await apiFetch('/api/auth/session', {
    method: 'PATCH',
    body: JSON.stringify({ password }),
  });
}
