import { useEffect, useState } from 'react';
import { THINKING_WORDS } from '../utils/thinkingWords';

const MIN_DELAY_MS = 2500;
const MAX_DELAY_MS = 7000;

/**
 * Fisher-Yates shuffle, with a guard so the first word of a new cycle never
 * repeats the last word shown at the end of the previous cycle.
 */
const createShuffledQueue = (previousWord) => {
  const queue = [...THINKING_WORDS];

  for (let i = queue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }

  if (previousWord && queue[0] === previousWord && queue.length > 1) {
    const swapIndex = 1 + Math.floor(Math.random() * (queue.length - 1));
    [queue[0], queue[swapIndex]] = [queue[swapIndex], queue[0]];
  }

  return queue;
};

const createInitialState = () => {
  const queue = createShuffledQueue('');
  return { queue, index: 0, word: queue[0] };
};

const advanceState = (prev) => {
  let queue = prev.queue;
  let nextIndex = prev.index + 1;

  if (queue.length === 0 || nextIndex >= queue.length) {
    queue = createShuffledQueue(prev.word);
    nextIndex = 0;
  }

  return { queue, index: nextIndex, word: queue[nextIndex] };
};

/** Random delay in [min, max], recalculated before every single word change. */
const getRandomDelay = (min, max) => {
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  return low + Math.floor(Math.random() * (high - low + 1));
};

/**
 * Returns a random invented word that keeps changing while `enabled` is true,
 * and an empty string otherwise.
 *
 * - The first word is available immediately (no waiting for the first tick).
 * - Every change is scheduled with a fresh random delay (default 2.5-7 seconds).
 * - Words come from a shuffled queue, so the order is fully random and no word
 *   repeats until the whole list has been shown once.
 * - The pending timeout is cleared as soon as `enabled` becomes false.
 */
export function useRotatingThinkingWord(enabled, minDelayMs = MIN_DELAY_MS, maxDelayMs = MAX_DELAY_MS) {
  const [state, setState] = useState(createInitialState);

  useEffect(() => {
    if (!enabled) return undefined;

    let timeoutId;
    let cancelled = false;

    const scheduleNext = (delay) => {
      timeoutId = setTimeout(() => {
        if (cancelled) return;
        setState(advanceState);
        scheduleNext(getRandomDelay(minDelayMs, maxDelayMs));
      }, delay);
    };

    scheduleNext(getRandomDelay(minDelayMs, maxDelayMs));

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [enabled, minDelayMs, maxDelayMs]);

  return enabled ? state.word : '';
}
