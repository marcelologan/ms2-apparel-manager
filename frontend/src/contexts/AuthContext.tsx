import { ReactNode, useCallback, useEffect, useState } from 'react';
import { authService } from '../services/auth.service';
import { SECTORS, USER_ROLES, User } from '../types/user';
import { AuthContext, AuthSession } from './auth-context';

const AUTH_STORAGE_KEY = 'ms2_auth_session';

function decodeBase64Url(segment: string): string | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      '=',
    );
    return window.atob(padded);
  } catch {
    return null;
  }
}

function isTokenValid(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) {
    return false;
  }

  const decodedJson = decodeBase64Url(parts[1]);
  if (!decodedJson) {
    return false;
  }

  try {
    const payload = JSON.parse(decodedJson) as { exp?: unknown };
    if (typeof payload.exp !== 'number') {
      return false;
    }

    return payload.exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

function isValidStoredUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  const validRole =
    typeof candidate.role === 'string' &&
    (USER_ROLES as readonly string[]).includes(candidate.role);
  const validSector =
    candidate.sector === null ||
    (typeof candidate.sector === 'string' &&
      (SECTORS as readonly string[]).includes(candidate.sector));

  return (
    typeof candidate.id === 'number' &&
    typeof candidate.name === 'string' &&
    typeof candidate.email === 'string' &&
    validRole &&
    validSector &&
    typeof candidate.isActive === 'boolean'
  );
}

function readStoredSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as { token?: unknown; user?: unknown };
    if (
      typeof parsed.token !== 'string' ||
      !isTokenValid(parsed.token) ||
      !isValidStoredUser(parsed.user)
    ) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }

    return {
      token: parsed.token,
      user: parsed.user,
    };
  } catch {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<AuthSession | null>(() =>
    readStoredSession(),
  );

  const logout = useCallback(() => {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    setSession(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await authService.login({ email, password });
    const nextSession: AuthSession = {
      token: response.token,
      user: response.user,
    };

    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
    setSession(nextSession);
    return response.user;
  }, []);

  useEffect(() => {
    if (!session) {
      return;
    }

    if (!isTokenValid(session.token)) {
      logout();
    }
  }, [session, logout]);

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        token: session?.token ?? null,
        isAuthenticated: Boolean(session && isTokenValid(session.token)),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
