import { useEffect, useRef } from 'react';

const CELLS = [
  [0.25, 0.25],
  [0.75, 0.25],
  [0.75, 0.75],
  [0.25, 0.75],
];

const ORDER = ['A', 'B', 'D', 'C'];
const DUR = { A: 0.5, B: 0.62, C: 0.55, D: 0.68 };
const DELAY = { A: 0, B: 0.09, C: 0.04, D: 0.14 };
const VARIANTS = ['', 'dot-v-pop', 'dot-v-fade', 'dot-v-spin'];
const STEP_MS = 620;
const HOLD_MS = 700;
const CROSS_CHANCE = 0.3;

const ThinkingDotMatrix = ({ size = 18, className = '' }) => {
  const dotRefs = useRef({ A: null, B: null, C: null, D: null });
  const dotSize = Math.max(3, Math.round(size * 0.22));
  const halfDot = dotSize / 2;

  useEffect(() => {
    const timers = new Set();
    const pos = { A: 0, B: 1, D: 2, C: 3 };
    let lastWasCross = false;
    let isDisposed = false;

    const schedule = (fn, ms) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!isDisposed) fn();
      }, ms);
      timers.add(id);
    };

    const placeDot = (letter, cellIndex) => {
      const el = dotRefs.current[letter];
      if (!el) return;
      const [x, y] = CELLS[cellIndex];
      el.style.transform = `translate(${x * size - halfDot}px, ${y * size - halfDot}px)`;
    };

    const applyVariant = (el) => {
      if (!el) return;
      const variant = VARIANTS[Math.floor(Math.random() * VARIANTS.length)];
      el.classList.remove('dot-v-pop', 'dot-v-fade', 'dot-v-spin');
      void el.offsetWidth;
      if (variant) el.classList.add(variant);
    };

    ORDER.forEach((letter, i) => {
      const el = dotRefs.current[letter];
      if (el) {
        el.style.setProperty('--d', `${DUR[letter]}s`);
        placeDot(letter, i);
      }
    });

    const moveDot = (letter, toCell) => {
      schedule(() => {
        applyVariant(dotRefs.current[letter]);
        placeDot(letter, toCell);
        pos[letter] = toCell;
      }, DELAY[letter] * 1000);
    };

    const rotateStep = () => {
      ORDER.forEach((letter) => moveDot(letter, (pos[letter] + 1) % 4));
    };

    const crossStep = () => {
      moveDot('A', pos.D);
      moveDot('D', pos.A);
      moveDot('B', pos.C);
      moveDot('C', pos.B);
    };

    const tick = () => {
      const doCross = !lastWasCross && Math.random() < CROSS_CHANCE;
      if (doCross) crossStep();
      else rotateStep();
      lastWasCross = doCross;
      schedule(tick, doCross ? HOLD_MS : STEP_MS);
    };

    schedule(tick, 450);

    return () => {
      isDisposed = true;
      timers.forEach((id) => clearTimeout(id));
      timers.clear();
    };
  }, [size, halfDot]);

  return (
    <span
      aria-hidden="true"
      className={`dot-matrix-loader shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      {['A', 'B', 'C', 'D'].map((letter) => (
        <span
          key={letter}
          ref={(el) => {
            dotRefs.current[letter] = el;
          }}
          className="dot-matrix-dot"
          style={{ width: dotSize, height: dotSize }}
        >
          <span className="dot-matrix-blob" />
        </span>
      ))}
    </span>
  );
};

export default ThinkingDotMatrix;
