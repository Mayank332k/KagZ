import { KagzStates } from "./states";

// 21x21 chunky LED grid so every individual dot/glyph reads crisply at 70-80px.
const N = 21;
const C = (N - 1) / 2;
const S = 20;
const W = N * S;
// Map 21x21 grid coordinates into states.js's original ~[-23, 23] space.
const COORD_SCALE = 2.1;

const ALIAS = {
  thought: "thinking",
  research_start: "research",
  research_update: "research",
  chunk: "content",
  searching: "search",
  working: "state",
  remembering: "memory_saved",
  happy: "done",
  confused: "error",
};

export function createKagzMascot(canvas, opt = {}) {
  const g = canvas.getContext("2d");
  if (!g) {
    return {
      set: () => false,
      shout: () => {},
      setColor: () => {},
      destroy: () => {},
    };
  }

  const buf = new Float32Array(N * N);
  const still =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  canvas.width = W;
  canvas.height = W;

  let state = "idle";
  let since = performance.now();
  let back = null;
  let timer = 0;
  let raf = 0;
  let last = 0;
  let color = opt.color || "255,255,255";

  function setColor(rgb) {
    color = rgb;
  }

  function set(name) {
    const n = ALIAS[name] || name;
    if (!KagzStates[n]) return false;
    clearTimeout(timer);
    back = null;
    if (n !== state) {
      state = n;
      since = performance.now();
    }
    canvas.setAttribute("aria-label", "Kagz is " + n.replace("_", " "));
    if (still) {
      last = 0;
      draw(since + 1500);
    }
    return true;
  }

  function shout() {
    const prev = back || state;
    set("angry");
    back = prev;
    opt.onStateChange?.("angry");
    timer = setTimeout(() => {
      set(prev);
      opt.onStateChange?.(prev);
    }, 1300);
  }

  function draw(now) {
    if (!still) raf = requestAnimationFrame(draw);
    if (!still && now - last < 55) return;
    last = now;

    const t = Math.max(0, now - since) / 1000;
    const f = KagzStates[state];
    const tick = Math.floor(now / 140);

    g.clearRect(0, 0, W, W);

    for (let j = 0; j < N; j++) {
      const h = Math.abs(Math.sin(j * 91.7 + tick * 13.3) * 43758.5) % 1;
      const slip = !still && h > 0.975 ? (h > 0.988 ? 2 : -2) : 0;

      for (let i = 0; i < N; i++) {
        const dist = Math.hypot(i - C, j - C);
        const fade = Math.max(0, Math.min(1, (C + 0.6 - dist) / 3.2));
        if (!fade) continue;

        const sx = (i - C) * COORD_SCALE - slip;
        const sy = (j - C) * COORD_SCALE;
        // Sample slight neighborhood so thin lines stay crisp on the chunky 21x21 grid.
        const v0 = f(sx, sy, t);
        const v1 = f(sx + 0.75, sy, t);
        const v2 = f(sx - 0.75, sy, t);
        const v3 = f(sx, sy + 0.75, t);
        const v4 = f(sx, sy - 0.75, t);
        const v = Math.max(
          0,
          Math.min(1, v0 * 0.7 + Math.max(v1, v2, v3, v4) * 0.35),
        );

        const k = j * N + i;
        const lag = ((i * 7 + j * 13) % 10) / 10;
        buf[k] = still
          ? v
          : v > buf[k]
            ? buf[k] + (v - buf[k]) * (0.45 + 0.55 * lag)
            : Math.max(v, buf[k] * (0.5 + 0.35 * lag));

        const b = buf[k];
        const alpha = (0.1 + 0.9 * b) * fade;
        const radius = S * (0.28 + 0.14 * b);
        const cx = i * S + S / 2;
        const cy = j * S + S / 2;

        // Subtle phosphor bloom on bright lit dots (matches LED matrix reference).
        if (b > 0.32) {
          g.shadowColor = `rgba(${color},${Math.min(0.85, b * fade * 0.8)})`;
          g.shadowBlur = S * 0.9 * b;
        } else {
          g.shadowBlur = 0;
        }

        g.fillStyle = `rgba(${color},${alpha})`;
        g.beginPath();
        g.arc(cx, cy, radius, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.shadowBlur = 0;
  }

  const handleClick = () => shout();
  if (opt.tapToShout !== false) {
    canvas.addEventListener("click", handleClick);
  }

  set(opt.state || "idle");
  if (!still) draw(performance.now());

  return {
    set,
    shout,
    setColor,
    destroy() {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      canvas.removeEventListener("click", handleClick);
    },
  };
}
