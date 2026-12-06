import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";

// Base 2x2 square coordinates (19x19 canvas, 4.5px dots)
const SQUARE_POINTS = [
  [2, 2],       // 0: Top-Left
  [12.5, 2],    // 1: Top-Right
  [2, 12.5],    // 2: Bottom-Left
  [12.5, 12.5], // 3: Bottom-Right
];

// Exact 16 allowed 2x2 permutations
const ALLOWED_STATES = [
  [1, 2, 3, 4],
  [1, 2, 4, 3],
  [1, 3, 2, 4],
  [1, 3, 4, 2],
  [2, 1, 3, 4],
  [2, 1, 4, 3],
  [3, 1, 2, 4],
  [3, 1, 4, 2],
  [1, 4, 2, 3],
  [1, 4, 3, 2],
  [4, 1, 2, 3],
  [4, 1, 3, 2],
  [2, 3, 1, 4],
  [2, 3, 4, 1],
  [3, 2, 1, 4],
  [3, 2, 4, 1],
];

// Each triangular formation merges 2 adjacent dots into a single apex dot
// while the other 2 dots stay at their corners -> 3 visible dots forming ▲ ▼ ▶ ◀
const TRIANGLE_MOVES = [
  {
    name: "up", // ▲ (top 2 merge to top-center)
    move: [0, 1],
    apex: [7.25, 1.5],
  },
  {
    name: "down", // ▼ (bottom 2 merge to bottom-center)
    move: [2, 3],
    apex: [7.25, 13],
  },
  {
    name: "right", // ▶ (right 2 merge to right-center)
    move: [1, 3],
    apex: [13, 7.25],
  },
  {
    name: "left", // ◀ (left 2 merge to left-center)
    move: [0, 2],
    apex: [1.5, 7.25],
  },
];

const DOT_SIZE = 4.5;
const DOT_OPACITIES = {
  1: 0.55,
  2: 0.72,
  3: 0.86,
  4: 1,
};

const getDotStates = (perm, triangleIndex) => {
  if (triangleIndex === -1) {
    return [1, 2, 3, 4].map((dotId) => {
      const slot = perm.indexOf(dotId);
      const [x, y] = SQUARE_POINTS[slot];
      return { x, y, opacity: DOT_OPACITIES[dotId], scale: 1 };
    });
  }
  const tri = TRIANGLE_MOVES[triangleIndex];
  return [1, 2, 3, 4].map((dotId) => {
    const slot = perm.indexOf(dotId);
    if (slot === tri.move[0]) {
      return { x: tri.apex[0], y: tri.apex[1], opacity: 0.95, scale: 1 };
    }
    if (slot === tri.move[1]) {
      return { x: tri.apex[0], y: tri.apex[1], opacity: 0, scale: 0.7 };
    }
    const [x, y] = SQUARE_POINTS[slot];
    return { x, y, opacity: DOT_OPACITIES[dotId], scale: 1 };
  });
};

/**
 * 2x2 Solving Cube loader:
 * - 80% of moves: normal 2-dot swap between the 16 allowed 2x2 states
 * - 20% of moves (~1 in 5): 2 dots merge into a single apex dot (3-dot triangle), then split back
 */
const SolvingCube = ({ triggerKey }) => {
  const [state, setState] = useState(() => ({
    permIndex: Math.floor(Math.random() * ALLOWED_STATES.length),
    prevPermIndex: -1,
    triangleIndex: -1, // -1 = square, 0..3 = triangle formation
    lastTriangleIndex: -1,
  }));

  const advanceMove = () => {
    setState((prev) => {
      // If currently in a 3-dot triangle, split back to 2x2 square
      if (prev.triangleIndex !== -1) {
        return {
          ...prev,
          triangleIndex: -1,
        };
      }

      // 20% chance (~1 in 5 moves) to merge 2 dots into a 3-dot triangle
      if (Math.random() < 0.2) {
        let nextTri = Math.floor(Math.random() * TRIANGLE_MOVES.length);
        if (nextTri === prev.lastTriangleIndex) {
          nextTri = (nextTri + 1 + Math.floor(Math.random() * (TRIANGLE_MOVES.length - 1))) % TRIANGLE_MOVES.length;
        }
        return {
          ...prev,
          triangleIndex: nextTri,
          lastTriangleIndex: nextTri,
        };
      }

      // 80% chance: pick any random state from the 16 ALLOWED_STATES
      let nextPermIndex = Math.floor(Math.random() * ALLOWED_STATES.length);
      if (nextPermIndex === prev.permIndex) {
        nextPermIndex =
          (prev.permIndex + 1 + Math.floor(Math.random() * (ALLOWED_STATES.length - 1))) %
          ALLOWED_STATES.length;
      }
      return {
        ...prev,
        permIndex: nextPermIndex,
        prevPermIndex: prev.permIndex,
      };
    });
  };

  useEffect(() => {
    advanceMove();
  }, [triggerKey]);

  useEffect(() => {
    let timeoutId;
    const scheduleNext = () => {
      const delay = 1000 + Math.floor(Math.random() * 2001);
      timeoutId = setTimeout(() => {
        advanceMove();
        scheduleNext();
      }, delay);
    };
    scheduleNext();
    return () => clearTimeout(timeoutId);
  }, []);

  const dotStates = getDotStates(ALLOWED_STATES[state.permIndex], state.triangleIndex);

  return (
    <span
      className="relative inline-block w-[19px] h-[19px] shrink-0 text-[#6e6d68] dark:text-[#a09d96]"
      aria-hidden="true"
    >
      {[1, 2, 3, 4].map((dotId, idx) => {
        const { x, y, opacity, scale } = dotStates[idx];
        return (
          <motion.span
            key={dotId}
            className="absolute rounded-full bg-current"
            style={{
              width: DOT_SIZE,
              height: DOT_SIZE,
              top: 0,
              left: 0,
            }}
            animate={{ x, y, opacity, scale }}
            transition={{
              type: "spring",
              stiffness: 340,
              damping: 24,
              mass: 0.7,
            }}
          />
        );
      })}
    </span>
  );
};

export default SolvingCube;
