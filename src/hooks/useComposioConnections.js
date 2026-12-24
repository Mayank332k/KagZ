import { useState, useEffect, useCallback } from 'react';
import { composioAPI } from '../services/api';
import { DEFAULT_COMPOSIO_CONNECTIONS } from '../utils/composio';

const STORAGE_KEY = 'noema_composio_connections_v1';
const AWAITING_OAUTH_KEY = 'noema_composio_awaiting_oauth';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.connections)) return null;
    return {
      connections: parsed.connections,
      configured: parsed.configured !== false,
      fetchedAt: Number(parsed.fetchedAt) || 0,
    };
  } catch {
    return null;
  }
}

let sharedState = loadFromStorage() || {
  connections: DEFAULT_COMPOSIO_CONNECTIONS,
  configured: true,
  fetchedAt: 0,
};
let hasFetchedThisSession = false;
let inFlightPromise = null;
const listeners = new Set();

function persistToStorage(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function setAwaitingOAuth(flag) {
  try {
    if (flag) {
      localStorage.setItem(AWAITING_OAUTH_KEY, '1');
    } else {
      localStorage.removeItem(AWAITING_OAUTH_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function isAwaitingOAuth() {
  try {
    return localStorage.getItem(AWAITING_OAUTH_KEY) === '1';
  } catch {
    return false;
  }
}

function updateSharedState(next) {
  sharedState = next;
  persistToStorage(next);
  listeners.forEach((fn) => fn(sharedState));
}

/**
 * Manages Composio toolkit connections with shared memory + localStorage caching,
 * single-fetch-per-session deduplication, and automatic refresh after OAuth return.
 */
export function useComposioConnections({ enabled = true } = {}) {
  const [state, setState] = useState(sharedState);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [connectingToolkit, setConnectingToolkit] = useState(null);
  const [disconnectingId, setDisconnectingId] = useState(null);

  useEffect(() => {
    listeners.add(setState);
    const handleStorage = (e) => {
      if (e.key !== STORAGE_KEY) return;
      const latest = loadFromStorage();
      if (latest) {
        sharedState = latest;
        listeners.forEach((fn) => fn(sharedState));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      listeners.delete(setState);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const fetchConnections = useCallback(async (force = false) => {
    if (!enabled) return null;
    const isFresh =
      !force &&
      hasFetchedThisSession &&
      sharedState.fetchedAt > 0 &&
      Date.now() - sharedState.fetchedAt < CACHE_TTL_MS;
    if (isFresh) return sharedState;

    if (inFlightPromise && !force) {
      return inFlightPromise;
    }

    hasFetchedThisSession = true;
    setLoading(true);
    setError(null);

    const request = (async () => {
      try {
        const res = await composioAPI.getConnections(force);
        const data = res?.data;
        if (data?.success) {
          const next = {
            configured: data.configured !== false,
            connections:
              Array.isArray(data.connections) && data.connections.length > 0
                ? data.connections
                : DEFAULT_COMPOSIO_CONNECTIONS,
            fetchedAt: Date.now(),
          };
          updateSharedState(next);
          return next;
        }
        setError(data?.message || 'Failed to load connectors');
      } catch (err) {
        const status = err?.response?.status;
        if (status === 503) {
          const next = {
            ...sharedState,
            configured: false,
            fetchedAt: Date.now(),
          };
          updateSharedState(next);
          setError(null);
          return next;
        }
        setError(err?.response?.data?.message || 'Failed to load connectors');
      } finally {
        inFlightPromise = null;
        setLoading(false);
      }
      return null;
    })();

    inFlightPromise = request;
    return request;
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    const pendingOAuth = isAwaitingOAuth();
    const isFresh =
      !pendingOAuth &&
      hasFetchedThisSession &&
      sharedState.fetchedAt > 0 &&
      Date.now() - sharedState.fetchedAt < CACHE_TTL_MS;
    if (isFresh) return undefined;

    let cancelled = false;
    let retryTimer1 = null;
    let retryTimer2 = null;

    queueMicrotask(() => {
      if (cancelled) return;
      if (pendingOAuth) {
        setAwaitingOAuth(false);
        fetchConnections(true);
        retryTimer1 = setTimeout(() => {
          if (!cancelled) fetchConnections(true);
        }, 1500);
        retryTimer2 = setTimeout(() => {
          if (!cancelled) fetchConnections(true);
        }, 3500);
      } else {
        fetchConnections(!hasFetchedThisSession);
      }
    });

    return () => {
      cancelled = true;
      if (retryTimer1) clearTimeout(retryTimer1);
      if (retryTimer2) clearTimeout(retryTimer2);
    };
  }, [enabled, fetchConnections]);

  const connectToolkit = useCallback(async (toolkit, fallbackUrl = null) => {
    setConnectingToolkit(toolkit);
    try {
      const callbackUrl = typeof window !== 'undefined' ? window.location.href : undefined;
      const res = await composioAPI.connect(toolkit, callbackUrl);
      const redirectUrl = res?.data?.redirectUrl || fallbackUrl;
      if (!redirectUrl) {
        throw new Error(res?.data?.message || 'No redirect URL returned');
      }

      setAwaitingOAuth(true);
      window.location.assign(redirectUrl);
      return { ok: true, redirectUrl };
    } catch (err) {
      const message = err?.response?.data?.message || err?.message || `Failed to connect ${toolkit}`;
      return { ok: false, message };
    } finally {
      setConnectingToolkit(null);
    }
  }, []);

  const disconnectToolkit = useCallback(async (connectionId) => {
    if (!connectionId) return { ok: false, message: 'Missing connection ID' };
    setDisconnectingId(connectionId);
    try {
      await composioAPI.disconnect(connectionId);
      await fetchConnections(true);
      return { ok: true };
    } catch (err) {
      const message = err?.response?.data?.message || err?.message || 'Failed to disconnect';
      return { ok: false, message };
    } finally {
      setDisconnectingId(null);
    }
  }, [fetchConnections]);

  return {
    connections: state.connections,
    configured: state.configured,
    loading,
    error,
    connectingToolkit,
    disconnectingId,
    refresh: () => fetchConnections(true),
    connectToolkit,
    disconnectToolkit,
  };
}
