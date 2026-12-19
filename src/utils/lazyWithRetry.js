import { lazy } from 'react';

const RELOAD_KEY = 'noema-chunk-reload-ts';
const RELOAD_COOLDOWN_MS = 15000;

export function isChunkLoadError(error) {
  const message = String(error?.message || error || '').toLowerCase();
  return (
    message.includes('failed to fetch dynamically imported module') ||
    message.includes('importing a module script failed') ||
    message.includes('is not a valid javascript mime type') ||
    message.includes('loading chunk') ||
    message.includes('chunkloaderror')
  );
}

/**
 * Reloads the page at most once per cooldown window when a stale deploy
 * invalidates hashed JS chunk URLs. Returns true if a reload was triggered.
 */
export function reloadOnceOnChunkError() {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    const now = Date.now();
    if (!last || now - last > RELOAD_COOLDOWN_MS) {
      sessionStorage.setItem(RELOAD_KEY, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // sessionStorage unavailable; avoid looping
  }
  return false;
}

export function lazyWithRetry(importer) {
  return lazy(() =>
    importer().catch((error) => {
      if (isChunkLoadError(error) && reloadOnceOnChunkError()) {
        // Keep promise pending while browser reloads so ErrorBoundary never flashes
        return new Promise(() => {});
      }
      throw error;
    }),
  );
}
