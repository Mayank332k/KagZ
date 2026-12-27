/**
 * Even-Speed Stream Pacer
 *
 * Collects incoming SSE bursts into a buffer and releases characters at a steady,
 * delta-time-normalized per-frame pace via requestAnimationFrame so token
 * rendering stays smooth regardless of bursty network/backend delivery.
 */

export function createStreamPacer({ onFlush, onComplete }) {
  let queue = "";
  let rafId = null;
  let lastTickTime = 0;
  let charCarry = 0;
  let smoothedRate = 90;
  let isDone = false;
  let isAborted = false;
  let resolveDrain = null;

  // Base speed ~90 chars/sec; smoothly interpolates upward only on sustained backlogs.
  const BASE_CHARS_PER_SEC = 90;
  const MAX_CHARS_PER_SEC = 420;

  const takeEvenSlice = (buf, count) => {
    if (!buf) return "";
    if (count >= buf.length) return buf;
    let end = count;
    // Avoid splitting a UTF-16 surrogate pair (e.g. emoji) mid-stream.
    const code = buf.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff && end < buf.length) {
      end += 1;
    }
    return buf.slice(0, end);
  };

  const tick = (now) => {
    rafId = null;
    if (isAborted) return;

    const dtMs =
      lastTickTime > 0 ? Math.min(64, Math.max(4, now - lastTickTime)) : 16.67;
    lastTickTime = now;

    if (queue.length > 0) {
      const backlogBoost = queue.length > 60 ? (queue.length - 60) * 1.6 : 0;
      const baseTarget = Math.min(
        MAX_CHARS_PER_SEC,
        BASE_CHARS_PER_SEC + backlogBoost,
      );
      const targetRate = isDone ? Math.max(baseTarget, 240) : baseTarget;
      smoothedRate += (targetRate - smoothedRate) * (isDone ? 0.24 : 0.14);
      charCarry += (smoothedRate * dtMs) / 1000;

      const count = Math.floor(charCarry);
      if (count >= 1) {
        charCarry -= count;
        const chunk = takeEvenSlice(queue, count);
        if (chunk.length > 0) {
          queue = queue.slice(chunk.length);
          onFlush?.(chunk);
        }
      }
    }

    if (queue.length === 0) {
      charCarry = 0;
      smoothedRate = BASE_CHARS_PER_SEC;
      if (isDone) {
        if (resolveDrain) {
          resolveDrain();
          resolveDrain = null;
        }
        onComplete?.();
        return;
      }
      lastTickTime = 0;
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
      if (!lastTickTime) lastTickTime = performance.now();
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
      charCarry = 0;
      smoothedRate = BASE_CHARS_PER_SEC;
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
      charCarry = 0;
      smoothedRate = BASE_CHARS_PER_SEC;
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
