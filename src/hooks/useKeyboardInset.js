import { useEffect } from 'react';

// A real keyboard is much taller than browser chrome (URL bar, toolbars).
// Below this we only adjust for visual viewport chrome, not a keyboard.
const KEYBOARD_THRESHOLD = 120;

/**
 * Keeps the chat composer above the on-screen keyboard on mobile.
 *
 * Exposes `--kb-inset` for GPU-composited `translate3d` on `.chat-footer`
 * (zero layout thrash during keyboard animation) and `--kb-settled-inset`
 * updated once after resizing settles so `.chat-scroll-area` doesn't reflow
 * every message on every animation frame.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const root = document.documentElement;
    const body = document.body;
    let frame = 0;
    let settleTimer = 0;
    let lastInset = -1;

    const setInset = (inset) => {
      if (inset === lastInset) return;
      lastInset = inset;
      root.style.setProperty('--kb-inset', `${inset}px`);
      body.classList.toggle('keyboard-open', inset > KEYBOARD_THRESHOLD);

      clearTimeout(settleTimer);
      if (inset === 0) {
        root.style.setProperty('--kb-settled-inset', '0px');
      } else {
        settleTimer = setTimeout(() => {
          root.style.setProperty('--kb-settled-inset', `${inset}px`);
        }, 140);
      }
    };

    const apply = () => {
      const visualViewport = window.visualViewport;
      if (!visualViewport) return;

      // Pinch-zoom shrinks the visual viewport too; that is not a keyboard.
      if (visualViewport.scale > 1.01) {
        setInset(0);
        return;
      }

      const inset = Math.max(
        0,
        Math.round(
          window.innerHeight - visualViewport.height - visualViewport.offsetTop
        )
      );

      setInset(inset);
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(apply);
    };

    apply();
    viewport.addEventListener('resize', schedule);
    viewport.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settleTimer);
      viewport.removeEventListener('resize', schedule);
      viewport.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      root.style.removeProperty('--kb-inset');
      root.style.removeProperty('--kb-settled-inset');
      body.classList.remove('keyboard-open');
    };
  }, []);
}
