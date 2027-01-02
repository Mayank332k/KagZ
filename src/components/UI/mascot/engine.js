import { KagzStates } from "./states";

// 21x21 pixel grid rendered as crisp LED blocks (4x4 cell, 2x2 lit square).
const N = 21;
const C = (N - 1) / 2;
const PX = 4;
const W = N * PX;
// Map 21x21 grid coordinates into states.js's original ~[-23, 23] space.
const COORD_SCALE = 2.1;
// Crossfade duration between states (ms). Snapshot of the current frame is
// blended into the new state so every transition is smooth.
const TRANSITION_MS = 420;
const FRAME_MS = 1000 / 30;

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
  connector: "composio",
  connectors: "composio",
  connect: "composio",
  disconnect: "composio",
  plug: "composio",
  plugin: "composio",
};

const easeOutCubic = (k) => 1 - Math.pow(1 - k, 3);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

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

  const cur = new Float32Array(N * N);
  const from = new Float32Array(N * N);
  const still =
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  canvas.width = W;
  canvas.height = W;
  g.imageSmoothingEnabled = false;

  let state = "idle";
  let since = performance.now();
  let transStart = -Infinity;
  let back = null;
  let timer = 0;
  let raf = 0;
  let last = 0;
  let color = opt.color || "255,255,255";

  function paint(now, forcedK) {
    const k =
      forcedK != null
        ? forcedK
        : transStart < 0
          ? 1
          : easeOutCubic(clamp01((now - transStart) / TRANSITION_MS));

    const t = Math.max(0, now - since) / 1000;
    const f = KagzStates[state];
    const tick = Math.floor(now / 140);

    g.clearRect(0, 0, W, W);

    for (let j = 0; j < N; j++) {
      const h = Math.abs(Math.sin(j * 91.7 + tick * 13.3) * 43758.5) % 1;
      const slip = !still && h > 0.975 ? (h > 0.988 ? 2 : -2) : 0;

      for (let i = 0; i < N; i++) {
        const idx = j * N + i;
        const dist = Math.hypot(i - C, j - C);
        const fade = Math.max(0, Math.min(1, (C + 0.6 - dist) / 3.2));
        if (!fade) {
          cur[idx] = 0;
          continue;
        }

        const sx = (i - C) * COORD_SCALE - slip;
        const sy = (j - C) * COORD_SCALE;
        // Sample slight neighborhood so thin lines stay crisp on the grid.
        const v0 = f(sx, sy, t);
        const v1 = f(sx + 0.75, sy, t);
        const v2 = f(sx - 0.75, sy, t);
        const v3 = f(sx, sy + 0.75, t);
        const v4 = f(sx, sy - 0.75, t);
        const v = Math.max(
          0,
          Math.min(1, v0 * 0.7 + Math.max(v1, v2, v3, v4) * 0.35),
        );

        const b = from[idx] + (v - from[idx]) * k;
        cur[idx] = b;

        const alpha = (0.1 + 0.9 * b) * fade;
        if (alpha < 0.02) continue;

        // Crisp integer-aligned LED pixel block — no blur, no halo.
        g.fillStyle = `rgba(${color},${alpha})`;
        g.fillRect(i * PX + 1, j * PX + 1, 2, 2);
      }
    }
  }

  function setColor(rgb) {
    color = rgb;
    if (still) paint(since + 1500, 1);
  }

  function captureTransition() {
    from.set(cur);
    transStart = performance.now();
  }

  function set(name) {
    const n = ALIAS[name] || name;
    if (!KagzStates[n]) return false;
    canvas.setAttribute("aria-label", "Kagz is " + n.replace("_", " "));
    if (n === state) return true;

    const hadShout = timer !== 0;
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    back = null;
    captureTransition();
    state = n;
    since = performance.now();

    if (still) {
      last = 0;
      paint(since + 1500, 1);
    } else if (hadShout && n !== "angry") {
      opt.onStateChange?.(n);
    }
    return true;
  }

  function shout() {
    const prev = state === "angry" && back ? back : state;
    if (state !== "angry") set("angry");
    back = prev;
    opt.onStateChange?.("angry");
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = 0;
      const target = back || prev;
      back = null;
      set(target);
      opt.onStateChange?.(target);
    }, 1300);
  }

  function draw(now) {
    if (still) return;
    raf = requestAnimationFrame(draw);
    if (now - last < FRAME_MS) return;
    last = now;
    paint(now);
  }

  const onVisibilityChange = () => {
    if (still) return;
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else if (!raf) {
      last = 0;
      raf = requestAnimationFrame(draw);
    }
  };

  const handleClick = () => shout();
  if (opt.tapToShout !== false) {
    canvas.addEventListener("click", handleClick);
  }
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  set(opt.state || "idle");
  if (!still && !(typeof document !== "undefined" && document.hidden)) {
    draw(performance.now());
  }

  return {
    set,
    shout,
    setColor,
    destroy() {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      canvas.removeEventListener("click", handleClick);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibilityChange);
      }
    },
  };
}
