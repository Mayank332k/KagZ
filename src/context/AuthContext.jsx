import { useState, useEffect, useCallback, useRef } from 'react';
import authService from '../services/auth.service';
import { memoryAPI } from '../services/api';
import { AuthContext } from './AuthContextDefinition';
const AUTH_EVENT_KEY = 'noema-auth-event';
const USER_CACHE_KEY = 'noema-user-cache';

const readCachedAuth = () => {
  if (typeof window === 'undefined') return null;
  try {
    // One-time cleanup of legacy token storage from older builds.
    localStorage.removeItem('noema-token');
    localStorage.removeItem('noema-refresh-token');
    const raw = localStorage.getItem(USER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.user ? parsed : null;
  } catch {
    return null;
  }
};

const writeCachedAuth = (user, memory = null) => {
  if (typeof window === 'undefined' || !user) return;
  try {
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify({ user, memory }));
  } catch {
    // Ignore storage quota / private mode errors
  }
};

const clearCachedAuth = () => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(USER_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
};

const broadcastAuthChange = (type) => {
  localStorage.setItem(AUTH_EVENT_KEY, `${type}:${Date.now()}`);
};

export const AuthProvider = ({ children }) => {
  const [initialAuth] = useState(() => readCachedAuth());
  const [user, setUser] = useState(() => initialAuth?.user ?? null);
  const [memory, setMemory] = useState(() => initialAuth?.memory ?? null);
  // Always wait for /auth/me (or a refresh) before rendering protected UI.
  // Otherwise a stale noema-user-cache lets the dashboard fire requests
  // with an expired access cookie before auth state is resolved.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Tracks whether the user actually had a session, so we only show the
  // "session expired" notice after a real session instead of on first visit.
  const hadSessionRef = useRef(Boolean(initialAuth?.user));

  // Single place to apply a /auth/me payload so user + memory never drift.
  const applyUserPayload = useCallback((res) => {
    if (!res?.success || !res.user) return false;
    hadSessionRef.current = true;
    setUser(res.user);
    if (res.memory) setMemory(res.memory);
    writeCachedAuth(res.user, res.memory ?? null);
    return true;
  }, []);

  const refreshMemory = useCallback(async (force = false) => {
    const res = await memoryAPI.getStats(force);
    if (res?.data?.success && res.data.memory) {
      setMemory(res.data.memory);
    }
    return res?.data?.memory ?? null;
  }, []);

  useEffect(() => {
    const initAuth = async () => {
      try {
        const res = await authService.getCurrentUser();
        if (!applyUserPayload(res)) {
          clearCachedAuth();
          setUser(null);
          setMemory(null);
        }
      } catch (err) {
        if (err?.response?.status === 401 || err?.response?.status === 403) {
          clearCachedAuth();
          setUser(null);
          setMemory(null);
        }
        console.log('No active session found.');
      } finally {
        setLoading(false);
      }
    };
    
    initAuth();
  }, [applyUserPayload]);

  useEffect(() => {
    const handleAuthEvent = (event) => {
      if (event.key !== AUTH_EVENT_KEY) return;
      const type = event.newValue?.split(':')[0];

      if (type === 'logout') {
        clearCachedAuth();
        setUser(null);
        setMemory(null);
        setError(null);
        return;
      }

      if (type === 'login') {
        authService.getCurrentUser(true)
          .then((res) => {
            if (!applyUserPayload(res)) setUser(null);
          })
          .catch(() => setUser(null));
      }
    };

    window.addEventListener('storage', handleAuthEvent);
    return () => window.removeEventListener('storage', handleAuthEvent);
  }, [applyUserPayload]);

  useEffect(() => {
    const handleSessionExpired = () => {
      const hadSession = hadSessionRef.current;
      hadSessionRef.current = false;
      clearCachedAuth();
      setUser(null);
      setMemory(null);
      setError(hadSession ? 'Your session has expired. Please log in again.' : null);
    };

    window.addEventListener('auth:session-expired', handleSessionExpired);
    return () => window.removeEventListener('auth:session-expired', handleSessionExpired);
  }, []);

  // Refresh memory usage when the agent saves a new fact, so the UI
  // doesn't show stale numbers until the dropdown is reopened.
  useEffect(() => {
    const handleMemoryUpdated = () => {
      refreshMemory(true).catch(() => {});
    };

    window.addEventListener('auth:memory-updated', handleMemoryUpdated);
    return () => window.removeEventListener('auth:memory-updated', handleMemoryUpdated);
  }, [refreshMemory]);

  const loginWithGoogle = async (token) => {
    setLoading(true);
    setError(null);
    try {
      const res = await authService.loginWithGoogle(token);
      if (res.success && res.user) {
        hadSessionRef.current = true;
        setMemory(res.memory ?? null);
        setUser(res.user);
        writeCachedAuth(res.user, res.memory ?? null);
        broadcastAuthChange('login');
        return res;
      }
      throw new Error('Invalid response from server');
    } catch (err) {
      setError(err.response?.data?.message || 'Google login failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const login = async (username, password) => {
    setLoading(true);
    setError(null);
    try {
      const res = await authService.login(username, password);
      if (res.success && res.user) {
        hadSessionRef.current = true;
        setMemory(res.memory ?? null);
        setUser(res.user);
        writeCachedAuth(res.user, res.memory ?? null);
        broadcastAuthChange('login');
        return res;
      }
      throw new Error('Invalid response from server');
    } catch (err) {
      if (!err.response?.data?.errors) setError(err.response?.data?.message || 'Login failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (username, password) => {
    setLoading(true);
    setError(null);
    try {
      const res = await authService.register(username, password);
      if (res.success && res.user) {
        hadSessionRef.current = true;
        setMemory(res.memory ?? null);
        setUser(res.user);
        writeCachedAuth(res.user, res.memory ?? null);
        broadcastAuthChange('login');
        return res;
      }
      throw new Error('Invalid response from server');
    } catch (err) {
      if (!err.response?.data?.errors) setError(err.response?.data?.message || 'Registration failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setError(null);
    try {
      await authService.logout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      localStorage.removeItem('noema-token');
      localStorage.removeItem('noema-refresh-token');
      hadSessionRef.current = false;
      clearCachedAuth();
      setUser(null);
      setMemory(null);
      broadcastAuthChange('logout');
    }
  };

  const updatePreferences = async (preferences) => {
    try {
      const res = await authService.updatePreferences(preferences);
      if (res.success && res.user) {
        setUser(res.user);
        writeCachedAuth(res.user, memory);
      }
      return res;
    } catch (err) {
      console.error('Failed to update preferences:', err);
      throw err;
    }
  };

  return (
    <AuthContext.Provider value={{ user, memory, refreshMemory, loading, error, loginWithGoogle, login, register, logout, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  );
};
