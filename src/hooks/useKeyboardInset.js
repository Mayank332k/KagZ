import { useEffect } from 'react';

// A real keyboard is much taller than browser chrome (URL bar, toolbars).
// Below this we only adjust for visual viewport chrome, not a keyboard.
const KEYBOARD_THRESHOLD = 120;

/**
 * Keeps the chat composer above the on-screen keyboard on mobile.
 *
 * iOS Safari does not resize the layout viewport when the keyboard opens, so
 * absolutely positioned footers stay hidden behind it. We measure the visual
 * viewport, expose the uncovered inset as `--kb-inset`, and toggle a
 * `keyboard-open` class on <body> for layout tweaks.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    const root = document.documentElement;
    const body = document.body;
    let frame = 0;

    const apply = () => {
      const visualViewport = window.visualViewport;
      if (!visualViewport) return;

      // Pinch-zoom shrinks the visual viewport too; that is not a keyboard.
      if (visualViewport.scale > 1.01) {
        root.style.setProperty('--kb-inset', '0px');
        body.classList.remove('keyboard-open');
        return;
      }

      const inset = Math.max(
        0,
        Math.round(
          window.innerHeight - visualViewport.height - visualViewport.offsetTop
        )
      );

      root.style.setProperty('--kb-inset', `${inset}px`);
      body.classList.toggle('keyboard-open', inset > KEYBOARD_THRESHOLD);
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
      viewport.removeEventListener('resize', schedule);
      viewport.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      root.style.removeProperty('--kb-inset');
      body.classList.remove('keyboard-open');
    };
  }, []);
}
