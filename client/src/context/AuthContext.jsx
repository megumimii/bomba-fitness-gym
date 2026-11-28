import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { signInWithCustomToken, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { firebaseAuth, isFirebaseClientConfigured } from '../config/firebase.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const TOKEN_STORAGE_KEY = 'bomba_auth_token';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const apiFetch = useCallback(
    async (path, options = {}) => {
      const headers = new Headers(options.headers || {});
      const activeToken = options.overrideToken || token;
      if (activeToken) {
        headers.set('Authorization', `Bearer ${activeToken}`);
      }
      if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const res = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const error = new Error(data.error || 'Request failed');
        error.status = res.status;
        error.code = data.code;
        throw error;
      }
      return data;
    },
    [token]
  );

  const loadSession = useCallback(
    async (activeToken) => {
      if (!activeToken) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const data = await apiFetch('/auth/me', { overrideToken: activeToken });
        setUser(data.user);
      } catch {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    },
    [apiFetch]
  );

  useEffect(() => {
    loadSession(token);
  }, [token, loadSession]);

  const login = async (identifier, password) => {
    const trimmed = identifier.trim();

    if (isFirebaseClientConfigured && firebaseAuth) {
      try {
        let cred;
        if (trimmed.includes('@')) {
          cred = await signInWithEmailAndPassword(firebaseAuth, trimmed, password);
        } else {
          const res = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier: trimmed, password })
          });
          const loginData = await res.json().catch(() => ({}));
          if (!res.ok || !loginData.customToken) {
            throw new Error(loginData.error || 'Invalid email/username or password.');
          }
          cred = await signInWithCustomToken(firebaseAuth, loginData.customToken);
        }
        const idToken = await cred.user.getIdToken(true);
        localStorage.setItem(TOKEN_STORAGE_KEY, idToken);
        setToken(idToken);
        const data = await apiFetch('/auth/me', { overrideToken: idToken });
        setUser(data.user);
        return data.user;
      } catch (err) {
        if (
          err.code === 'auth/invalid-credential' ||
          err.code === 'auth/wrong-password' ||
          err.code === 'auth/user-not-found'
        ) {
          throw new Error('Invalid email/username or password.');
        }
        if (err.code === 'auth/invalid-email') {
          throw new Error('Please enter a valid email address.');
        }
        throw new Error(err.message || 'Authentication failed');
      }
    }

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: trimmed, password })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    if (token) {
      await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      }).catch(() => {});
    }
    if (isFirebaseClientConfigured && firebaseAuth) {
      await signOut(firebaseAuth).catch(() => {});
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  };

  const updateSessionToken = (nextToken) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      setToken(nextToken);
    }
  };

  const refreshUser = async () => {
    if (token) {
      await loadSession(token);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        login,
        logout,
        refreshUser,
        updateSessionToken,
        apiFetch,
        isFirebaseMode: isFirebaseClientConfigured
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
