/**
 * Stream Pacer with 100ms Burst Batching
 *
 * Batches incoming stream tokens into 100ms windows (~10 renders/sec) and
 * flushes complete words received in that window for fluid, jitter-free streaming.
 */

export function createStreamPacer({ onFlush, onComplete }) {
  let queue = "";
  let rafId = null;
  let lastFlushTime = 0;
  let hasFlushedOnce = false;
  let isDone = false;
  let isAborted = false;
  let resolveDrain = null;

  const FLUSH_INTERVAL_MS = 100;

  const extractBatch = (buf, flushAll) => {
    if (!buf) return "";
    if (flushAll) return buf;
    const lastSpace = buf.search(/\s[^\s]*$/);
    if (lastSpace > 0) return buf.slice(0, lastSpace + 1);
    return buf;
  };

  const tick = (now) => {
    rafId = null;
    if (isAborted) return;

    if (!lastFlushTime) lastFlushTime = now;
    const elapsed = now - lastFlushTime;

    if (queue.length > 0) {
      const shouldFlush = !hasFlushedOnce || isDone || elapsed >= FLUSH_INTERVAL_MS;

      if (shouldFlush) {
        lastFlushTime = now;
        hasFlushedOnce = true;

        const chunk = extractBatch(queue, isDone);
        if (chunk && chunk.length > 0) {
          queue = queue.slice(chunk.length);
          onFlush?.(chunk);
        }
      }
    }

    if (queue.length === 0) {
      if (isDone) {
        if (resolveDrain) {
          resolveDrain();
          resolveDrain = null;
        }
        onComplete?.();
        return;
      }
      lastFlushTime = 0;
      return;
    }

    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (!rafId && !isAborted) {
      if (isDone && typeof document !== "undefined" && document.hidden) {
        if (queue.length > 0) {
          const remaining = queue;
          queue = "";
          onFlush?.(remaining);
        }
        if (resolveDrain) {
          resolveDrain();
          resolveDrain = null;
        }
        onComplete?.();
        return;
      }
      lastFlushTime = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  return {
    push(text) {
      if (isAborted || !text) return;
      queue += text;
      startLoop();
    },

    markDone() {
      isDone = true;
      if (queue.length === 0) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        onComplete?.();
      } else {
        startLoop();
      }
    },

    drain() {
      if (queue.length === 0 || isAborted) {
        return Promise.resolve();
      }
      isDone = true;
      return new Promise((resolve) => {
        let timerId = null;
        const finish = () => {
          if (timerId) {
            clearTimeout(timerId);
            timerId = null;
          }
          resolve();
        };
        resolveDrain = finish;
        // Fallback if tab is backgrounded / rAF pauses so drain never hangs indefinitely
        timerId = setTimeout(() => {
          if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
          }
          if (queue.length > 0 && !isAborted) {
            const remaining = queue;
            queue = "";
            onFlush?.(remaining);
          }
          if (resolveDrain === finish) {
            resolveDrain = null;
            onComplete?.();
            resolve();
          }
        }, 4000);
        startLoop();
      });
    },

    flushImmediately() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (queue.length > 0 && !isAborted) {
        const remaining = queue;
        queue = "";
        onFlush?.(remaining);
      }
      if (resolveDrain) {
        resolveDrain();
        resolveDrain = null;
      }
      if (isDone) {
        onComplete?.();
      }
    },

    abort() {
      isAborted = true;
      queue = "";
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (resolveDrain) {
        resolveDrain();
        resolveDrain = null;
      }
    },

    getQueueLength() {
      return queue.length;
    },
  };
}
