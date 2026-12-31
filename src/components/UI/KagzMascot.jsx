import React, { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";

const MASCOT_STORAGE_KEY = "kagz-mascot-enabled";
const MASCOT_VARIANT_KEY = "kagz-mascot-variant";

const MASCOT_LABELS = {
  idle: "KagZ",
  thinking: "Thinking",
  searching: "Searching",
  remembering: "Remembering",
  working: "Working",
  sleeping: "Sleeping",
  happy: "Happy",
  confused: "Hmm?",
};

const V2_ONLY_STATES = new Set(["happy", "confused"]);
const IDLE_SLEEP_MS = 60000;
const ANGRY_MAX_TAPS = 7;
const NUMS_RE = /-?\d+\.?\d*/g;

let angrySvgCache = null;
let angrySvgPromise = null;

const loadAngrySvg = () => {
  if (angrySvgCache) return Promise.resolve(angrySvgCache);
  if (!angrySvgPromise) {
    angrySvgPromise = fetch("/mascot/kagz-angry.svg")
      .then((res) => (res.ok ? res.text() : ""))
      .then((text) => {
        if (text) angrySvgCache = text;
        return text;
      })
      .catch(() => "");
  }
  return angrySvgPromise;
};

const readMascotEnabled = () => {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(MASCOT_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
};

const readMascotVariant = () => {
  if (typeof window === "undefined") return "v1";
  try {
    return localStorage.getItem(MASCOT_VARIANT_KEY) === "v2" ? "v2" : "v1";
  } catch {
    return "v1";
  }
};

const getMascotSrc = (variant, state) => {
  if (variant === "v2") {
    return `/mascot/v2/kagz-${state}.svg`;
  }
  const safeState = V2_ONLY_STATES.has(state) ? "idle" : state;
  return `/mascot/kagz-${safeState}.svg`;
};

const KagzMascot = ({ state = "idle" }) => {
  const [enabled, setEnabled] = useState(readMascotEnabled);
  const [variant, setVariant] = useState(readMascotVariant);
  const [isSleeping, setIsSleeping] = useState(false);
  const [isAngryActive, setIsAngryActive] = useState(false);
  const [isShouting, setIsShouting] = useState(false);

  const angryContainerRef = useRef(null);
  const angryStateRef = useRef({
    taps: 0,
    level: 0,
    shouting: false,
    lastTap: 0,
    jolt: 0,
    rafId: 0,
    shoutTimer: 0,
  });

  useEffect(() => {
    const onToggle = (e) => {
      if (typeof e?.detail === "boolean") {
        setEnabled(e.detail);
      } else {
        setEnabled(readMascotEnabled());
      }
    };
    const onVariant = (e) => {
      if (e?.detail === "v1" || e?.detail === "v2") {
        setVariant(e.detail);
      } else {
        setVariant(readMascotVariant());
      }
    };
    const onStorage = (e) => {
      if (e.key === MASCOT_STORAGE_KEY) {
        setEnabled(e.newValue !== "false");
      } else if (e.key === MASCOT_VARIANT_KEY) {
        setVariant(e.newValue === "v2" ? "v2" : "v1");
      }
    };
    window.addEventListener("kagz:mascot-toggle", onToggle);
    window.addEventListener("kagz:mascot-variant", onVariant);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("kagz:mascot-toggle", onToggle);
      window.removeEventListener("kagz:mascot-variant", onVariant);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const prevStateRef = useRef(state);
  useEffect(() => {
    if (!enabled) {
      setIsSleeping(false);
      prevStateRef.current = state;
      return undefined;
    }

    // Wake immediately when the user sends a message / chat becomes active.
    if (state !== "idle" || isAngryActive) {
      setIsSleeping(false);
      prevStateRef.current = state;
      return undefined;
    }

    // Right after finishing a reply mood (happy / confused) or shout, tuck into sleep mode.
    const prev = prevStateRef.current;
    prevStateRef.current = state;
    if (prev === "happy" || prev === "confused") {
      setIsSleeping(true);
      return undefined;
    }

    const timer = setTimeout(() => setIsSleeping(true), IDLE_SLEEP_MS);
    return () => clearTimeout(timer);
  }, [enabled, state, isAngryActive]);

  // Run the interactive morph/shake loop from kagz-tap.html while angry mode is active
  useEffect(() => {
    if (!isAngryActive) return undefined;
    const container = angryContainerRef.current;
    if (!container) return undefined;

    let cancelled = false;
    const st = angryStateRef.current;

    loadAngrySvg().then((svgMarkup) => {
      if (cancelled || !svgMarkup || !angryContainerRef.current) return;
      angryContainerRef.current.innerHTML = svgMarkup;

      const svg = angryContainerRef.current.querySelector("svg");
      if (!svg) return;
      svg.style.width = "100%";
      svg.style.height = "100%";
      svg.style.display = "block";
      svg.style.overflow = "visible";

      const body = svg.querySelector("#body");
      const yell = svg.querySelector("#yell");
      const teeth = svg.querySelector("#teeth");
      const morphs = [...svg.querySelectorAll("[data-a]")].map((e) => ({
        e,
        a: e.dataset.a,
        b: e.dataset.b.match(NUMS_RE)?.map(Number) || [],
      }));
      const fades = [...svg.querySelectorAll("[data-o]")].map((e) => ({
        e,
        r: e.dataset.o.split(",").map(Number),
      }));

      const draw = (l) => {
        for (const { e, a, b } of morphs) {
          let i = 0;
          e.setAttribute(
            "d",
            a.replace(NUMS_RE, (n) => (+n + ((b[i++] ?? +n) - +n) * l).toFixed(2)),
          );
        }
        for (const { e, r } of fades) {
          e.setAttribute(
            "opacity",
            String(Math.min(1, Math.max(0, (l - r[0]) / (r[1] - r[0])))),
          );
        }
      };

      const triggerShout = () => {
        st.shouting = true;
        setIsShouting(true);
        yell?.removeAttribute("display");
        teeth?.setAttribute("display", "none");
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance("Stoppppp!");
          u.lang = "en-US";
          u.pitch = 1.6;
          u.rate = 0.8;
          u.volume = 1;
          window.speechSynthesis.speak(u);
        }
        navigator.vibrate?.([150, 50, 250]);
        clearTimeout(st.shoutTimer);
        st.shoutTimer = setTimeout(() => {
          st.shouting = false;
          st.taps = 0;
          st.level = 0;
          st.jolt = 0;
          setIsShouting(false);
          setIsAngryActive(false);
          setIsSleeping(true);
        }, 2200);
      };

      if (st.taps >= ANGRY_MAX_TAPS && !st.shouting) {
        st.taps = ANGRY_MAX_TAPS;
        triggerShout();
      }

      const loop = (now) => {
        if (cancelled) return;

        if (st.taps >= ANGRY_MAX_TAPS && !st.shouting) {
          st.taps = ANGRY_MAX_TAPS;
          triggerShout();
        }

        if (!st.shouting && st.taps > 0 && now - st.lastTap > 1500) {
          st.taps -= 1;
          st.lastTap = now - 800;
        }

        st.level += (st.taps / ANGRY_MAX_TAPS - st.level) * 0.12;
        st.jolt *= 0.85;

        const amp = st.shouting
          ? 9
          : Math.max(0, st.level - 0.3) * 7 + st.jolt * 0.5;
        const x = Math.sin(now / 18) * amp;
        const y = Math.cos(now / 23) * amp * 0.4;
        body?.setAttribute(
          "transform",
          `translate(${x.toFixed(2)} ${y.toFixed(2)})`,
        );
        draw(st.level);

        if (!st.shouting && st.taps === 0 && st.level < 0.02) {
          setIsAngryActive(false);
          return;
        }

        st.rafId = requestAnimationFrame(loop);
      };

      st.rafId = requestAnimationFrame(loop);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(st.rafId);
      clearTimeout(st.shoutTimer);
    };
  }, [isAngryActive]);

  const handleMascotTap = useCallback(() => {
    setIsSleeping(false);
    loadAngrySvg();
    const st = angryStateRef.current;
    if (st.shouting) return;
    st.taps = Math.min(ANGRY_MAX_TAPS, st.taps + 1);
    st.lastTap = performance.now();
    st.jolt = 8;
    if (!isAngryActive) {
      setIsAngryActive(true);
    }
  }, [isAngryActive]);

  if (!enabled) return null;

  const effectiveKey =
    state !== "idle"
      ? MASCOT_LABELS[state]
        ? state
        : "working"
      : isSleeping
        ? "sleeping"
        : "idle";

  const src = getMascotSrc(variant, effectiveKey);
  const label = isShouting
    ? "STOPPPPP!!!"
    : isAngryActive
      ? "Hey!"
      : MASCOT_LABELS[effectiveKey] || "KagZ";

  return (
    <div className="pointer-events-none fixed md:absolute top-[calc(10px+env(safe-area-inset-top,0px))] md:top-2.5 left-1/2 -translate-x-1/2 z-50 select-none">
      <motion.div
        animate={{ scale: effectiveKey === "sleeping" ? 0.74 : 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        style={{ transformOrigin: "top center" }}
        className="flex flex-col items-center"
      >
      {/* Angry speech bubble on 7th tap */}
      <AnimatePresence>
        {isShouting && (
          <motion.div
            initial={{ opacity: 0, scale: 0.4, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0, rotate: -4 }}
            exit={{ opacity: 0, scale: 0.5, y: 6 }}
            transition={{ type: "spring", stiffness: 520, damping: 24 }}
            aria-live="assertive"
            className="absolute top-[calc(100%+6px)] left-1/2 -translate-x-1/2 z-20 px-3.5 py-1 rounded-[16px] bg-white border-[3px] border-[#e3242b] text-[#e3242b] text-[15px] md:text-[17px] font-black tracking-tight whitespace-nowrap shadow-[0_6px_20px_rgba(227,36,43,0.35)]"
          >
            STOPPPPP!!!
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={handleMascotTap}
        whileTap={{ scale: 0.92 }}
        aria-label={`KagZ mascot (${label})`}
        className="pointer-events-auto relative w-[86px] h-[86px] md:w-[76px] md:h-[76px] bg-transparent border-0 flex items-center justify-center cursor-pointer touch-manipulation"
      >
        {isAngryActive ? (
          <div
            ref={angryContainerRef}
            className="w-full h-full pointer-events-none"
          />
        ) : (
          <AnimatePresence mode="wait" initial={false}>
            <motion.img
              key={`${variant}-${effectiveKey}`}
              src={src}
              alt={`KagZ ${effectiveKey}`}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              draggable={false}
              className="w-full h-full object-contain pointer-events-none"
            />
          </AnimatePresence>
        )}
      </motion.button>

      <div
        className={`-mt-3.5 relative z-10 px-3 py-[2.5px] rounded-full border-0 shadow-[0_2px_8px_rgba(0,0,0,0.2)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.4)] transition-colors duration-150 ${
          isShouting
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
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="block text-[11.5px] font-medium leading-[1.3] tracking-[-0.01em] whitespace-nowrap"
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
