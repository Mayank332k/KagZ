const { sin, cos, abs, hypot, atan2, max, min, floor, round, PI } = Math;

const cl = (v) => max(0, min(1, v));
const ease = (k) => k * k * (3 - 2 * k);
const noise = (x, y) => {
  const n = sin(x * 12.9 + y * 78.2) * 43758.5;
  return n - floor(n);
};
const wave = (y, f, w = 1.5) => max(0, 1 - abs(y - f) / w);

function sample(...paths) {
  const out = [];
  for (const p of paths) {
    for (let i = 1; i < p.length; i++) {
      const [a, b] = p[i - 1];
      const [c, d] = p[i];
      const n = max(1, round(hypot(c - a, d - b) / 1.7));
      for (let k = 0; k <= n; k++) {
        out.push([a + ((c - a) * k) / n, b + ((d - b) * k) / n]);
      }
    }
  }
  return out;
}

function swarm(x, y, t, pts, cycle = 99) {
  const T = t % cycle;
  let v = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = noise(i, 3);
    const b = noise(i, 7);
    const ang = a * 2 * PI + t * (1.5 + b * 3) * (i % 2 ? 1 : -1);
    const rad = 5 + b * 13;
    const k =
      ease(cl((T - a * 0.5) / 0.8)) *
      (1 - ease(cl((T - cycle + 0.6 - b * 0.2) / 0.4)));
    const px = cos(ang) * rad * (1 - k) + pts[i][0] * k;
    const py = sin(ang) * rad * (1 - k) + pts[i][1] * k;
    const d = hypot(x - px, y - py);
    if (d < 1.4) v = max(v, (1.4 - d) * (0.7 + 0.5 * k));
  }
  return cl(v);
}

const circle = (r, n = 20) =>
  Array.from({ length: n + 1 }, (_, i) => [
    cos((i * 2 * PI) / n) * r,
    sin((i * 2 * PI) / n) * r,
  ]);

const Q = sample([
  [-6, -7],
  [-3, -11],
  [3, -11],
  [6, -7],
  [5, -3],
  [0, 0],
  [0, 4],
]).concat([
  [0, 9],
  [1, 9],
  [0, 10],
  [1, 10],
]);
const LENS = sample(circle(7), [
  [5, 5],
  [11, 11],
]);
const TICK = sample([
  [-10, 0],
  [-3, 7],
  [11, -7],
]);
const CROSS = sample(
  [
    [-8, -8],
    [8, 8],
  ],
  [
    [8, -8],
    [-8, 8],
  ],
);
const BANG = sample(
  [
    [-1, -11],
    [-1, 3],
  ],
  [
    [1, -11],
    [1, 3],
  ],
).concat([
  [-1, 8],
  [1, 8],
  [-1, 10],
  [1, 10],
]);
const TOOL = sample(circle(9), circle(3, 10));
const DOC = sample(
  [
    [-7, -10],
    [7, -10],
    [7, 10],
    [-7, 10],
    [-7, -10],
  ],
  [
    [-4, -5],
    [4, -5],
  ],
  [
    [-4, 0],
    [4, 0],
  ],
  [
    [-4, 5],
    [1, 5],
  ],
);
const CORE = sample(circle(3, 10), [
  [-1, 0],
  [1, 0],
]);
const TRACE = [
  [10, 85],
  [22, 72],
  [48, 72],
  [75, 58],
  [100, 32],
  [140, 32],
  [165, 58],
  [180, 72],
  [205, 85],
  [270, 85],
  [285, 72],
  [310, 72],
  [325, 85],
  [350, 85],
  [365, 98],
  [375, 85],
  [400, 85],
  [430, 98],
  [445, 111],
  [490, 111],
  [520, 98],
  [550, 98],
  [575, 85],
  [690, 85],
  [700, 85],
];

function trace(px) {
  px = ((px % 690) + 690) % 690 + 10;
  let i = 1;
  while (i < TRACE.length - 1 && TRACE[i][0] < px) i++;
  const a = TRACE[i - 1];
  const b = TRACE[i];
  return (a[1] + (b[1] - a[1]) * cl((px - a[0]) / (b[0] - a[0])) - 78) / 13;
}

const search = (x, y, t) => {
  const ox = sin(t * 1.7) * 5 - 2;
  const oy = sin(t * 2.9) * 3 - 2;
  const X = x - ox;
  const Y = y - oy;
  const inside = hypot(X, Y) < 6;
  return max(swarm(X, Y, t, LENS), noise(x, y) > 0.86 ? (inside ? 1 : 0.22) : 0);
};

export const KagzStates = {
  idle: (x, y, t) =>
    max(
      ...[0, 1, 2, 3, 4].map(
        (i) =>
          cl(
            1.5 -
              hypot(
                x - sin(t * (0.5 + i * 0.13) + i * 2) * 11,
                y - cos(t * (0.7 + i * 0.09) + i * 4) * 9,
              ),
          ) * 0.7,
      ),
    ),
  sleeping: (x, y, t) =>
    (0.2 + 0.25 * sin(t * 1.2)) *
    max(cl(2 - hypot(x + 3, y)), cl(2 - hypot(x - 3, y))),
  thinking: (x, y, t) =>
    max(
      ...[0, 1, 2].map((i) => {
        const a = t * (1.4 + i * 0.5) + i * 2.1;
        const r = 5 + i * 4 + sin(t * 2 + i) * 2;
        return max(
          cl(2.4 - hypot(x - cos(a) * r, y - sin(a) * r)),
          0.5 *
            cl(1.2 - abs(hypot(x, y) - r)) *
            (sin(atan2(y, x) - a) > 0.6 ? 1 : 0),
        );
      }),
    ),
  tool_start: (x, y, t) =>
    max(
      swarm(x, y, t, TOOL),
      abs(x - (((t * 22) % 44) - 22)) < 1.5 && abs(y) < 12 ? 0.7 : 0,
    ),
  tool_end: (x, y, t) =>
    max(
      swarm(x, y, t, CORE, 1.6),
      wave(hypot(x, y), (t % 1.6) * 20, 2) * cl(1.4 - (t % 1.6)),
    ),
  search,
  sources: (x, y, t) => swarm(x, y, t, DOC, 2.8),
  research: (x, y, t) =>
    t % 6 < 3 ? search(x, y, t % 3) : swarm(x, y, t % 3, DOC),
  content: (x, y, t) => {
    const a = 0.85 + 0.25 * sin(t * 3 + x * 0.15);
    return max(
      wave(y, trace((x + 23 + t * 11) * 13) * a, 1.25),
      0.4 * wave(y, trace((x + 21 + t * 11) * 13) * a, 1.3),
    );
  },
  ask_user: (x, y, t) => swarm(x, y, t, Q, 3.4),
  tasks_updated: (x, y, t) => swarm(x, y, t, TICK, 2.4),
  memory_saved: (x, y, t) => swarm(x, y, t, CORE, 2),
  context_status: (x, y, t) => {
    const s = sin(t * 2.4) * 13;
    const text = abs(y) <= 8 && (y + 8) % 4 === 0 && abs(x) < 13 ? 0.3 : 0;
    return abs(x - s) < 2.5 && abs(y) <= 10 ? (text ? 1 : 0.18) : text;
  },
  state: (x, y, t) => wave(y, sin(x * 0.3 - t * 4) * 3.5),
  done: (x, y, t) => {
    const r = hypot(x, y);
    const phase1 = (t * 14) % 28;
    const phase2 = (t * 14 + 14) % 28;
    const w1 = wave(r, phase1, 2.2) * cl(1.25 - phase1 / 22);
    const w2 = wave(r, phase2, 2.0) * cl(1.25 - phase2 / 22) * 0.72;
    const drop = cl(1.8 - r) * max(0, 1 - t * 2.2);
    return cl(max(w1, w2, drop));
  },
  error: (x, y, t) =>
    swarm(
      x + (noise(floor(y / 3), floor(t * 10)) > 0.75 ? 3 : 0),
      y,
      t,
      CROSS,
      2.2,
    ),
  angry: (x, y, t) =>
    max(
      swarm(x + (floor(t * 14) % 2 ? 1 : -1), y, t + 0.5, BANG),
      noise(x, y + floor(t * 14)) > 0.94 ? 0.7 : 0,
    ),
};
