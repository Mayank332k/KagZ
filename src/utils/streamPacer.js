/**
 * Adaptive Proportional Word-Boundary Stream Pacer
 *
 * Collects incoming SSE bursts into a queue and drains a proportional slice
 * (~22% of backlog, word-aligned) every ~24ms so streaming stays smooth without
 * ever falling behind, stalling, or hitting drain timeouts on long responses.
 */

export function createStreamPacer({ onFlush, onComplete }) {
  let queue = "";
  let rafId = null;
  let lastFlushTime = 0;
  let isDone = false;
  let isAborted = false;
  let resolveDrain = null;

  const FRAME_INTERVAL_MS = 24;

  const extractWordBatch = (buf, targetChars, flushAll) => {
    if (!buf) return "";
    if (flushAll || buf.length <= targetChars) return buf;

    let end = targetChars;
    while (end < buf.length && !/\s/.test(buf[end])) {
      end++;
    }
    while (end < buf.length && /[ \t]/.test(buf[end])) {
      end++;
    }

    // Avoid huge jumps on unbroken tokens (e.g. long URLs)
    const maxUnbroken = Math.max(targetChars * 2, 32);
    if (end > maxUnbroken) {
      end = maxUnbroken;
      const code = buf.charCodeAt(end - 1);
      if (code >= 0xd800 && code <= 0xdbff && end < buf.length) {
        end += 1;
      }
    }

    return buf.slice(0, end);
  };

  const tick = (now) => {
    rafId = null;
    if (isAborted) return;

    if (!lastFlushTime || now - lastFlushTime >= FRAME_INTERVAL_MS) {
      lastFlushTime = now;

      if (queue.length > 0) {
        const targetChars = isDone
          ? Math.max(12, Math.ceil(queue.length * 0.35))
          : Math.max(3, Math.ceil(queue.length * 0.1));
        const chunk = extractWordBatch(queue, targetChars, false);
        if (chunk.length > 0) {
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
      rafId = requestAnimationFrame(tick);
    }
  };

  return {
    push(text) {
      if (isAborted || !text) return;
      queue += text;
      startLoop();
    },

    getQueueLength() {
      return queue.length;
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
  };
}
