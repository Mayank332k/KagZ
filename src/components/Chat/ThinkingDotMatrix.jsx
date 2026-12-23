import { useEffect, useRef } from 'react';

// 2x2 depth-scaled cells for existing rotate + cross phase
const GRID_CELLS = [
  { x: 0.24, y: 0.24, scale: 0.72, opacity: 0.55 }, // far (top-left)
  { x: 0.76, y: 0.24, scale: 0.94, opacity: 0.8 },  // mid-back (top-right)
  { x: 0.76, y: 0.76, scale: 1.2,  opacity: 1 },    // near (bottom-right)
  { x: 0.24, y: 0.76, scale: 0.98, opacity: 0.85 }, // mid-front (bottom-left)
];

// Choreographed formations from the recording: line -> triangle -> line -> merge -> split
const LINE_LEFT_RIGHT = {
  A: { x: 0.16, y: 0.5, scale: 0.95, opacity: 0.9 },
  B: { x: 0.5,  y: 0.5, scale: 0.78, opacity: 0.75 },
  C: { x: 0.5,  y: 0.5, scale: 0.78, opacity: 0.75 },
  D: { x: 0.84, y: 0.5, scale: 1.15, opacity: 1 },
};

const LINE_PULSE = {
  A: { x: 0.18, y: 0.5, scale: 1.12, opacity: 1 },
  B: { x: 0.5,  y: 0.5, scale: 0.92, opacity: 0.88 },
  C: { x: 0.5,  y: 0.5, scale: 0.92, opacity: 0.88 },
  D: { x: 0.82, y: 0.5, scale: 0.76, opacity: 0.72 },
};

const TRIANGLE_FORM = {
  A: { x: 0.22, y: 0.28, scale: 0.82, opacity: 0.72 },
  B: { x: 0.78, y: 0.28, scale: 0.96, opacity: 0.88 },
  C: { x: 0.5,  y: 0.76, scale: 1.18, opacity: 1 },
  D: { x: 0.5,  y: 0.76, scale: 1.18, opacity: 1 },
};

const MERGED_CENTER = {
  A: { x: 0.5, y: 0.5, scale: 1.2, opacity: 1 },
  B: { x: 0.5, y: 0.5, scale: 1.2, opacity: 1 },
  C: { x: 0.5, y: 0.5, scale: 1.2, opacity: 1 },
  D: { x: 0.5, y: 0.5, scale: 1.2, opacity: 1 },
};

const ORDER = ['A', 'B', 'D', 'C'];
const DUR = { A: 0.46, B: 0.52, C: 0.48, D: 0.55 };
const DELAY = { A: 0, B: 0.05, C: 0.02, D: 0.08 };
const VARIANTS = ['', 'dot-v-pop', 'dot-v-fade', 'dot-v-spin'];

const ThinkingDotMatrix = ({ size = 18, className = '' }) => {
  const dotRefs = useRef({ A: null, B: null, C: null, D: null });
  const dotSize = Math.max(3, Math.round(size * 0.22));
  const halfDot = dotSize / 2;

  useEffect(() => {
    const timers = new Set();
    const pos = { A: 0, B: 1, D: 2, C: 3 };
    let isDisposed = false;

    const schedule = (fn, ms) => {
      const id = setTimeout(() => {
        timers.delete(id);
        if (!isDisposed) fn();
      }, ms);
      timers.add(id);
    };

    const setDotPose = (letter, pose) => {
      const el = dotRefs.current[letter];
      if (!el) return;
      el.style.transform = `translate(${pose.x * size - halfDot}px, ${pose.y * size - halfDot}px) scale(${pose.scale})`;
      el.style.opacity = String(pose.opacity);
    };

    const applyVariant = (el) => {
      if (!el) return;
      const variant = VARIANTS[Math.floor(Math.random() * VARIANTS.length)];
      el.classList.remove('dot-v-pop', 'dot-v-fade', 'dot-v-spin');
      void el.offsetWidth;
      if (variant) el.classList.add(variant);
    };

    const applyFormation = (formation, withStagger = true) => {
      ORDER.forEach((letter) => {
        const delayMs = withStagger ? DELAY[letter] * 1000 : 0;
        schedule(() => setDotPose(letter, formation[letter]), delayMs);
      });
    };

    const moveGridDot = (letter, toCell) => {
      schedule(() => {
        applyVariant(dotRefs.current[letter]);
        setDotPose(letter, GRID_CELLS[toCell]);
        pos[letter] = toCell;
      }, DELAY[letter] * 1000);
    };

    const rotateGridStep = () => {
      ORDER.forEach((letter) => moveGridDot(letter, (pos[letter] + 1) % 4));
    };

    const crossGridStep = () => {
      moveGridDot('A', pos.D);
      moveGridDot('D', pos.A);
      moveGridDot('B', pos.C);
      moveGridDot('C', pos.B);
    };

    ORDER.forEach((letter, i) => {
      const el = dotRefs.current[letter];
      if (el) {
        el.style.setProperty('--d', `${DUR[letter]}s`);
        setDotPose(letter, GRID_CELLS[i]);
      }
    });

    // Sequential cycle:
    // 1. Existing 2x2 rotate + diagonal cross
    // 2. Collapse into horizontal 3-dot line + pulse
    // 3. Expand into inverted triangle -> back to horizontal line
    // 4. Pull inward & merge into single dot -> split back to line -> back to 2x2 grid
    const sequence = [
      { run: () => rotateGridStep(), wait: 460 },
      { run: () => crossGridStep(), wait: 520 },
      { run: () => rotateGridStep(), wait: 460 },
      { run: () => applyFormation(LINE_LEFT_RIGHT), wait: 480 },
      { run: () => applyFormation(LINE_PULSE), wait: 440 },
      { run: () => applyFormation(TRIANGLE_FORM), wait: 520 },
      { run: () => applyFormation(LINE_LEFT_RIGHT), wait: 460 },
      { run: () => applyFormation(MERGED_CENTER, false), wait: 380 },
      { run: () => applyFormation(LINE_PULSE), wait: 480 },
      {
        run: () => {
          ORDER.forEach((letter, i) => {
            pos[letter] = i;
            moveGridDot(letter, i);
          });
        },
        wait: 500,
      },
    ];

    let stepIdx = 0;
    const runNext = () => {
      const current = sequence[stepIdx];
      current.run();
      stepIdx = (stepIdx + 1) % sequence.length;
      schedule(runNext, current.wait);
    };

    schedule(runNext, 60);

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
