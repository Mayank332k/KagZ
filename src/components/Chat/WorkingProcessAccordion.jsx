import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  animate,
} from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  BookOpen01Icon,
  BookOpen02Icon,
  QuillWrite02Icon,
  Quiz04Icon,
  Search01Icon,
  Globe02Icon,
  WifiDisconnected01Icon,
} from "@hugeicons/core-free-icons";
import { getCompactActionLabel, getComposioPlatform, isComposioTool } from "../../utils/thoughtParser";
import { useRotatingThinkingWord } from "../../hooks/useRotatingThinkingWord";
import ThinkingDotMatrix from "./ThinkingDotMatrix";
import ChevronRightIcon from "../UI/ChevronRightIcon";
import ConnectorsIcon from "../UI/ConnectorsIcon";
import ToolkitIcon from "../Connectors/ToolkitIcon";

/**
 * Formats seconds into human-readable duration:
 * - < 60s: "{N}s"
 * - >= 60s: "{M}m" or "{M}m {S}s"
 */
export function formatDuration(totalSeconds) {
  const sec = Math.max(1, Math.round(Number(totalSeconds) || 0));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const remainingSecs = sec % 60;
  return remainingSecs === 0 ? `${mins}m` : `${mins}m ${remainingSecs}s`;
}

/**
 * PerCharShimmer: Smooth continuous shimmer sweep with zero glare and clean rest period.
 * Keeps the DOM node mounted so CSS shimmer rhythm never resets, and applies a
 * near-imperceptible 120ms micro-opacity settle when text changes.
 */
export const PerCharShimmer = ({ text, className = "" }) => {
  const spanRef = useRef(null);
  const prevTextRef = useRef(text);

  useEffect(() => {
    if (prevTextRef.current !== text) {
      prevTextRef.current = text;
      const el = spanRef.current;
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      if (el && !reducedMotion && typeof el.animate === "function") {
        el.animate([{ opacity: 0.72 }, { opacity: 1 }], {
          duration: 120,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        });
      }
    }
  }, [text]);

  if (!text) return null;
  return (
    <span
      ref={spanRef}
      className={`text-shimmer-continuous select-none whitespace-nowrap overflow-hidden truncate ${className}`}
    >
      {text}
    </span>
  );
};

const SHIMMER_DURATION_MS = 2400;

/**
 * SmoothActionLabel:
 * Single-line switcher with overlapping CSS Grid crossfade, phase-locked shimmer,
 * and smooth widthMV glide so the trailing chevron tracks word length A -> B / B -> A.
 */
export const SmoothActionLabel = ({
  text,
  className = "",
  variant = "fade",
  trailing = null,
  shimmer = true,
}) => {
  const measureRef = useRef(null);
  const xMV = useMotionValue(0);
  const pullXMV = useMotionValue(0);
  const hasMeasuredRef = useRef(false);
  const lastTargetWidthRef = useRef(0);
  const animControlsRef = useRef(null);
  const pullControlsRef = useRef(null);
  const layerSeqRef = useRef(1);
  const [layers, setLayers] = useState(() => ({
    current: { id: 0, text: text || "", phaseDelay: "0ms", animateIn: false },
    outgoing: null,
  }));

  useLayoutEffect(() => {
    const el = measureRef.current;
    if (!el) return undefined;

    const applyTargetWidth = (instant = false) => {
      const measured = el.getBoundingClientRect().width;
      const nextWidth = measured > 0 ? Math.ceil(measured) + 2 : 0;
      if (!hasMeasuredRef.current || instant) {
        hasMeasuredRef.current = true;
        lastTargetWidthRef.current = nextWidth;
        animControlsRef.current?.stop();
        pullControlsRef.current?.stop();
        xMV.set(nextWidth);
        pullXMV.set(0);
        return;
      }
      if (nextWidth === lastTargetWidthRef.current) return;
      const delta = nextWidth - lastTargetWidthRef.current;
      lastTargetWidthRef.current = nextWidth;
      animControlsRef.current?.stop();
      pullControlsRef.current?.stop();
      // Snappy smooth spring so the label & chevron glide fast and fluidly
      animControlsRef.current = animate(xMV, nextWidth, {
        type: "spring",
        stiffness: 380,
        damping: 32,
        mass: 0.7,
      });
      // Subtle lead/lag impulse on the trailing chevron without detaching
      const impulse = Math.max(-2, Math.min(2, delta * 0.025));
      pullXMV.set(impulse);
      pullControlsRef.current = animate(pullXMV, 0, {
        type: "spring",
        stiffness: 420,
        damping: 28,
        mass: 0.6,
      });
    };

    applyTargetWidth(false);

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => applyTargetWidth(false));
      observer.observe(el);
      return () => observer.disconnect();
    }
    return undefined;
  }, [text, xMV, pullXMV]);

  useEffect(
    () => () => {
      animControlsRef.current?.stop();
      pullControlsRef.current?.stop();
    },
    [],
  );

  useEffect(() => {
    const nextText = text || "";
    let clearOutgoingTimer = null;
    queueMicrotask(() => {
      setLayers((prev) => {
        if (prev.current.text === nextText) return prev;
        const phaseMs =
          typeof performance !== "undefined"
            ? Math.round(performance.now() % SHIMMER_DURATION_MS)
            : 0;
        const id = layerSeqRef.current++;
        return {
          outgoing: prev.current,
          current: {
            id,
            text: nextText,
            phaseDelay: `-${phaseMs}ms`,
            animateIn: true,
          },
        };
      });
    });

    clearOutgoingTimer = setTimeout(() => {
      setLayers((prev) => (prev.outgoing ? { ...prev, outgoing: null } : prev));
    }, 210);

    return () => {
      if (clearOutgoingTimer) clearTimeout(clearOutgoingTimer);
    };
  }, [text, variant]);

  if (!text) return null;

  return (
    <>
      <span
        ref={measureRef}
        aria-hidden="true"
        className={`absolute left-0 top-0 opacity-0 pointer-events-none whitespace-nowrap overflow-hidden ${className}`}
      >
        {text}
      </span>
      <span className="inline-flex items-center min-w-0 max-w-full">
        <motion.span
          style={{ width: xMV }}
          className="relative inline-block overflow-hidden whitespace-nowrap align-middle min-w-0 shrink"
        >
          <span
            aria-hidden="true"
            className={`invisible inline-block w-0 ${className}`}
          >
            {"\u200B"}
          </span>
          {layers.outgoing && (
            <span
              key={`out-${layers.outgoing.id}`}
              className={`${variant === "slide" ? "word-slide-out" : "word-crossfade-out"} pointer-events-none absolute inset-y-0 left-0 right-0 flex items-center min-w-0`}
            >
              <span
                style={
                  shimmer
                    ? { animationDelay: layers.outgoing.phaseDelay }
                    : undefined
                }
                className={`${shimmer ? "text-shimmer-continuous " : ""}select-none truncate w-full ${className}`}
              >
                {layers.outgoing.text}
              </span>
            </span>
          )}
          <span
            key={`in-${layers.current.id}`}
            className={`${layers.current.animateIn ? (variant === "slide" ? "word-slide-in" : "word-crossfade-in") : ""} absolute inset-y-0 left-0 right-0 flex items-center min-w-0`}
          >
            <span
              style={
                shimmer
                  ? { animationDelay: layers.current.phaseDelay }
                  : undefined
              }
              className={`${shimmer ? "text-shimmer-continuous " : ""}select-none truncate w-full ${className}`}
            >
              {layers.current.text}
            </span>
          </span>
        </motion.span>
        {trailing && (
          <motion.span
            style={{ x: pullXMV }}
            className="inline-flex items-center shrink-0 pl-[3px] pointer-events-none"
          >
            {trailing}
          </motion.span>
        )}
      </span>
    </>
  );
};

/**
 * Checks whether text or domain is an actual web URL/domain vs workspace note
 */
function isWebUrlOrDomain(text = "", domain = "") {
  if (domain && domain !== "workspace") return true;
  return /https?:\/\/|[a-zA-Z0-9-]+\.(com|org|net|io|in|co|gov|edu|ai|app|dev|xyz|me|info|biz)\b/i.test(
    text,
  );
}

/**
 * Checks if step refers to notes / workspace document
 */
function isWorkspaceNote(step, text = "") {
  if (step?.stateType === "workspace_search" || step?.isWorkspace) return true;
  const lower = text.toLowerCase();
  if (
    lower.includes("in your notes") ||
    lower.includes("in notes") ||
    lower.includes("workspace")
  )
    return true;
  if (text.startsWith("Read ") && !isWebUrlOrDomain(text, step?.domain))
    return true;
  return false;
}

/**
 * Extracts hostname/domain from text or URL
 */
function extractDomain(text = "") {
  if (!text) return "";
  const match =
    /(?:https?:\/\/)?(?:www\.)?([a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\.[a-zA-Z]{2,})?)/i.exec(
      text,
    );
  return match ? match[1] : "";
}

/**
 * Resolves the action metadata for an execution step:
 * - url / web domain -> open website in new tab
 * - search query -> open Google / web search in new tab
 * - workspace note -> navigate to /dashboard/page/:pageId
 * - task management -> navigate to /dashboard/tasks
 */
function getStepAction(step) {
  if (!step) return null;
  const text = typeof step === "string" ? step : step?.text || "";
  const lower = text.toLowerCase();

  // 1. Direct URL on step object
  if (step?.url) {
    const fullUrl =
      step.url.startsWith("http://") || step.url.startsWith("https://")
        ? step.url
        : `https://${step.url}`;
    return {
      type: "url",
      target: fullUrl,
      tooltip: `Open ${step.domain || step.title || "link"} in new tab`,
    };
  }

  // 2. Direct domain on step object
  if (step?.domain && step.domain !== "workspace") {
    return {
      type: "url",
      target: `https://${step.domain}`,
      tooltip: `Visit ${step.domain} in new tab`,
    };
  }

  // 3. Workspace note ID
  const pageId = step?.pageId || step?._id || step?.id;
  if (pageId) {
    return {
      type: "note",
      target: `/dashboard/page/${pageId}`,
      tooltip: "Open note in editor",
    };
  }

  // 4. Extracted URL / domain from "Read domain.com..."
  const extracted = extractDomain(text);
  if (
    extracted &&
    (lower.startsWith("read ") || lower.startsWith("reading "))
  ) {
    return {
      type: "url",
      target: `https://${extracted}`,
      tooltip: `Visit ${extracted} in new tab`,
    };
  }

  // 5. Web Search query: Searching web for "..."
  const webQueryMatch =
    step?.query ||
    /Searching web for "(.*?)"/i.exec(text)?.[1] ||
    /Search web for "(.*?)"/i.exec(text)?.[1];
  if (webQueryMatch) {
    return {
      type: "search",
      target: `https://www.google.com/search?q=${encodeURIComponent(webQueryMatch)}`,
      tooltip: `Search Google for "${webQueryMatch}"`,
    };
  }

  // 6. Notes search query: Searching notes for "..."
  const noteQueryMatch =
    /Searching notes for "(.*?)"/i.exec(text)?.[1] ||
    /Search notes for "(.*?)"/i.exec(text)?.[1];
  if (noteQueryMatch) {
    return {
      type: "workspace_search",
      query: noteQueryMatch,
      tooltip: `Search workspace notes for "${noteQueryMatch}"`,
    };
  }

  // 7. Tasks / Kanban
  if (
    step?.stateType === "task_management" ||
    lower.includes("tasks and kanban board") ||
    lower.includes("kanban board") ||
    lower.includes("updating task") ||
    lower.includes("creating task")
  ) {
    return {
      type: "tasks",
      target: "/dashboard/tasks",
      tooltip: "Open Tasks board",
    };
  }

  // 8. Memory recall / update
  if (
    step?.stateType === "memory" ||
    step?.stateType === "remembering" ||
    lower.includes("memory") ||
    lower.includes("remember") ||
    lower.includes("yaad")
  ) {
    return {
      type: "memory",
      tooltip: "View AI Memory in settings",
    };
  }

  return null;
}

/**
 * Domain Favicon with fallback to Globe icon
 */
export const FaviconIcon = ({ domain }) => {
  const [failedDomain, setFailedDomain] = useState(null);
  const hasError = failedDomain === domain;

  if (!domain || domain === "web" || hasError) {
    return (
      <div className="shrink-0 w-[18px] h-[18px] flex items-center justify-center text-neutral-400 dark:text-[#8e8b86]">
        <HugeiconsIcon icon={Globe02Icon} size={16.5} strokeWidth={1.8} />
      </div>
    );
  }

  return (
    <div className="shrink-0 w-[18px] h-[18px] flex items-center justify-center">
      <img
        src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`}
        alt=""
        className="w-[18px] h-[18px] rounded-[2px] shrink-0 object-contain"
        onError={() => setFailedDomain(domain)}
        loading="lazy"
      />
    </div>
  );
};

/**
 * Step Icon for chronological steps:
 * - Memory update / saved: QuillWrite02Icon
 * - Memory recalled / use: BookOpen01Icon
 * - Completed workspace note / read: BookOpen02Icon
 * - Completed web URL: Real site Favicon (fallback Globe02Icon)
 * - Completed search / research: Search01Icon
 * - Completed task: Quiz04Icon
 */
const StepIcon = ({ step, isLive, size = 15 }) => {
  const text = typeof step === "string" ? step : (typeof step?.text === "string" ? step.text : "");
  const stateType = typeof step === "object" ? step?.stateType : null;
  const lower = text.toLowerCase();
  const pulseClass = isLive ? " animate-pulse" : "";

  // Connectors / Platform (Gmail, GitHub, YouTube, Composio) icon
  const detectedPlatform =
    (typeof step === "object" && step?.platform) ||
    getComposioPlatform(typeof step === "object" ? step?.tool : "", text);

  if (
    stateType === "composio" ||
    detectedPlatform ||
    isComposioTool(lower) ||
    lower.includes("using connectors")
  ) {
    return (
      <div
        className={`shrink-0 w-[20px] h-[20px] flex items-center justify-center text-neutral-400 dark:text-[#8e8b86]${pulseClass}`}
      >
        {detectedPlatform ? (
          <ToolkitIcon toolkit={detectedPlatform} className="w-[17px] h-[17px] shrink-0" />
        ) : (
          <ConnectorsIcon size={17} className="shrink-0 select-none text-current" />
        )}
      </div>
    );
  }

  // Memory save / update icon
  if (
    stateType === "memory" ||
    lower.includes("updated memory") ||
    lower.includes("saved to memory") ||
    lower.includes("saving memory")
  ) {
    return (
      <div
        className={`shrink-0 w-[18px] h-[18px] flex items-center justify-center text-neutral-400 dark:text-[#8e8b86]${pulseClass}`}
      >
        <HugeiconsIcon icon={QuillWrite02Icon} size={size} strokeWidth={1.8} />
      </div>
    );
  }

  // Memory use / recall icon
  if (
    stateType === "remembering" ||
    lower.includes("recalled memory") ||
    lower.includes("memory") ||
    lower.includes("remember") ||
    lower.includes("yaad")
  ) {
    return (
      <div
        className={`shrink-0 w-[18px] h-[18px] flex items-center justify-center text-neutral-400 dark:text-[#8e8b86]${pulseClass}`}
      >
        <HugeiconsIcon icon={BookOpen01Icon} size={size} strokeWidth={1.8} />
      </div>
    );
  }

  // Completed workspace note / Reading item
  if (isWorkspaceNote(step, text)) {
    return (
      <div
        className={`shrink-0 w-[18px] h-[18px] flex items-center justify-center text-neutral-400 dark:text-[#8e8b86]${pulseClass}`}
      >
        <HugeiconsIcon icon={BookOpen02Icon} size={size} strokeWidth={1.8} />
      </div>
    );
  }

  // Completed web link with domain favicon
  if (
    isWebUrlOrDomain(text, step?.domain) &&
    (step?.domain || lower.includes("read ") || lower.includes("reading "))
  ) {
    const domain = step?.domain || extractDomain(text);
    return <FaviconIcon domain={domain} />;
  }

  // Completed task management
  if (
    stateType === "task_management" ||
    lower.includes("task") ||
    lower.includes("kanban")
  ) {
    return (
      <div
        className={`shrink-0 w-[18px] h-[18px] flex items-center justify-center text-neutral-400 dark:text-[#8e8b86]${pulseClass}`}
      >
        <HugeiconsIcon icon={Quiz04Icon} size={size} strokeWidth={1.8} />
      </div>
    );
  }

  // Reconnecting step
  if (
    stateType === "reconnecting" ||
    lower.includes("reconnect") ||
    lower.includes("trying to reconnect")
  ) {
    return (
      <div
        className={`shrink-0 w-[18px] h-[18px] flex items-center justify-center text-amber-500${pulseClass}`}
      >
        <HugeiconsIcon
          icon={WifiDisconnected01Icon}
          size={size}
          strokeWidth={1.8}
        />
      </div>
    );
  }

  // Web search / Deep Research / Search queries (Magnifying glass icon)
  if (
    stateType === "web_search" ||
    step?.tool === "web_search" ||
    stateType === "deep_research" ||
    stateType === "research" ||
    lower.startsWith("searching") ||
    lower.includes("search for") ||
    lower.includes("searching for") ||
    lower.includes("research") ||
    lower.includes("analyzing") ||
    lower.includes("synthesizing")
  ) {
    return (
      <div
        className={`shrink-0 w-[18px] h-[18px] flex items-center justify-center text-neutral-400 dark:text-[#8e8b86]${pulseClass}`}
      >
        <HugeiconsIcon icon={Search01Icon} size={size} strokeWidth={1.8} />
      </div>
    );
  }

  // Default web search query
  return (
    <div
      className={`shrink-0 w-[18px] h-[18px] flex items-center justify-center text-neutral-400 dark:text-[#8e8b86]${pulseClass}`}
    >
      <HugeiconsIcon icon={Globe02Icon} size={size} strokeWidth={1.8} />
    </div>
  );
};

/**
 * Natural phase tool summary helper:
 * - Live: "Searching the web, reading memory"
 * - Completed: "Searched the web, read memory"
 * - Live: "Searching the web, reading a page"
 * - Completed: "Searched the web, read a page"
 */
export function getPhaseToolSummary(tools = [], isLive = false) {
  if (!tools || tools.length === 0) return null;

  // Completed phase: prioritize tool-end completion events (e.g. "Reviewed 5 live web sources")
  if (!isLive) {
    const completionSummaries = [];
    tools.forEach((t) => {
      const summary =
        t?.completionEvent || (t?.type === "tool_completion" ? t.text : null);
      if (summary && typeof summary === "string") {
        const clean = summary.trim();
        if (clean && !completionSummaries.includes(clean)) {
          completionSummaries.push(clean);
        }
      }
    });

    if (completionSummaries.length > 0) {
      return completionSummaries.join(", ");
    }
  }

  let hasWebSearch = false;
  let hasDeepResearch = false;
  let hasMemory = false;
  let hasNotes = false;
  let hasPage = false;
  let hasTasks = false;
  let hasReconnect = false;

  let pageCount = 0;
  let singleDomain = "";

  tools.forEach((t) => {
    const text = typeof t === "string" ? t : t.text || "";
    const lower = text.toLowerCase();
    const st = t.stateType || "";
    const tool = t.tool || "";

    if (
      st === "reconnecting" ||
      lower.includes("reconnect") ||
      lower.includes("trying to reconnect")
    ) {
      hasReconnect = true;
    } else if (
      st === "deep_research" ||
      tool === "deep_research" ||
      lower.includes("deep research") ||
      lower.includes("researching") ||
      lower.includes("synthesizing")
    ) {
      hasDeepResearch = true;
    } else if (
      st === "memory" ||
      st === "remembering" ||
      tool === "user_memory" ||
      lower.includes("memory") ||
      lower.includes("remember") ||
      lower.includes("yaad")
    ) {
      hasMemory = true;
    } else if (
      isWorkspaceNote(t, text) ||
      tool === "search_workspace" ||
      st === "workspace_search"
    ) {
      hasNotes = true;
    } else if (
      st === "task_management" ||
      tool === "manage_tasks" ||
      lower.includes("task") ||
      lower.includes("kanban")
    ) {
      hasTasks = true;
    } else if (
      t.domain ||
      t.url ||
      (lower.startsWith("read ") &&
        !lower.includes("notes") &&
        !lower.includes("memory"))
    ) {
      hasPage = true;
      pageCount++;
      if (!singleDomain && t.domain) singleDomain = t.domain;
    } else if (
      st === "web_search" ||
      tool === "web_search" ||
      lower.includes("search") ||
      lower.includes("web") ||
      lower.includes("google")
    ) {
      hasWebSearch = true;
    }
  });

  if (hasReconnect) {
    return isLive ? "Trying to reconnect..." : "Reconnected";
  }

  const actions = [];

  // 1. Deep Research
  if (hasDeepResearch) {
    if (hasPage && pageCount > 0) {
      actions.push(
        isLive
          ? `Conducting deep research across ${pageCount} sources`
          : `Researched deeply across ${pageCount} sources`,
      );
    } else {
      actions.push(isLive ? "Conducting deep research" : "Researched deeply");
    }
  } else if (hasWebSearch) {
    actions.push(isLive ? "Searching the web" : "Searched the web");
  }

  // 2. Memory
  if (hasMemory) {
    const verb =
      actions.length > 0
        ? isLive
          ? "reading"
          : "read"
        : isLive
          ? "Reading"
          : "Read";
    actions.push(`${verb} memory`);
  }

  // 3. Workspace notes
  if (hasNotes) {
    const verb =
      actions.length > 0
        ? isLive
          ? "reading"
          : "read"
        : isLive
          ? "Reading"
          : "Read";
    actions.push(`${verb} notes`);
  }

  // 4. Web page
  if (hasPage) {
    const verb =
      actions.length > 0
        ? isLive
          ? "reading"
          : "read"
        : isLive
          ? "Reading"
          : "Read";
    if (pageCount > 1) {
      actions.push(`${verb} ${pageCount} pages`);
    } else {
      actions.push(`${verb} a page`);
    }
  }

  // 5. Tasks
  if (hasTasks) {
    const verb =
      actions.length > 0
        ? isLive
          ? "updating"
          : "updated"
        : isLive
          ? "Updating"
          : "Updated";
    actions.push(`${verb} tasks`);
  }

  if (actions.length === 0) {
    const firstText =
      typeof tools[0] === "string" ? tools[0] : tools[0]?.text || "";
    if (firstText) {
      return firstText.replace(/>\s*$/, "").trim();
    }
    return isLive ? "Working" : "Completed";
  }

  return actions.join(", ");
}

/**
 * WorkingProcessAccordion:
 * Clean, interleaved narrative flow matching the reference design:
 * - Thought paragraphs rendered in serif font (Lora / Georgia), upright regular weight
 * - Natural past-tense summary line (e.g. "Searched the web, read memory >") in muted #8e8e93
 * - Active streaming tool summary uses .active-tool-shimmer with present continuous phrasing
 * - Thoughts and tool summary lines remain permanently visible above the answer
 * - Clicking '>' expands that phase's detailed step breakdown
 */
const WorkingProcessAccordion = ({
  steps = [],
  sources = [],
  researchData = null,
  status = null,
  stateType = null,
  isStreaming = false,
  duration = null,
  startedAt = null,
  hasVisibleContent = false,
  finalContent = "",
  stoppedByUser = false,
}) => {
  const [openPhases, setOpenPhases] = useState({});
  const [isExpanded, setIsExpanded] = useState(false);
  const navigate = useNavigate();

  // Live timer for working duration
  const [elapsed, setElapsed] = useState(() => {
    if (duration) return duration;
    if (!startedAt) return 1;
    return Math.max(1, Math.round((Date.now() - startedAt) / 1000));
  });

  // Aggregate visible steps
  const visibleSteps = useMemo(() => {
    let list = Array.isArray(steps) ? [...steps] : [];

    // Filter out raw planning fragments, numberings, or leaked monologues
    list = list.filter((s) => {
      if (!s) return false;
      // Completely reject any thought items - user explicitly wants NO internal thinking
      if (s.type === "thought" || s.isThought) return false;

      const text =
        typeof s === "string" ? s : s.event || s.text || s.runningLabel || "";
      // Strip leaked monologue prefixes or numbering lines
      if (
        /^\s*(?:the\s+user|user\s+(?:wants|asked|needs)|things\s+in\s+one\s+turn|list\s+all\s+pending|this\s+down|profile\s+info|\b\d+[.)]|\.\s+|,\s*then\s+list|\bfor\s+(?:memory|listing|"launch|launch)|stack\s+and\s+project|them\s+in\s+parallel|list['"]?\s+i\s+need|and\s+my\s+main|with\s+status\s+todo|launch\s+checklist['"]?\s*\d)/i.test(
          text.trim(),
        )
      ) {
        return false;
      }

      // Must be a valid tool call or research step
      const isToolStep =
        s.type === "tool_call" ||
        Boolean(s.tool) ||
        s.stateType === "deep_research" ||
        (Array.isArray(s.subSteps) && s.subSteps.length > 0);
      return isToolStep;
    });

    // Fallback: If steps are empty (e.g. loaded from session/DB) but researchData exists
    if (list.length === 0 && researchData) {
      if (Array.isArray(researchData.steps) && researchData.steps.length > 0) {
        researchData.steps.forEach((st) => {
          list.push({
            id: st.id,
            type: "tool_call",
            tool: "deep_research",
            event: st.title,
            text: st.title,
            stateType: "deep_research",
            isLive: st.status === "in_progress",
            status: st.status === "completed" ? "success" : st.status,
          });
        });
      } else if (researchData.currentAction) {
        list.push({
          type: "tool_call",
          tool: "deep_research",
          event: researchData.currentAction,
          text: researchData.currentAction,
          stateType: "deep_research",
          isLive: isStreaming,
        });
      }
    }

    return list;
  }, [steps, researchData, isStreaming]);

  // Response has arrived when text content exists or streaming has finished
  const hasResponseArrived = Boolean(
    hasVisibleContent ||
    (finalContent && finalContent.trim().length > 0) ||
    (!isStreaming && visibleSteps.length > 0),
  );

  useEffect(() => {
    if (!isStreaming || hasResponseArrived) return;
    const interval = setInterval(() => {
      const now = Date.now();
      const start = startedAt || now;
      setElapsed(Math.max(1, Math.round((now - start) / 1000)));
    }, 1000);
    return () => clearInterval(interval);
  }, [isStreaming, hasResponseArrived, startedAt]);

  const displaySeconds = duration || elapsed;

  const isResearch = useMemo(() => {
    if (stateType === "deep_research" || stateType === "research") return true;
    if (researchData) return true;
    return visibleSteps.some(
      (s) =>
        s?.stateType === "deep_research" ||
        s?.stateType === "research" ||
        s?.domain === "deep_research" ||
        (typeof s?.text === "string" && /deep\s+research/i.test(s.text)),
    );
  }, [stateType, researchData, visibleSteps]);

  const handleStepClick = (e, action) => {
    if (!action) return;
    e.stopPropagation();

    if (action.type === "url" || action.type === "search") {
      window.open(action.target, "_blank", "noopener,noreferrer");
    } else if (action.type === "note" && action.target) {
      navigate(action.target);
    } else if (action.type === "tasks" && action.target) {
      navigate(action.target);
    } else if (action.type === "workspace_search") {
      navigate("/dashboard");
    } else if (action.type === "memory") {
      window.dispatchEvent(
        new CustomEvent("open-settings", { detail: { tab: "ai" } }),
      );
    }
  };

  const togglePhase = (stepId) => {
    setOpenPhases((prev) => ({
      ...prev,
      [stepId]: !prev[stepId],
    }));
  };

  // Active running event during live streaming
  const activeRunningStep = useMemo(() => {
    return (
      visibleSteps.find((s) => s?.isLive || s?.status === "running") || null
    );
  }, [visibleSteps]);

  const runningStep = useMemo(() => {
    return activeRunningStep || visibleSteps[visibleSteps.length - 1] || null;
  }, [activeRunningStep, visibleSteps]);

  const activeStepId = runningStep?.id || null;
  const hasToolsOrSteps =
    visibleSteps.length > 0 ||
    (Array.isArray(sources) && sources.length > 0) ||
    Boolean(researchData);
  const trimmedStatus = typeof status === "string" ? status.trim() : "";
  const isGenericStatus =
    trimmedStatus.length === 0 ||
    /^(?:thinking|reasoning|working|processing|analy[sz]ing|pondering|generating|preparing|warming\s+up|getting\s+ready|let\s+me\s+think|hmm+|one\s+moment|just\s+a\s+moment|on\s+it)\b/i.test(
      trimmedStatus,
    );
  const showRotatingWord =
    !hasToolsOrSteps && isStreaming && !hasResponseArrived && isGenericStatus;
  const rotatingWord = useRotatingThinkingWord(showRotatingWord);

  const stepHeadlines = useMemo(() => {
    if (!runningStep || !Array.isArray(runningStep.subSteps)) return [];
    const out = [];
    for (const sub of runningStep.subSteps) {
      if (!sub || sub.tool) continue;
      const rawTitle =
        typeof sub.title === "string" && sub.title.trim()
          ? sub.title.trim()
          : typeof sub.text === "string"
            ? sub.text.replace(/^Read\s+/i, "").trim()
            : "";
      if (rawTitle && !out.includes(rawTitle)) {
        out.push(rawTitle);
        if (out.length >= 3) break;
      }
    }
    return out;
  }, [runningStep]);

  const stepHasSources = Boolean(
    runningStep?.hasSources || stepHeadlines.length > 0,
  );
  const [revealedEventStepId, setRevealedEventStepId] = useState(null);
  const [headlineState, setHeadlineState] = useState({
    stepId: null,
    index: 0,
  });
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 768,
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobileViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!activeStepId || !runningStep || hasResponseArrived || isExpanded) {
      return undefined;
    }

    if (stepHasSources) {
      if (isMobileViewport || stepHeadlines.length === 0) return undefined;
      let cycleInterval = null;
      const revealTimer = setTimeout(() => {
        setHeadlineState({ stepId: activeStepId, index: 0 });
        if (stepHeadlines.length > 1) {
          cycleInterval = setInterval(() => {
            setHeadlineState((prev) =>
              prev.stepId === activeStepId
                ? {
                    stepId: activeStepId,
                    index: (prev.index + 1) % stepHeadlines.length,
                  }
                : { stepId: activeStepId, index: 0 },
            );
          }, 1800);
        }
      }, 850);
      return () => {
        clearTimeout(revealTimer);
        if (cycleInterval) clearInterval(cycleInterval);
      };
    }

    const rawEvent = runningStep?.event;
    const trimmedEvent =
      typeof rawEvent === "string" ? rawEvent.replace(/>\s*$/, "").trim() : "";
    const isMonologue =
      /^\s*(?:the\s+user|user\s+wants|i\s+need\s+to|let\s+me|things\s+in\s+one\s+turn)\b/i.test(
        trimmedEvent,
      );
    const compactStepLabel = getCompactActionLabel({
      step: runningStep,
      fallbackStep: runningStep,
      status,
      stateType,
    });
    if (
      !trimmedEvent ||
      isMonologue ||
      trimmedEvent === "Working" ||
      trimmedEvent === compactStepLabel
    ) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setRevealedEventStepId(activeStepId);
    }, 850);
    return () => clearTimeout(timer);
  }, [
    activeStepId,
    runningStep,
    stepHasSources,
    stepHeadlines,
    hasResponseArrived,
    isExpanded,
    status,
    stateType,
  ]);

  const activeLiveEvent = useMemo(() => {
    const safeStatus = typeof status === "string" ? status : "";
    const candidate =
      runningStep?.event ||
      runningStep?.runningLabel ||
      runningStep?.text ||
      (safeStatus &&
      !/^thinking(\.{1,3})?$/i.test(safeStatus.trim()) &&
      !/^reasoning(\.{1,3})?$/i.test(safeStatus.trim())
        ? safeStatus
        : null);
    const raw = typeof candidate === "string" ? candidate : "";
    if (!raw) return "Working";
    const isMonologue =
      /^\s*(?:the\s+user|user\s+wants|i\s+need\s+to|let\s+me|things\s+in\s+one\s+turn)\b/i.test(
        raw.trim(),
      );
    return isMonologue ? "Working" : raw.replace(/>\s*$/, "").trim();
  }, [runningStep, status]);

  const activeLiveLabel = useMemo(() => {
    if (showRotatingWord) {
      return rotatingWord || "Thinking";
    }
    if (!activeRunningStep) {
      const statusOnly = getCompactActionLabel({
        step: null,
        status,
        stateType,
      });
      if (
        statusOnly === "Writing" ||
        statusOnly === "Reconnecting" ||
        stateType === "composio" ||
        isComposioTool(status)
      ) {
        return statusOnly;
      }
      if (!isGenericStatus && trimmedStatus) {
        return trimmedStatus;
      }
    }
    if (stepHasSources) {
      if (
        !isMobileViewport &&
        headlineState.stepId === activeStepId &&
        stepHeadlines.length > 0
      ) {
        return `Reading ${stepHeadlines[headlineState.index % stepHeadlines.length]}`;
      }
      return "Reading";
    }
    if (
      activeStepId &&
      revealedEventStepId === activeStepId &&
      activeLiveEvent &&
      activeLiveEvent !== "Working"
    ) {
      return activeLiveEvent;
    }
    return getCompactActionLabel({
      step: activeRunningStep,
      fallbackStep: visibleSteps[visibleSteps.length - 1],
      status,
      stateType,
    });
  }, [
    showRotatingWord,
    rotatingWord,
    activeRunningStep,
    stepHasSources,
    headlineState,
    activeStepId,
    stepHeadlines,
    revealedEventStepId,
    activeLiveEvent,
    visibleSteps,
    status,
    stateType,
    isGenericStatus,
    trimmedStatus,
    isMobileViewport,
  ]);

  // Action text for running tool line when expanded during live execution (Image match!)
  const runningToolActionText = useMemo(() => {
    if (!runningStep) return null;
    if (
      runningStep.execMessage &&
      runningStep.execMessage !== activeLiveEvent
    ) {
      return runningStep.execMessage;
    }
    if (runningStep.query) {
      return runningStep.tool === "web_search"
        ? `Searching for "${runningStep.query}"`
        : `Searching notes for "${runningStep.query}"`;
    }
    if (
      runningStep.runningLabel &&
      runningStep.runningLabel !== activeLiveEvent
    ) {
      return runningStep.runningLabel;
    }
    if (runningStep.tool) {
      return `Running ${runningStep.tool}...`;
    }
    return null;
  }, [runningStep, activeLiveEvent]);

  const collapsedLabel = hasResponseArrived
    ? stoppedByUser
      ? "You stopped KagZ's response"
      : isResearch
        ? `Researched for ${formatDuration(displaySeconds)}`
        : `Worked for ${formatDuration(displaySeconds)}`
    : activeLiveLabel;

  const canExpand = hasResponseArrived || hasToolsOrSteps;

  const isWaitingForBackend = showRotatingWord;
  const [waitingWordElapsed, setWaitingWordElapsed] = useState(false);

  useEffect(() => {
    if (!isWaitingForBackend) return undefined;
    const timer = setTimeout(() => setWaitingWordElapsed(true), 1000);
    return () => {
      clearTimeout(timer);
      setWaitingWordElapsed(false);
    };
  }, [isWaitingForBackend]);

  const showCollapsedLabel = !isWaitingForBackend || waitingWordElapsed;

  const liveConnectorState = useMemo(() => {
    if (hasResponseArrived || isWaitingForBackend) return null;
    const stepTool = activeRunningStep?.tool || runningStep?.tool || "";
    const stepPlatform = activeRunningStep?.platform || runningStep?.platform || null;
    const labelStr = typeof activeLiveLabel === "string" ? activeLiveLabel : "";
    const isConnectorActive =
      stateType === "composio" ||
      activeRunningStep?.stateType === "composio" ||
      isComposioTool(stepTool) ||
      isComposioTool(status) ||
      /\b(using connectors|finding tools|checking connections|preparing tool|running workspace action|checking gmail|reading email|drafting email|sending email|replying to email|forwarding email|deleting email|organizing gmail|using gmail|checking github|reading github|updating github|checking pull requests|updating pull request|checking commits|using github|searching youtube|checking youtube|using youtube)\b/i.test(
        labelStr,
      );
    if (!isConnectorActive) return null;
    const resolvedPlatform = getComposioPlatform(stepTool, `${labelStr} ${status || ""}`) || stepPlatform;
    return {
      platform: resolvedPlatform,
    };
  }, [
    hasResponseArrived,
    isWaitingForBackend,
    activeRunningStep,
    runningStep,
    activeLiveLabel,
    stateType,
    status,
  ]);

  return (
    <div
      className="w-full my-1.5 select-none font-sans text-left"
      style={{ fontFamily: "var(--font-thinking)", fontWeight: 400 }}
    >
      {isWaitingForBackend || !isExpanded ? (
        <div className="relative w-full min-h-[26px] flex items-center max-w-full">
          <button
            type="button"
            onClick={
              !isWaitingForBackend && canExpand
                ? () => setIsExpanded(true)
                : undefined
            }
            className={`group/toggle inline-flex items-center gap-2 text-left text-[14px] leading-[1.5] font-normal transition-colors bg-transparent border-0 p-0 m-0 outline-none text-[#8e8e93] ${
              !isWaitingForBackend && canExpand
                ? "cursor-pointer hover:text-[#5a5a5e] dark:hover:text-[#d1d1d6]"
                : "cursor-default"
            } select-none max-w-full min-w-0`}
            title={
              !isWaitingForBackend && canExpand ? "Click to expand" : undefined
            }
          >
            {!hasResponseArrived && !liveConnectorState && <ThinkingDotMatrix size={18} />}
            {liveConnectorState && (
              <span className="inline-flex items-center justify-center shrink-0">
                {liveConnectorState.platform ? (
                  <ToolkitIcon
                    toolkit={liveConnectorState.platform}
                    className="w-[18px] h-[18px] shrink-0"
                  />
                ) : (
                  <ConnectorsIcon
                    size={18}
                    className="shrink-0 text-current select-none"
                  />
                )}
              </span>
            )}
            {showCollapsedLabel && (
              <SmoothActionLabel
                text={collapsedLabel}
                variant="slide"
                shimmer={!hasResponseArrived}
                className="font-normal text-[14px] leading-[1.5] tracking-[-0.01em]"
                trailing={
                  !isWaitingForBackend ? (
                    <span className="inline-flex items-center shrink-0 whitespace-nowrap text-[#8e8e93] group-hover/toggle:text-[#5a5a5e] dark:group-hover/toggle:text-[#d1d1d6]">
                      {elapsed >= 5 && !hasResponseArrived && (
                        <span className="font-normal text-[14px] leading-[1.5] tracking-[-0.01em] tabular-nums text-current">
                          {formatDuration(elapsed)}
                        </span>
                      )}
                      <ChevronRightIcon
                        size={14}
                        className={`transition-transform duration-150 ease-out ${
                          elapsed >= 5 && !hasResponseArrived ? "" : "-ml-[5px]"
                        }`}
                      />
                    </span>
                  ) : null
                }
              />
            )}
          </button>
        </div>
      ) : hasResponseArrived ? (
        <div className="w-full">
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="group/toggle inline-flex items-center text-left text-[14px] leading-[1.5] font-normal transition-colors cursor-pointer bg-transparent border-0 p-0 m-0 outline-none text-[#8e8e93] hover:text-[#5a5a5e] dark:text-[#8e8e93] dark:hover:text-[#d1d1d6]"
            title="Click to collapse"
          >
            <span
              className="font-normal tracking-[-0.01em]"
              style={{ fontFamily: "var(--font-thinking)", fontWeight: 400 }}
            >
              {collapsedLabel}
            </span>
            <ChevronRightIcon
              size={14}
              className="ml-[1px] shrink-0 text-[#8e8e93] group-hover/toggle:text-[#5a5a5e] dark:text-[#8e8e93] dark:group-hover/toggle:text-[#d1d1d6] rotate-90 transition-transform duration-150 ease-out"
            />
          </button>

          <AnimatePresence initial={false}>
            {isExpanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden mt-3 space-y-4"
              >
                {visibleSteps.map((step, idx) => {
                  const eventText =
                    step.event || step.runningLabel || step.text;
                  const completionSummary =
                    step.resolvedLabel ||
                    step.completionEvent ||
                    step.execMessage ||
                    step.tool;
                  const isDetailOpen = Boolean(openPhases[step.id || idx]);
                  const action = getStepAction(step);

                  // Concrete sub-steps for this tool (e.g. searching query, read files/sources)
                  let subItems = Array.isArray(step.subSteps)
                    ? [...step.subSteps]
                    : [];
                  if (subItems.length === 0) {
                    if (
                      step.execMessage &&
                      step.execMessage !== eventText &&
                      step.execMessage !== completionSummary
                    ) {
                      subItems.push({
                        text: step.execMessage,
                        stateType: step.stateType,
                      });
                    }
                    if (
                      Array.isArray(sources) &&
                      (step.tool === "search_workspace" ||
                        step.tool === "web_search")
                    ) {
                      sources.forEach((s) => {
                        subItems.push({
                          text: s.domain
                            ? `Read ${s.domain}`
                            : `Read ${s.title || s.url}`,
                          url: s.url,
                          domain: s.domain,
                          title: s.title,
                          stateType: step.stateType,
                        });
                      });
                    }
                  }

                  const hasSubItems = subItems.length > 0;

                  return (
                    <div
                      key={step.id || idx}
                      className="flex flex-col gap-1.5 text-left select-text"
                    >
                      {/* 1. Human Event Narration (Serif, upright regular, off-white #ededed) */}
                      <div
                        style={{ fontFamily: "var(--font-thinking)" }}
                        className="text-[15px] sm:text-[15.5px] leading-relaxed text-[#1a1918] dark:text-[#edece8] select-text"
                      >
                        {eventText}
                      </div>

                      {/* 2. Tool Completion Summary with chevron (Muted #8e8e93, sans-serif) */}
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={
                            hasSubItems
                              ? () => togglePhase(step.id || idx)
                              : action
                                ? (e) => handleStepClick(e, action)
                                : undefined
                          }
                          className="group/toggle inline-flex items-center text-left text-[14px] sm:text-[14.5px] font-light transition-colors cursor-pointer bg-transparent border-0 p-0 m-0 outline-none text-[#8e8e93] hover:text-[#5a5a5e] dark:text-[#8e8e93] dark:hover:text-[#d1d1d6] select-none"
                          title={
                            hasSubItems
                              ? isDetailOpen
                                ? "Click to collapse steps"
                                : "Click to expand steps"
                              : undefined
                          }
                        >
                          <span className="font-light tracking-[-0.01em]">
                            {completionSummary}
                          </span>
                          {hasSubItems && (
                            <ChevronRightIcon
                              size={13}
                              className={`ml-1 text-[#8e8e93] group-hover/toggle:text-[#d1d1d6] transition-transform duration-150 ease-out ${
                                isDetailOpen ? "rotate-90" : ""
                              }`}
                            />
                          )}
                        </button>
                      </div>

                      {/* 3. Expanded concrete sub-steps breakdown with icons (Image 2) */}
                      <AnimatePresence initial={false}>
                        {isDetailOpen && hasSubItems && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{
                              duration: 0.2,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                            className="overflow-hidden mt-1 mb-2"
                          >
                            <div className="border-l border-white/[0.08] ml-1 pl-3.5 py-1 flex flex-col gap-2 max-h-[240px] overflow-y-auto overscroll-contain pr-2 custom-scrollbar text-[13px]">
                              {subItems.map((sub, sIdx) => {
                                const subText =
                                  typeof sub === "string"
                                    ? sub
                                    : sub?.text || "";
                                const subAction = getStepAction(sub);
                                const isClickable = Boolean(subAction);
                                return (
                                  <div
                                    key={sIdx}
                                    onClick={
                                      isClickable
                                        ? (e) => handleStepClick(e, subAction)
                                        : undefined
                                    }
                                    className={`flex items-center gap-2 text-neutral-600 dark:text-[#9c9a95] ${
                                      isClickable
                                        ? "cursor-pointer hover:text-[#007AFF] dark:hover:text-[#2f88ff] transition-colors group"
                                        : ""
                                    }`}
                                    title={subAction?.tooltip}
                                  >
                                    <div className="shrink-0">
                                      <StepIcon step={sub} isLive={false} />
                                    </div>
                                    <span className="truncate">{subText}</span>
                                    {isClickable && (
                                      <span className="text-[10px] text-neutral-400 group-hover:text-[#007AFF] dark:group-hover:text-[#2f88ff] opacity-0 group-hover:opacity-100 transition-opacity">
                                        ↗
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ) : (
        /* Live execution expanded view */
        <div className="w-full select-none text-left">
          <div className="w-full">
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="group/toggle inline-flex items-center gap-2 text-left text-[14px] leading-[1.5] font-normal transition-colors cursor-pointer bg-transparent border-0 p-0 m-0 outline-none text-[#8e8e93] hover:text-[#5a5a5e] dark:text-[#8e8e93] dark:hover:text-[#d1d1d6]"
              title="Click to collapse"
            >
              <ThinkingDotMatrix size={18} />
              <span
                className="font-normal tracking-[-0.01em]"
                style={{ fontFamily: "var(--font-thinking)", fontWeight: 400 }}
              >
                {isResearch
                  ? `Researched for ${formatDuration(elapsed)}`
                  : `Worked for ${formatDuration(elapsed)}`}
              </span>
              <ChevronRightIcon
                size={14}
                className="-ml-[7px] shrink-0 text-[#8e8e93] group-hover/toggle:text-[#d1d1d6] rotate-90 transition-transform duration-150 ease-out"
              />
            </button>

            <div className="overflow-hidden mt-3 space-y-4">
              {/* Any completed steps before the current running step */}
              {visibleSteps
                .filter((s) => !s.isLive && s.status !== "running")
                .map((step, idx) => {
                  const eventText =
                    step.event || step.runningLabel || step.text;
                  const completionSummary =
                    step.resolvedLabel ||
                    step.completionEvent ||
                    step.execMessage ||
                    step.tool;
                  const isDetailOpen = Boolean(openPhases[step.id || idx]);
                  const action = getStepAction(step);
                  const subItems = Array.isArray(step.subSteps)
                    ? step.subSteps
                    : [];
                  const hasSubItems = subItems.length > 0;

                  return (
                    <div
                      key={step.id || idx}
                      className="flex flex-col gap-1.5 text-left select-text"
                    >
                      <div
                        style={{ fontFamily: "var(--font-thinking)" }}
                        className="text-[15px] sm:text-[15.5px] leading-relaxed text-[#1a1918] dark:text-[#edece8] select-text"
                      >
                        {eventText}
                      </div>
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={
                            hasSubItems
                              ? () => togglePhase(step.id || idx)
                              : action
                                ? (e) => handleStepClick(e, action)
                                : undefined
                          }
                          className="group/toggle inline-flex items-center text-left text-[14px] sm:text-[14.5px] font-light transition-colors cursor-pointer bg-transparent border-0 p-0 m-0 outline-none text-[#8e8e93] hover:text-[#5a5a5e] dark:text-[#8e8e93] dark:hover:text-[#d1d1d6] select-none"
                        >
                          <span className="font-light tracking-[-0.01em]">
                            {completionSummary}
                          </span>
                          {hasSubItems && (
                            <ChevronRightIcon
                              size={13}
                              className={`ml-1 text-[#8e8e93] group-hover/toggle:text-[#d1d1d6] transition-transform duration-150 ease-out ${
                                isDetailOpen ? "rotate-90" : ""
                              }`}
                            />
                          )}
                        </button>
                      </div>

                      {/* Expanded concrete sub-steps breakdown with icons (matching Image 2) */}
                      <AnimatePresence initial={false}>
                        {isDetailOpen && hasSubItems && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{
                              duration: 0.2,
                              ease: [0.16, 1, 0.3, 1],
                            }}
                            className="overflow-hidden mt-1 mb-2"
                          >
                            <div className="border-l border-white/[0.08] ml-1 pl-3.5 py-1 flex flex-col gap-2 max-h-[240px] overflow-y-auto overscroll-contain pr-2 custom-scrollbar text-[13px]">
                              {subItems.map((sub, sIdx) => {
                                const subText =
                                  typeof sub === "string"
                                    ? sub
                                    : sub?.text || "";
                                const subAction = getStepAction(sub);
                                const isClickable = Boolean(subAction);
                                return (
                                  <div
                                    key={sIdx}
                                    onClick={
                                      isClickable
                                        ? (e) => handleStepClick(e, subAction)
                                        : undefined
                                    }
                                    className={`flex items-center gap-2 text-neutral-600 dark:text-[#9c9a95] ${
                                      isClickable
                                        ? "cursor-pointer hover:text-[#007AFF] dark:hover:text-[#2f88ff] transition-colors group"
                                        : ""
                                    }`}
                                    title={subAction?.tooltip}
                                  >
                                    <div className="shrink-0">
                                      <StepIcon step={sub} isLive={false} />
                                    </div>
                                    <span className="truncate">{subText}</span>
                                    {isClickable && (
                                      <span className="text-[10px] text-neutral-400 group-hover:text-[#007AFF] dark:group-hover:text-[#2f88ff] opacity-0 group-hover:opacity-100 transition-opacity">
                                        ↗
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}

              {/* Active Running Step: Event on Line 1, Shimmer shifted on Tool on Line 2 (Exact match to uploaded image) */}
              <div className="flex flex-col gap-1.5 text-left select-text">
                {/* Line 1: Human Event Narration (Serif, upright regular, #ededed) */}
                <div
                  style={{ fontFamily: "var(--font-thinking)" }}
                  className="text-[15px] sm:text-[15.5px] leading-relaxed text-[#1a1918] dark:text-[#edece8] select-text"
                >
                  {activeLiveEvent}
                </div>

                {/* Line 2: Tool with Shimmer Effect (Shimmer shifted on tool!) */}
                {runningToolActionText &&
                  runningToolActionText !== activeLiveEvent && (
                    <div className="flex items-center gap-2 text-[14px] sm:text-[14.5px] text-neutral-400 dark:text-[#9c9a95]">
                      <div className="shrink-0">
                        <StepIcon
                          step={runningStep || { tool: "web_search" }}
                          isLive={true}
                        />
                      </div>
                      <PerCharShimmer
                        text={runningToolActionText}
                        className="font-light tracking-[-0.01em]"
                      />
                    </div>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default React.memo(WorkingProcessAccordion);
