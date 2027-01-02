import React, { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useTheme } from "next-themes";
import { createKagzMascot } from "./mascot/engine";

const MASCOT_STORAGE_KEY = "kagz-mascot-enabled";

const MASCOT_LABELS = {
  idle: "Ready",
  sleeping: "Sleeping",
  thinking: "Thinking",
  tool_start: "Using a tool",
  tool_end: "Tool finished",
  search: "Searching",
  sources: "Reading sources",
  research: "Researching",
  content: "Writing",
  ask_user: "Your turn",
  tasks_updated: "Updating tasks",
  memory_saved: "Saved to memory",
  context_status: "Reading notes",
  composio: "Connecting",
  state: "Working",
  done: "Done",
  error: "Error",
  angry: "Hey!",
};

const IDLE_SLEEP_MS = 60000;

const readMascotEnabled = () => {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(MASCOT_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
};

const KagzMascot = ({ state = "idle", inline = false, size }) => {
  const { resolvedTheme } = useTheme();
  const [enabled, setEnabled] = useState(readMascotEnabled);
  const [isSleeping, setIsSleeping] = useState(false);
  const [overrideState, setOverrideState] = useState(null);

  const canvasRef = useRef(null);
  const instanceRef = useRef(null);
  const prevStateRef = useRef(state);

  const isDark = resolvedTheme === "dark";

  useEffect(() => {
    if (inline) return undefined;
    const onToggle = (e) => {
      if (typeof e?.detail === "boolean") {
        setEnabled(e.detail);
      } else {
        setEnabled(readMascotEnabled());
      }
    };
    const onStorage = (e) => {
      if (e.key === MASCOT_STORAGE_KEY) {
        setEnabled(e.newValue !== "false");
      }
    };
    window.addEventListener("kagz:mascot-toggle", onToggle);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("kagz:mascot-toggle", onToggle);
      window.removeEventListener("storage", onStorage);
    };
  }, [inline]);

  useEffect(() => {
    if (inline || !enabled) {
      setIsSleeping(false);
      prevStateRef.current = state;
      return undefined;
    }

    if (state !== "idle") {
      setIsSleeping(false);
      prevStateRef.current = state;
      return undefined;
    }

    const prev = prevStateRef.current;
    prevStateRef.current = state;
    if (prev === "done" || prev === "error") {
      setIsSleeping(true);
      return undefined;
    }

    const timer = setTimeout(() => setIsSleeping(true), IDLE_SLEEP_MS);
    return () => clearTimeout(timer);
  }, [inline, enabled, state]);

  const effectiveState =
    overrideState ||
    (state !== "idle" ? state : isSleeping ? "sleeping" : "idle");

  useEffect(() => {
    if (!inline && !enabled) {
      instanceRef.current?.destroy();
      instanceRef.current = null;
      return undefined;
    }
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const instance = createKagzMascot(canvas, {
      state: effectiveState,
      color: isDark ? "255,255,255" : "24,24,23",
      tapToShout: true,
      onStateChange: (next) => {
        if (next === "angry") {
          setOverrideState("angry");
        } else {
          setOverrideState(null);
        }
      },
    });
    instanceRef.current = instance;

    return () => {
      instance.destroy();
      instanceRef.current = null;
    };
    // Only recreate when enabled/inline toggles; state & color update in place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inline, enabled]);

  useEffect(() => {
    instanceRef.current?.setColor(isDark ? "255,255,255" : "24,24,23");
  }, [isDark]);

  useEffect(() => {
    instanceRef.current?.set(effectiveState);
  }, [effectiveState]);

  if (!inline && !enabled) return null;

  const label = MASCOT_LABELS[effectiveState] || "Ready";

  if (inline) {
    const px = size || 84;
    return (
      <canvas
        ref={canvasRef}
        role="img"
        style={{ width: px, height: px, imageRendering: "pixelated" }}
        className="block cursor-pointer select-none shrink-0"
      />
    );
  }

  return (
    <div className="pointer-events-none fixed md:absolute top-[calc(10px+env(safe-area-inset-top,0px))] md:top-2.5 left-1/2 -translate-x-1/2 z-50 select-none">
      <motion.div
        animate={{ scale: effectiveState === "sleeping" ? 0.76 : 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        style={{ transformOrigin: "top center" }}
        className="flex flex-col items-center"
      >
        <canvas
          ref={canvasRef}
          role="img"
          onClick={() => setIsSleeping(false)}
          style={{ imageRendering: "pixelated" }}
          className="pointer-events-auto w-[84px] h-[84px] block cursor-pointer touch-manipulation"
        />

        <div
          className={`-mt-2 relative z-10 px-2.5 py-[2px] rounded-full border-0 shadow-[0_2px_8px_rgba(0,0,0,0.18)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4)] transition-colors duration-150 ${
            effectiveState === "angry"
              ? "bg-[#e3242b] text-white"
              : "bg-[#181817] dark:bg-[#242426] text-[#f2f0ec]"
          }`}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={label}
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -2 }}
              transition={{ duration: 0.14, ease: "easeOut" }}
              className="block text-[11px] font-medium leading-[1.3] tracking-[-0.01em] whitespace-nowrap"
            >
              {label}
            </motion.span>
          </AnimatePresence>
        </div>
      </motion.div>
    </div>
  );
};

export default React.memo(KagzMascot);
