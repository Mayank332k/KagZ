const { sin, cos, abs, hypot, atan2, max, min, floor, round, PI } = Math;

const cl = (v) => max(0, min(1, v));
const ease = (k) => k * k * (3 - 2 * k);
const noise = (x, y) => {
  const n = sin(x * 12.9 + y * 78.2) * 43758.5;
  return n - floor(n);
};
const wave = (y, f, w = 1.5) => max(0, 1 - abs(y - f) / w);

const segDist = (x, y, x1, y1, x2, y2) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy || 1;
  const u = cl(((x - x1) * dx + (y - y1) * dy) / l2);
  return hypot(x - (x1 + dx * u), y - (y1 + dy * u));
};
const stroke = (x, y, x1, y1, x2, y2, w = 1.5) =>
  cl((w - segDist(x, y, x1, y1, x2, y2)) / 1.1 + 0.35);

// Plug geometry matching the NOEMA ConnectorsIcon silhouette:
// flat front face + 2 prongs, rounded body, cord at the back.
const P_BX = 5.1;
const P_TOP = -4.25;
const P_CY = -0.85;
const P_R = 5.1;
const P_PX = 2.55;
const P_TIP = -8.5;
const P_CORD = 8.5;

// Rounded body outline (front face handled separately for sockets).
const plugBody = (rx, ry) =>
  max(
    stroke(rx, ry, P_BX, P_TOP, P_BX, P_CY),
    stroke(rx, ry, -P_BX, P_TOP, -P_BX, P_CY),
    ry < P_CY - 0.2
      ? 0
      : cl((1.5 - abs(hypot(rx, ry - P_CY) - P_R)) / 1.1 + 0.32),
    stroke(rx, ry, 0, P_CY + P_R, 0, P_CORD),
  );

// Evaluates one plug at (x, y). `socket` draws the female slots instead of
// male prongs; `prongVis` fades prongs out while they are inserted.
function plugShape(x, y, cx, cy, angle, flip, socket, prongVis, scaleX = 1, scaleY = 1) {
  let dx = x - cx;
  let dy = y - cy;
  if (flip) dy = -dy;
  const c = cos(angle);
  const s = sin(angle);
  // Squash & stretch applied in the plug's local space.
  const rx = (dx * c + dy * s) / scaleX;
  const ry = (-dx * s + dy * c) / scaleY;

  if (socket) {
    return max(
      plugBody(rx, ry),
      // Front face split into 3 segments leaving 2 socket slots.
      stroke(rx, ry, -P_BX, P_TOP, -P_PX - 0.8, P_TOP),
      stroke(rx, ry, -P_PX + 0.8, P_TOP, P_PX - 0.8, P_TOP),
      stroke(rx, ry, P_PX + 0.8, P_TOP, P_BX, P_TOP),
      stroke(rx, ry, -P_PX, P_TOP, -P_PX, P_TOP + 1.5, 1.0) * 0.75,
      stroke(rx, ry, P_PX, P_TOP, P_PX, P_TOP + 1.5, 1.0) * 0.75,
    );
  }

  return max(
    plugBody(rx, ry),
    stroke(rx, ry, -P_BX, P_TOP, P_BX, P_TOP),
    stroke(rx, ry, P_PX, P_TOP, P_PX, P_TIP, 1.4) * prongVis,
    stroke(rx, ry, -P_PX, P_TOP, -P_PX, P_TIP, 1.4) * prongVis,
  );
}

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
  // Connector anime movie: upright male plug (like ConnectorsIcon) waits below
  // while an inverted female socket hovers, anticipates, dives in with smear
  // frames + speed lines, plugs in with hitstop, full flash, concentration
  // lines, impact star, shockwave + camera shake, holds with arcs, then
  // disconnects in a spark burst and loops.
  composio: (x, y, t) => {
    const CYCLE = 5.2;
    const T = ((t % CYCLE) + CYCLE) % CYCLE;
    const HOVER = 9;
    const IMPACT = 1.3;
    const OUT = 3.25;

    const liftAt = (tt) => {
      if (tt < 0.55) return HOVER + sin(tt * 3.2) * 0.55;
      if (tt < 0.82) return HOVER + 1.5 * ease((tt - 0.55) / 0.27);
      if (tt < IMPACT) {
        const k = cl((tt - 0.82) / 0.48);
        return (HOVER + 1.5) * (1 - k * k * k); // accelerating dive
      }
      if (tt < OUT) return 0;
      if (tt < 3.78) {
        const k = cl((tt - OUT) / 0.53);
        return HOVER * (1 - (1 - k) * (1 - k) * (1 - k)); // fast recoil
      }
      return HOVER + sin(tt * 3.2) * 0.55;
    };

    const diveK = cl((T - 0.82) / 0.48);
    const antK = T >= 0.55 && T < 0.82 ? ease((T - 0.55) / 0.27) : 0;
    const dt = T - IMPACT;
    const b = T - IMPACT;

    // Hitstop: 90ms of pure freeze right at contact, then a damped bounce.
    let bounce = 0;
    if (T >= IMPACT && T < OUT && b > 0.09 && b < 0.6) {
      const bb = b - 0.09;
      bounce = abs(sin(bb * 26)) * 0.7 * cl(1 - bb / 0.5);
    }
    const L = liftAt(T) + bounce;

    // Anime camera: punch-in zoom + shake on impact, small kick on disconnect.
    let zoom = 1;
    let shx = 0;
    let shy = 0;
    if (dt >= 0 && dt < 0.45) {
      const f = cl(1 - dt / 0.45);
      zoom = 1 + 0.18 * f * f;
      shx = sin(t * 190) * 1.1 * f;
      shy = cos(t * 230) * 1.1 * f;
    }
    const out = T - OUT;
    if (out >= 0 && out < 0.3) {
      const f = cl(1 - out / 0.3);
      zoom *= 1 + 0.06 * f * f;
      shx += sin(t * 150) * 0.5 * f;
      shy += cos(t * 170) * 0.5 * f;
    }
    const sx = (x - shx) / zoom;
    const sy = (y - shy) / zoom;

    // Squash & stretch: coil before dive, stretch during dive, squash on hit.
    let fScaleX = 1;
    let fScaleY = 1;
    if (antK > 0) {
      fScaleX = 1 + 0.05 * antK;
      fScaleY = 1 - 0.08 * antK;
    }
    if (T >= 0.82 && T < IMPACT) {
      const st = diveK * diveK * 0.2;
      fScaleX *= 1 - st * 0.55;
      fScaleY *= 1 + st;
    }
    let mScaleX = 1;
    let mScaleY = 1;
    if (T >= IMPACT && b > 0.09 && b < 0.45) {
      const sq = 0.16 * cl(1 - (b - 0.09) / 0.36);
      fScaleX *= 1 + sq * 0.9;
      fScaleY *= 1 - sq;
      mScaleX *= 1 + sq * 0.4;
      mScaleY *= 1 - sq * 0.45;
    }

    const maleCy = 3.0;
    const maleAngle = -0.03 + sin(t * 1.7) * 0.015;
    const femaleCy = -5.5 - L;
    const femaleAngle =
      sin(t * 2.3) * 0.07 * (1 - ease(diveK)) * (L > 0.4 ? 1 : 0);
    const prongVis = cl((L - 0.6) / 1.2);

    let v = max(
      plugShape(sx, sy, 0, maleCy, maleAngle, false, false, prongVis, mScaleX, mScaleY),
      plugShape(
        sx,
        sy,
        0,
        femaleCy,
        femaleAngle,
        true,
        true,
        0,
        fScaleX,
        fScaleY,
      ),
    );

    // Smear / afterimage frames during the dive and the recoil.
    const fastDive = T >= 0.88 && T < IMPACT;
    const fastOut = T >= OUT + 0.02 && T < OUT + 0.35;
    if (fastDive || fastOut) {
      for (let g = 1; g <= 2; g++) {
        const pL = liftAt(T - g * (fastDive ? 0.035 : 0.03));
        const ghost = plugShape(sx, sy, 0, -5.5 - pL, 0, true, true, 0);
        v = max(v, ghost * (g === 1 ? 0.34 : 0.17));
      }
    }

    // Anticipation glint just before the dive.
    if (antK > 0.2) {
      const gl = sin(t * 26) * 0.5 + 0.5;
      v = max(
        v,
        cl(1.2 - hypot(sx, sy - (femaleCy - 4.5))) * antK * gl * 0.8,
      );
    }

    // Ambient floating dust motes for cinematic depth.
    for (let i = 0; i < 3; i++) {
      const px = (noise(i, 71) - 0.5) * 28;
      const py = 20 - ((t * (3 + i) + noise(i, 73) * 40) % 40);
      v = max(v, cl(0.85 - hypot(sx - px, sy - py)) * 0.28);
    }

    // Hitstop frame: one brief full-LED flash.
    if (dt >= 0 && dt < 0.07) v = max(v, 0.92);

    // Dive speed lines flanking the falling socket.
    if (T >= 0.7 && T < 1.32) {
      const f = cl((T - 0.7) / 0.15) * cl((1.32 - T) / 0.1);
      for (let i = 0; i < 6; i++) {
        const lx = (i % 2 ? 1 : -1) * (10.5 + floor(i / 2) * 2.6);
        const ly = ((noise(i, 17) * 36 + T * 60) % 36) - 18;
        v = max(v, cl(1.9 - abs(sx - lx)) * cl(4.2 - abs(sy - ly)) * 0.65 * f);
      }
    }

    // Impact burst: shockwave ring, focus lines, impact star, rays, sparks.
    if (dt >= 0 && dt < 0.62) {
      const f = cl(1 - dt / 0.62);
      const jy = -1.5;
      const px = sx;
      const py = sy - jy;
      const rad = hypot(px, py);
      const r = 2 + dt * 26;
      v = max(
        v,
        cl(1.4 - abs(rad - r)) * f,
        cl(3.2 - rad) * cl(1 - dt / 0.2),
      );

      // Anime concentration lines radiating around the impact zone.
      if (rad > 11.5 && dt < 0.32) {
        const ang = atan2(py, px);
        const stripe = abs(sin(ang * 8 + floor(dt * 24) * 0.7));
        if (stripe > 0.93) {
          v = max(
            v,
            cl((rad - 11.5) / 2) * cl(1 - dt / 0.32) * 0.85,
          );
        }
      }

      // 4-point impact star flash.
      if (dt < 0.22) {
        const f2 = cl(1 - dt / 0.22);
        const ax = abs(px);
        const ay = abs(py);
        const d1 = abs(px - py) * 0.707;
        const d2 = abs(px + py) * 0.707;
        v = max(
          v,
          cl(1.4 - ax) * cl(17 - ay) * f2,
          cl(1.4 - ay) * cl(14 - ax) * f2,
          cl(1.1 - d1) * cl(11 - d2) * f2 * 0.72,
          cl(1.1 - d2) * cl(11 - d1) * f2 * 0.72,
        );
      }

      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 2 * PI + noise(i, 4) * 0.4;
        const ca = cos(a);
        const sa = sin(a);
        const along = px * ca + py * sa;
        const perp = abs(-px * sa + py * ca);
        const r0 = 2.5 + dt * 18;
        const r1 = r0 + 4 + noise(i, 8) * 3;
        if (along > r0 && along < r1) {
          v = max(v, cl(1.1 - perp) * f);
        }
      }
      for (let i = 0; i < 9; i++) {
        const a = noise(i, 41) * 2 * PI;
        const d = 1.5 + dt * (14 + noise(i, 43) * 12);
        const px2 = cos(a) * d;
        const py2 = jy + sin(a) * d + dt * dt * 8;
        v = max(v, cl(1.3 - hypot(sx - px2, sy - py2)) * f);
      }
    }

    // Connected: breathing contact glow + flickering lightning arcs.
    if (T >= IMPACT && T < OUT) {
      const pulse = 0.5 + 0.5 * sin(t * 9);
      v = max(v, cl(1.7 - hypot(sx, sy + 0.5)) * (0.35 + 0.4 * pulse));
      if (sin(t * 23) > 0.25) {
        for (let i = 0; i < 4; i++) {
          const px2 = (noise(i, 61) - 0.5) * 13;
          if (abs(px2) < 3.6) continue;
          const py2 = -0.5 + (noise(i, 67) - 0.5) * 8;
          v = max(
            v,
            cl(1.15 - hypot(sx - px2, sy - py2)) *
              (0.45 + 0.45 * sin(t * 31 + i * 1.7)),
          );
        }
      }
    }

    // Disconnect burst: recoil ring + flying sparks.
    if (out >= 0 && out < 0.55) {
      const f = cl(1 - out / 0.55);
      if (out < 0.4) {
        const r = 1.5 + out * 22;
        v = max(v, cl(1.2 - abs(hypot(sx, sy + 1.5) - r)) * cl(1 - out / 0.4) * 0.75);
      }
      for (let i = 0; i < 8; i++) {
        const a = noise(i, 53) * 2 * PI;
        const d = 1.2 + out * (8 + noise(i, 59) * 10);
        const px2 = cos(a) * d;
        const py2 = -1.5 - out * 4 + sin(a) * d;
        v = max(v, cl(1.4 - hypot(sx - px2, sy - py2)) * f * 0.95);
      }
    }

    return v;
  },
};
