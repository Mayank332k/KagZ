import React, {
  useState,
  useRef,
  useEffect,
  useContext,
  useMemo,
  useCallback,
} from "react";
import { createPortal } from "react-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Edit03Icon,
  ExpandIcon,
} from "@hugeicons/core-free-icons";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  ChatContext,
  ChatStreamContext,
} from "../../context/ChatContextDefinition";
import { EditorContext } from "../../context/EditorContext";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../hooks/useAuth";
import { chatAPI } from "../../services/api";
import { useChatScroll } from "../../hooks/useChatScroll";
import { useKeyboardInset } from "../../hooks/useKeyboardInset";
import MarkdownRenderer from "../UI/MarkdownRenderer";
import CopyIcon from "../UI/CopyIcon";
import NewChatIcon from "../UI/NewChatIcon";
import KagzIcon from "../UI/KagzIcon";
import PlusIcon from "../UI/PlusIcon";
import SourcesIcon from "../UI/SourcesIcon";
import ChevronRightIcon from "../UI/ChevronRightIcon";
import DownArrowIcon from "../UI/DownArrowIcon";
import PageIcon from "../UI/PageIcon";
import QuoteIcon from "../UI/QuoteIcon";
import SidebarToggleIcon from "../UI/SidebarToggleIcon";
import MobileBottomNav from "../UI/MobileBottomNav";
import KagzMascot from "../UI/KagzMascot";
import { parseInlineMarkdown } from "./InteractiveChoiceCard";
import SourcesSidebar from "./SourcesSidebar";
import ChatComposer, { parseInteractiveChoice } from "./ChatComposer";
import { AssistantSuggestedConnectors } from "../Connectors/SuggestedConnectorCard";
import { useComposioConnections } from "../../hooks/useComposioConnections";
import { COMPOSIO_TOOLKITS } from "../../utils/composio";
import WorkingProcessAccordion from "./WorkingProcessAccordion";
import {
  parseThoughtAndContent,
  getComposioPlatform,
  isComposioTool,
} from "../../utils/thoughtParser";
import { AVAILABLE_TOOLS } from "./ToolMentionMenu";
import "./AIChat.css";

// MarkdownRenderer imported from UI

// Message action toolbar for assistant result cards

const formatSource = (rawSrc) => {
  const src =
    typeof rawSrc === "string" ? { url: rawSrc, title: rawSrc } : rawSrc || {};
  if (src.url) {
    try {
      const normalizedUrl =
        src.url.startsWith("http://") || src.url.startsWith("https://")
          ? src.url
          : `https://${src.url}`;
      const parsed = new URL(normalizedUrl);
      const domain = parsed.hostname.replace(/^www\./, "");
      const domainMap = {
        "nobroker.in": "NoBroker",
        "economictimes.indiatimes.com": "The Economic Times",
        "ilovenavimumbai.com": "I Love Navi Mumbai",
        "tavily.com": "Tavily",
        "github.com": "GitHub",
        "wikipedia.org": "Wikipedia",
        "en.wikipedia.org": "Wikipedia",
        "medium.com": "Medium",
        "nytimes.com": "The New York Times",
        "youtube.com": "YouTube",
      };
      const parts = domain.split(".");
      const baseName = parts.length > 2 ? parts[parts.length - 2] : parts[0];
      const siteName =
        domainMap[domain] ||
        baseName.charAt(0).toUpperCase() + baseName.slice(1);
      return {
        domain,
        siteName,
        isWeb: true,
        title: src.title || domain,
        url: normalizedUrl,
      };
    } catch {
      const fallbackUrl =
        src.url.startsWith("http://") || src.url.startsWith("https://")
          ? src.url
          : `https://${src.url}`;
      return {
        domain: "web",
        siteName: "Web",
        isWeb: true,
        title: src.title || "Web Result",
        url: fallbackUrl,
      };
    }
  }

  if (src.type === "connector" || src.domain === "connector") {
    return {
      domain: "connector",
      type: "connector",
      platform: src.platform || null,
      siteName: src.siteName || "Connector",
      isWeb: false,
      title: src.title || "Connector",
      url: src.url,
    };
  }

  if (src.type === "memory" || src.domain === "memory") {
    return {
      domain: "memory",
      type: "memory",
      siteName: "Memory",
      isWeb: false,
      title: src.title || "Memory",
    };
  }

  return {
    domain: "workspace",
    siteName: "Workspace Note",
    isWeb: false,
    title: src.title || "Untitled Note",
    pageId: src.pageId || src._id || src.id,
  };
};

const SourcesSheetContext = React.createContext({
  openSources: () => {},
});

const MessageActions = ({ content, timestamp, isLatest, sources }) => {
  const { openSources } = useContext(SourcesSheetContext);
  const {
    isPageOpen,
    appendContent,
    workspaceTree,
    triggerSidebarRefresh,
    activePage,
  } = useContext(EditorContext);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [isCreatingPage, setIsCreatingPage] = useState(false);
  const isCreatingPageRef = useRef(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!showAddMenu) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowAddMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showAddMenu]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };

  const handleAddToCurrentPage = () => {
    appendContent(content);
    const targetTitle =
      activePage?.title && activePage.title !== "Untitled"
        ? activePage.title
        : "Current page";
    showToast(`Added to "${targetTitle}"`, "success");
  };

  const handleCreateNewPage = async () => {
    if (isCreatingPageRef.current || isCreatingPage) return;
    isCreatingPageRef.current = true;
    setIsCreatingPage(true);
    try {
      let workspaceId = workspaceTree?.[0]?.id;

      if (!workspaceId) {
        const { workspacesAPI } = await import("../../services/api");
        const resWs = await workspacesAPI.getAll();
        const workspaces = resWs.data?.workspaces || [];
        workspaceId = workspaces.length > 0 ? workspaces[0]._id : null;
      }

      const title =
        content.substring(0, 30).split("\n")[0].replace(/[#*`]/g, "").trim() ||
        "AI Note";

      const { pagesAPI } = await import("../../services/api");
      const resPage = await pagesAPI.create({
        title,
        content,
        workspaceId,
      });

      if (resPage.data?.success) {
        const newPage = resPage.data.page;
        triggerSidebarRefresh?.();
        const event = new CustomEvent("optimistic-add-page", {
          detail: {
            ...newPage,
            type: "page",
            path: `/dashboard/page/${newPage._id}`,
          },
        });
        window.dispatchEvent(event);
        showToast(`Created new page: "${title}"`, "success");
        navigate(`/dashboard/page/${newPage._id}`);
      }
    } catch (err) {
      console.error("Failed to create page:", err);
      showToast("Failed to create page", "error");
    } finally {
      isCreatingPageRef.current = false;
      setIsCreatingPage(false);
    }
  };

  const formattedTime = (() => {
    if (!timestamp) return "";
    try {
      const d = new Date(timestamp);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch {
      return "";
    }
  })();

  return (
    <motion.div
      initial={isLatest ? { opacity: 0, y: -4 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 320, damping: 28, mass: 0.8 }}
      className={`flex items-center gap-1.5 mt-2 select-none transition-opacity duration-200 ${isLatest ? "opacity-100" : "opacity-100 sm:opacity-0 sm:group-hover/msg:opacity-100"}`}
    >
      {/* Copy */}
      <button
        onClick={handleCopy}
        className="w-6 h-6 flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#55524d] dark:text-[#c9c6c0] hover:text-black dark:hover:text-white transition-colors cursor-pointer"
        title={copied ? "Copied!" : "Copy"}
        aria-label="Copy"
      >
        {copied ? (
          <span className="material-symbols-outlined text-[13px] leading-none select-none text-green-500">
            check
          </span>
        ) : (
          <CopyIcon size={13.5} className="select-none" />
        )}
      </button>

      {/* Add to page / Options popup */}
      <div className="relative" ref={menuRef}>
        <button
          onClick={() => {
            if (isPageOpen) {
              setShowAddMenu((prev) => !prev);
            } else {
              handleCreateNewPage();
            }
          }}
          className={`w-6.5 h-6.5 flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#55524d] dark:text-[#c9c6c0] hover:text-black dark:hover:text-white transition-colors cursor-pointer ${showAddMenu ? "bg-black/10 dark:bg-white/10 text-black dark:text-white" : ""}`}
          title={isPageOpen ? "Add options" : "Create new page with this note"}
          aria-label="Add to page"
        >
          <PlusIcon size={14} className="select-none" />
        </button>

        <AnimatePresence>
          {showAddMenu && (
            <motion.div
              role="listbox"
              initial={{ opacity: 0, scale: 0.96, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="absolute left-0 bottom-full mb-1.5 z-50 min-w-[220px] p-1 rounded-[6px] bg-white dark:bg-[#202020] border border-[#f0efed] dark:border-[#2c2c2b] shadow-[0_4px_16px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)] flex flex-col gap-0.5 select-none"
            >
              <button
                type="button"
                role="option"
                onClick={() => {
                  setShowAddMenu(false);
                  handleAddToCurrentPage();
                }}
                className="flex items-center gap-2 h-[30px] px-2 rounded-[4px] hover:bg-black/[0.031] dark:hover:bg-white/[0.055] text-[#2c2c2b] dark:text-[#f0efed] text-[14px] leading-[16.8px] transition-colors text-left cursor-pointer"
              >
                <div className="w-5 h-5 flex items-center justify-center text-[#7d7a75] dark:text-[#a19e99] shrink-0">
                  <span className="material-symbols-outlined text-[16px] leading-none select-none">
                    post_add
                  </span>
                </div>
                <span className="truncate flex-1">
                  Add to{" "}
                  <strong className="font-medium text-[#2c2c2b] dark:text-[#f0efed]">
                    {activePage?.title && activePage.title !== "Untitled"
                      ? activePage.title
                      : "Current page"}
                  </strong>
                </span>
              </button>

              <button
                type="button"
                role="option"
                onClick={() => {
                  setShowAddMenu(false);
                  handleCreateNewPage();
                }}
                className="flex items-center gap-2 h-[30px] px-2 rounded-[4px] hover:bg-black/[0.031] dark:hover:bg-white/[0.055] text-[#2c2c2b] dark:text-[#f0efed] text-[14px] leading-[16.8px] transition-colors text-left cursor-pointer"
              >
                <div className="w-5 h-5 flex items-center justify-center text-[#7d7a75] dark:text-[#a19e99] shrink-0">
                  <span className="material-symbols-outlined text-[16px] leading-none select-none">
                    note_add
                  </span>
                </div>
                <span className="truncate flex-1">Create new page</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Sources button (only shown when sources exist) */}
      {sources && sources.length > 0 && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            const formattedSources = sources.map(formatSource);
            openSources(formattedSources);
          }}
          className="w-6.5 h-6.5 flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#55524d] dark:text-[#c9c6c0] hover:text-black dark:hover:text-white transition-colors cursor-pointer"
          title={`View ${sources.length} sources`}
          aria-label="View sources"
        >
          <SourcesIcon
            size={15}
            strokeWidth={1.8}
            className="select-none text-current"
          />
        </button>
      )}

      {/* Timestamp */}
      {formattedTime && (
        <span className="text-[12px] text-gray-400 dark:text-[#7d7a75] font-normal tracking-tight ml-1 select-none">
          {formattedTime}
        </span>
      )}
    </motion.div>
  );
};

const UserMessageActions = ({ content, timestamp }) => {
  const { setQuery } = useContext(ChatContext);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };

  const formattedTime = (() => {
    if (!timestamp) return "";
    try {
      const d = new Date(timestamp);
      if (isNaN(d.getTime())) return "";
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    } catch {
      return "";
    }
  })();

  return (
    <div className="flex items-center gap-1 mt-1 px-1 opacity-0 group-hover/msg:opacity-100 transition-opacity duration-200 select-none">
      {formattedTime && (
        <span className="text-[11px] font-sans text-gray-400 dark:text-neutral-500 mr-0.5">
          {formattedTime}
        </span>
      )}
      <button
        type="button"
        onClick={() => setQuery(content)}
        className="p-1 rounded-[5px] text-[#77736d] hover:text-[#2c2a27] dark:text-[#b8b5af] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer flex items-center justify-center"
        title="Edit message"
        aria-label="Edit message"
      >
        <HugeiconsIcon icon={Edit03Icon} size={14} className="select-none" />
      </button>
      <button
        type="button"
        onClick={handleCopy}
        className="p-1 rounded-[5px] text-[#77736d] hover:text-[#2c2a27] dark:text-[#b8b5af] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer flex items-center justify-center"
        title={copied ? "Copied!" : "Copy"}
        aria-label="Copy message"
      >
        {copied ? (
          <span className="material-symbols-outlined text-[12.5px] leading-none select-none text-green-500">
            check
          </span>
        ) : (
          <CopyIcon size={13} className="select-none" />
        )}
      </button>
    </div>
  );
};

const USER_PROMPT_COLLAPSE_HEIGHT = 240;

/**
 * Long user prompts are clamped to a fixed height with a soft fade and a
 * chevron toggle, so the conversation stays readable.
 */
const CollapsibleUserPrompt = ({ children }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const contentRef = useRef(null);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;

    const measure = () => {
      setIsOverflowing(el.scrollHeight > USER_PROMPT_COLLAPSE_HEIGHT + 2);
    };

    measure();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isCollapsed = isOverflowing && !isExpanded;
  const fadeMask =
    "linear-gradient(to bottom, #000 calc(100% - 36px), transparent 100%)";

  return (
    <div>
      <div
        className="overflow-hidden"
        style={{
          maxHeight: isCollapsed
            ? `${USER_PROMPT_COLLAPSE_HEIGHT}px`
            : undefined,
          maskImage: isCollapsed ? fadeMask : undefined,
          WebkitMaskImage: isCollapsed ? fadeMask : undefined,
        }}
      >
        <div ref={contentRef}>{children}</div>
      </div>

      {isOverflowing && (
        <div className="flex justify-center mt-1">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            aria-expanded={isExpanded}
            aria-label={isExpanded ? "Collapse message" : "Expand message"}
            title={isExpanded ? "Collapse message" : "Expand message"}
            className="w-7 h-7 -mb-1 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-800 dark:text-neutral-400 dark:hover:text-neutral-100 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ChevronRightIcon
              size={15}
              className={`transition-transform duration-200 ${isExpanded ? "-rotate-90" : "rotate-90"}`}
            />
          </button>
        </div>
      )}
    </div>
  );
};

const parseUserToolMessage = (content) => {
  if (!content || typeof content !== "string") {
    return { tool: null, cleanContent: content || "" };
  }

  // 1. Check Deep Research
  const researchMatch = content.match(
    /^(?:@research\b|(?:Research deeply|Deep research):)\s*/i,
  );
  if (researchMatch) {
    const researchTool = AVAILABLE_TOOLS.find((t) => t.id === "research");
    return {
      tool: researchTool,
      cleanContent: content.slice(researchMatch[0].length),
    };
  }

  // 2. Check Web Search
  const webMatch = content.match(/^(?:@web\b|(?:Search web|Web search):)\s*/i);
  if (webMatch) {
    const webTool = AVAILABLE_TOOLS.find((t) => t.id === "web");
    return {
      tool: webTool,
      cleanContent: content.slice(webMatch[0].length),
    };
  }

  // 3. Check Workspace Search
  const workspaceMatch = content.match(
    /^(?:@workspace\b|(?:Search workspace|Workspace search):)\s*/i,
  );
  if (workspaceMatch) {
    const workspaceTool = AVAILABLE_TOOLS.find((t) => t.id === "workspace");
    return {
      tool: workspaceTool,
      cleanContent: content.slice(workspaceMatch[0].length),
    };
  }

  return { tool: null, cleanContent: content };
};

const MessageSkeletonLoader = ({ isRightPanel = false }) => (
  <div
    className={`w-full flex flex-col gap-3 py-2 animate-pulse ${isRightPanel ? "px-1" : ""}`}
  >
    {/* Assistant message skeleton */}
    <div className="flex items-start gap-2.5 w-full">
      <div className="shrink-0 pt-1">
        <div className="w-5 h-5 rounded-full bg-black/10 dark:bg-white/10" />
      </div>
      <div className="flex flex-col gap-2 flex-1 max-w-[78%] pt-1">
        <div className="h-3.5 bg-black/[0.08] dark:bg-white/10 rounded-md w-3/4" />
        <div className="h-3.5 bg-black/[0.06] dark:bg-white/[0.07] rounded-md w-1/2" />
      </div>
    </div>
    {/* User message skeleton */}
    <div className="flex flex-col items-end w-full">
      <div className="h-8 bg-black/[0.06] dark:bg-white/10 rounded-[20px] w-44 max-w-[70%]" />
    </div>
    {/* Another Assistant message skeleton */}
    <div className="flex items-start gap-2.5 w-full">
      <div className="shrink-0 pt-1">
        <div className="w-5 h-5 rounded-full bg-black/10 dark:bg-white/10" />
      </div>
      <div className="flex flex-col gap-2 flex-1 max-w-[85%] pt-1">
        <div className="h-3.5 bg-black/[0.08] dark:bg-white/10 rounded-md w-5/6" />
        <div className="h-3.5 bg-black/[0.06] dark:bg-white/[0.07] rounded-md w-3/5" />
      </div>
    </div>
  </div>
);

function useStreamFooterReady(isActiveStreaming) {
  const wasStreamingRef = useRef(isActiveStreaming);
  const [settledAfterStream, setSettledAfterStream] = useState(
    () => !isActiveStreaming,
  );

  useEffect(() => {
    if (isActiveStreaming) {
      wasStreamingRef.current = true;
      return undefined;
    }
    if (wasStreamingRef.current) {
      wasStreamingRef.current = false;
      const timer = setTimeout(() => setSettledAfterStream(true), 220);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isActiveStreaming]);

  return !isActiveStreaming && settledAfterStream;
}

const ChatMessageItem = React.memo(
  ({
    msg,
    idx,
    isLatest,
    isStreaming,
    isChoiceResolved = false,
    resolvedAnswer = null,
    composio = null,
    onConnectorError = null,
    onUseConnector = null,
    variant = "compact",
  }) => {
    const isMain = variant === "main";
    const isLatestStreaming = isStreaming && isLatest;
    const isFooterReady = useStreamFooterReady(isLatestStreaming);
    const { openSources } = useContext(SourcesSheetContext);

    const { thoughts, finalContent, isThinkingTagActive } = useMemo(() => {
      if (msg.role !== "assistant")
        return {
          thoughts: [],
          finalContent: msg.content,
          isThinkingTagActive: false,
        };
      const parsed = parseThoughtAndContent(msg.content);
      const combined = [
        ...(Array.isArray(msg.thoughts) ? msg.thoughts : []),
        ...(parsed.thoughts || []),
      ];
      const uniqueThoughts = Array.from(
        new Set(
          combined
            .map((t) => (typeof t === "string" ? t.trim() : ""))
            .filter(Boolean),
        ),
      );
      return {
        thoughts: uniqueThoughts,
        finalContent: parsed.finalContent,
        isThinkingTagActive:
          parsed.isThinkingTagActive || Boolean(msg.isThinkingActive),
      };
    }, [msg.content, msg.role, msg.thoughts, msg.isThinkingActive]);

    const hasWorkingProcess = Boolean(
      msg.role === "assistant" &&
      ((Array.isArray(msg.workingSteps) && msg.workingSteps.length > 0) ||
        (Array.isArray(msg.sources) && msg.sources.length > 0) ||
        Boolean(msg.researchData)),
    );

    const choiceData = useMemo(
      () =>
        msg.role === "assistant" ? parseInteractiveChoice(msg.content) : null,
      [msg.content, msg.role],
    );

    const allSources = useMemo(() => {
      if (Array.isArray(msg.sources) && msg.sources.length > 0)
        return msg.sources;
      if (
        Array.isArray(msg.researchData?.sources) &&
        msg.researchData.sources.length > 0
      )
        return msg.researchData.sources;
      if (Array.isArray(msg.workingSteps)) {
        const extracted = msg.workingSteps
          .filter((s) => s && (s.url || (s.type === "execution" && s.domain)))
          .map((s) => ({ url: s.url, title: s.text, domain: s.domain }));
        if (extracted.length > 0) return extracted;
      }
      return [];
    }, [msg.sources, msg.researchData, msg.workingSteps]);

    const displayAnswer = resolvedAnswer
      ? resolvedAnswer.replace(/^Delete task:\s*/i, "")
      : "";

    if (msg.role === "user") {
      const isChoiceResp = Boolean(msg.isChoiceResponse);

      if (isChoiceResp) {
        return null;
      }

      const { tool, cleanContent } = parseUserToolMessage(msg.content);

      const isNewlySent = isMain
        ? isLatest || (!msg._id && !msg.id && !msg.createdAt)
        : !msg._id && !msg.id && !msg.createdAt;
      return (
        <motion.div
          data-role="user"
          data-msg-index={idx}
          initial={
            isNewlySent ? { opacity: 0, x: -28, y: 44, scale: 0.92 } : false
          }
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          transition={{
            type: "spring",
            stiffness: 200,
            damping: 22,
            mass: 1.05,
            opacity: { duration: 0.18, ease: "easeOut" },
          }}
          style={{ transformOrigin: "bottom right" }}
          className={
            isMain
              ? "message-row user group/msg flex flex-col items-end will-change-transform"
              : "flex flex-col items-end group/msg will-change-transform"
          }
        >
          <div
            className={
              isMain
                ? "message-bubble-user"
                : "bg-[rgba(30,64,175,0.3)] text-gray-800 dark:text-gray-200 text-[13.5px] px-4 py-2 rounded-[12px] max-w-[85%] leading-normal shadow-sm [&_p]:mb-0"
            }
          >
            {msg.pageContext?.title && (
              <div className="inline-flex items-center gap-1.5 mb-1 px-2.5 py-0.5 rounded-[6px] bg-black/5 dark:bg-white/10 text-[12px] font-medium text-gray-600 dark:text-gray-300 select-none">
                <PageIcon
                  size={16}
                  className="shrink-0 text-current select-none"
                />
                <span className="truncate max-w-[220px]">
                  {msg.pageContext.title}
                </span>
              </div>
            )}
            <CollapsibleUserPrompt>
              {tool ? (
                <div className="flex flex-wrap items-baseline gap-x-1.5 [&_p]:inline [&_p]:mb-0">
                  <span
                    className="inline-flex items-center gap-1 font-medium select-none shrink-0"
                    style={{ color: tool.iconColor || "#007AFF" }}
                  >
                    {tool.icon &&
                      (typeof tool.icon === "function" ? (
                        <tool.icon size={14} className="shrink-0" />
                      ) : (
                        <HugeiconsIcon
                          icon={tool.icon}
                          size={14}
                          strokeWidth={2}
                          className="shrink-0"
                        />
                      ))}
                    <span>{tool.label}</span>
                  </span>
                  <MarkdownRenderer content={cleanContent} />
                </div>
              ) : (
                <MarkdownRenderer content={msg.content} />
              )}
            </CollapsibleUserPrompt>
          </div>
          <UserMessageActions
            content={cleanContent || msg.content}
            timestamp={msg.createdAt || msg.timestamp}
          />
        </motion.div>
      );
    }

    return (
      <div
        data-role="assistant"
        data-msg-index={idx}
        className={
          isMain
            ? `message-row assistant group/msg w-full ${isLatest ? "min-h-[calc(100vh-280px)]" : ""}`
            : `flex flex-col items-start group/msg w-full ${isLatest ? "min-h-[calc(100%-120px)]" : ""}`
        }
      >
        <div
          className={
            isMain
              ? "message-bubble-assistant w-full min-w-0"
              : "bg-transparent text-gray-800 dark:text-gray-200 text-[15px] py-0.5 max-w-[100%] leading-relaxed w-full min-w-0"
          }
        >
          {/* Continuous unified thinking + tool header with traveling chevron */}
          {(hasWorkingProcess ||
            (finalContent === "" && isLatestStreaming)) && (
            <WorkingProcessAccordion
              steps={msg.workingSteps}
              sources={msg.sources}
              researchData={msg.researchData}
              status={msg.status}
              stateType={msg.stateType}
              isStreaming={isLatestStreaming}
              duration={msg.workingDuration}
              startedAt={msg.startedAt}
              hasVisibleContent={Boolean(
                finalContent && finalContent.trim().length > 0,
              )}
              thoughts={thoughts}
              finalContent={finalContent}
              onOpenSources={openSources}
              stoppedByUser={Boolean(msg.stoppedByUser)}
            />
          )}

          {isMain ? (
            <div className="markdown-content">
              {finalContent && (
                <MarkdownRenderer
                  content={finalContent}
                  isStreaming={isLatestStreaming && !isThinkingTagActive}
                />
              )}
            </div>
          ) : (
            finalContent && (
              <div className="text-[15px] leading-relaxed">
                <MarkdownRenderer
                  content={finalContent}
                  isStreaming={isLatestStreaming && !isThinkingTagActive}
                />
              </div>
            )
          )}

          <AssistantSuggestedConnectors
            content={finalContent}
            isStreaming={isLatestStreaming}
            composio={composio}
            onError={onConnectorError}
            onUse={onUseConnector}
          />

          {/* Inline Resolved Choice */}
          {isChoiceResolved && (
            <div
              data-choice-resolved="true"
              className="mt-3 inline-flex flex-col gap-1.5 p-3 rounded-[12px] bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] text-[13.5px] max-w-full"
            >
              {choiceData.question &&
                (!finalContent ||
                  !finalContent
                    .toLowerCase()
                    .includes(choiceData.question.toLowerCase().trim())) && (
                  <div className="text-[13px] text-[#2C2C2B] dark:text-[#E8E8E8] font-normal leading-snug">
                    <span
                      dangerouslySetInnerHTML={{
                        __html: parseInlineMarkdown(choiceData.question),
                      }}
                    />
                  </div>
                )}
              <div className="flex items-center gap-2">
                <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <span className="material-symbols-outlined text-[13px] leading-none font-bold select-none">
                    check
                  </span>
                </div>
                <span className="text-[#8E8B86] dark:text-[#8A8A8A] text-[12.5px] font-normal">
                  Selected:
                </span>
                <span className="font-medium text-[13px] text-[#2C2C2B] dark:text-[#E8E8E8]">
                  <span
                    dangerouslySetInnerHTML={{
                      __html: parseInlineMarkdown(displayAnswer),
                    }}
                  />
                </span>
              </div>
            </div>
          )}

          {finalContent && isFooterReady && (
            <MessageActions
              content={finalContent || msg.content}
              timestamp={msg.createdAt || msg.timestamp}
              isLatest={isLatest}
              sources={allSources}
            />
          )}
        </div>
      </div>
    );
  },
);

const SelectionQuotePill = ({ containerRef, onQuote }) => {
  const [pillState, setPillState] = useState(null);
  const pillRef = useRef(null);

  const getSelectionInMessage = useCallback(() => {
    if (typeof window === "undefined") return null;
    const container = containerRef?.current;
    const sel = window.getSelection();
    if (!container || !sel || sel.isCollapsed || sel.rangeCount === 0)
      return null;

    const text = sel.toString().trim();
    if (!text) return null;

    const toElement = (node) =>
      node?.nodeType === 3 ? node.parentElement : node;
    const anchorEl = toElement(sel.anchorNode);
    const focusEl = toElement(sel.focusNode);
    if (!anchorEl || !focusEl) return null;
    if (!container.contains(anchorEl) || !container.contains(focusEl))
      return null;

    const inMessage = (el) =>
      Boolean(el.closest('[data-role="assistant"], [data-role="user"]'));
    if (!inMessage(anchorEl) || !inMessage(focusEl)) return null;
    if (
      anchorEl.closest("textarea, input") ||
      focusEl.closest("textarea, input")
    )
      return null;

    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;

    const placeBelow = rect.top <= 52;
    const x = Math.min(
      Math.max(rect.left + rect.width / 2, 56),
      window.innerWidth - 56,
    );
    const y = placeBelow ? rect.bottom + 8 : rect.top - 8;
    return { text, x, y, placeBelow };
  }, [containerRef]);

  useEffect(() => {
    const updateFromSelection = () => {
      requestAnimationFrame(() => {
        const next = getSelectionInMessage();
        if (next) {
          setPillState({ ...next, fromCopy: false });
        } else {
          setPillState((prev) => (prev?.fromCopy ? prev : null));
        }
      });
    };

    const handleSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.toString().trim()) {
        setPillState((prev) => (prev?.fromCopy ? prev : null));
      }
    };

    const handleMouseDown = (e) => {
      if (pillRef.current?.contains(e.target)) return;
      setPillState((prev) => (prev?.fromCopy ? null : prev));
    };

    document.addEventListener("mouseup", updateFromSelection);
    document.addEventListener("touchend", updateFromSelection);
    document.addEventListener("selectionchange", handleSelectionChange);
    document.addEventListener("mousedown", handleMouseDown);
    return () => {
      document.removeEventListener("mouseup", updateFromSelection);
      document.removeEventListener("touchend", updateFromSelection);
      document.removeEventListener("selectionchange", handleSelectionChange);
      document.removeEventListener("mousedown", handleMouseDown);
    };
  }, [getSelectionInMessage]);

  useEffect(() => {
    const container = containerRef?.current;
    if (!container) return undefined;

    const handleCopy = () => {
      const next = getSelectionInMessage();
      if (next) {
        setPillState({ ...next, fromCopy: true });
      }
    };
    const handleScroll = () => setPillState(null);

    container.addEventListener("copy", handleCopy);
    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("copy", handleCopy);
      container.removeEventListener("scroll", handleScroll);
    };
  }, [containerRef, getSelectionInMessage]);

  useEffect(() => {
    if (!pillState?.fromCopy) return undefined;
    const timer = setTimeout(() => setPillState(null), 6000);
    return () => clearTimeout(timer);
  }, [pillState]);

  if (!pillState || typeof document === "undefined") return null;

  return createPortal(
    <button
      ref={pillRef}
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        onQuote?.(pillState.text);
        window.getSelection()?.removeAllRanges();
        setPillState(null);
      }}
      style={{
        left: `${pillState.x}px`,
        top: `${pillState.y}px`,
        transform: pillState.placeBelow
          ? "translate(-50%, 0)"
          : "translate(-50%, -100%)",
      }}
      className="fixed z-[9999] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#3584e0] text-white border border-white/15 shadow-[0_6px_20px_rgba(0,0,0,0.28)] text-[12px] font-medium leading-none cursor-pointer hover:bg-[#2a75cc] hover:scale-[1.03] active:scale-[0.97] transition-all select-none"
      title="Quote in reply"
      aria-label="Quote selected text"
    >
      <QuoteIcon size={12} className="shrink-0 opacity-90" />
      <span>Quote</span>
    </button>,
    document.body,
  );
};

const AIChat = ({ isRightPanel = false }) => {
  const {
    messages,
    isStreaming,
    sendMessage,
    clearChat,
    setIsRightChatOpen,
    isLoadingMore,
    hasMore,
    fetchMoreMessages,
    loadSession,
    sessionId,
    selectedModel,
    setSelectedModel,
    isThinking,
    setIsThinking,
  } = useContext(ChatContext);
  const streamingMessage = useContext(ChatStreamContext);
  const {
    toggleSidebar,
    isSidebarCollapsed,
    isMobileSidebarOpen,
    peekSidebar,
  } = useContext(EditorContext) || {};
  const { user } = useAuth();

  const textareaRef = useRef(null);
  const chatScrollRef = useRef(null);
  const titleDropdownRef = useRef(null);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const composio = useComposioConnections({ enabled: true });
  const handleConnectorError = useCallback(
    (message) => showToast(message, "error"),
    [showToast],
  );
  const handleUseConnector = useCallback(
    (_toolkit, name) => {
      if (isStreaming) return;
      sendMessage(
        `I've connected ${name}. Please go ahead with my previous request.`,
      );
    },
    [isStreaming, sendMessage],
  );

  const [isTitleMenuOpen, setIsTitleMenuOpen] = useState(false);
  const [recentSessions, setRecentSessions] = useState([]);
  const [quotedState, setQuotedState] = useState({
    sessionId: null,
    items: [],
  });
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 640,
  );

  const quotedItems =
    quotedState.sessionId === (sessionId ?? null) ? quotedState.items : [];

  const removeQuotedItem = useCallback((id) => {
    setQuotedState((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.id !== id),
    }));
  }, []);

  const clearQuotedItems = useCallback(() => {
    setQuotedState({ sessionId: null, items: [] });
  }, []);

  const handleQuoteText = useCallback(
    (text) => {
      const trimmed = text?.trim();
      if (!trimmed) return;
      const activeSid = sessionId ?? null;
      setQuotedState((prev) => {
        const currentItems = prev.sessionId === activeSid ? prev.items : [];
        if (currentItems.some((item) => item.text === trimmed)) return prev;
        return {
          sessionId: activeSid,
          items: [
            ...currentItems,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              text: trimmed,
            },
          ],
        };
      });
      requestAnimationFrame(() => textareaRef.current?.focus());
    },
    [sessionId],
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mql = window.matchMedia("(max-width: 639px)");
    const onChange = (e) => setIsMobileViewport(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const activeChatTitle = useMemo(() => {
    if (messages && messages.length > 0) {
      const firstUserMsg = messages.find((m) => m.role === "user");
      if (firstUserMsg && firstUserMsg.content) {
        const clean = firstUserMsg.content.trim().replace(/^#+\s*/, "");
        return clean.length > 38 ? clean.slice(0, 38) + "..." : clean;
      }
    }
    return "New Chat";
  }, [messages]);

  // Click outside to close title dropdown
  useEffect(() => {
    if (!isTitleMenuOpen) return;
    const handleClickOutside = (e) => {
      if (
        titleDropdownRef.current &&
        !titleDropdownRef.current.contains(e.target)
      ) {
        setIsTitleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isTitleMenuOpen]);

  // Load recent sessions when title dropdown opens
  useEffect(() => {
    if (isTitleMenuOpen) {
      chatAPI
        .getSessions()
        .then((res) => {
          if (res.data?.sessions) {
            setRecentSessions(res.data.sessions);
          }
        })
        .catch((err) => console.warn("Failed to load recent sessions:", err));
    }
  }, [isTitleMenuOpen]);

  const greetings = useMemo(() => {
    const hour = new Date().getHours();
    const rawName =
      (user?.name || user?.username || "").trim().split(/\s+/)[0] || "";
    const firstName = rawName
      ? rawName.charAt(0).toUpperCase() + rawName.slice(1)
      : "";
    const withName = (text) => (firstName ? `${text}, ${firstName}` : text);

    if (hour >= 5 && hour < 12) {
      return [
        withName("Good morning"),
        firstName
          ? `Fresh start, ${firstName} — what's first?`
          : "Fresh start — what's first?",
        "Morning thoughts, clear canvas",
        "Ready to map out your day?",
        "Search anything across your workspace",
      ];
    }

    if (hour >= 12 && hour < 17) {
      return [
        withName("Good afternoon"),
        firstName ? `In the zone, ${firstName}?` : "In the zone?",
        "What are we working on this afternoon?",
        "Pick up right where you left off",
        "Search anything across your workspace",
      ];
    }

    if (hour >= 17 && hour < 22) {
      return [
        withName("Good evening"),
        firstName
          ? `Winding down or pushing through, ${firstName}?`
          : "Winding down or pushing through?",
        "What's on your mind this evening?",
        "Wrap up today’s notes & ideas",
        "Search anything across your workspace",
      ];
    }

    return [
      firstName ? `Hello night owl, ${firstName}` : "Hello night owl",
      firstName
        ? `Burning the midnight oil, ${firstName}?`
        : "Burning the midnight oil?",
      "Late-night thoughts hit different",
      "Quiet hours — what are we thinking through?",
      "Search anything across your workspace",
    ];
  }, [user]);
  const [greetingIndex, setGreetingIndex] = useState(() =>
    Math.floor(Math.random() * greetings.length),
  );
  const [dismissedChoiceId, setDismissedChoiceId] = useState(null);
  const [activeSources, setActiveSources] = useState(null);

  const sessionSources = useMemo(() => {
    const list = [];
    const collectAssistantSources = (m) => {
      if (!m) return;
      if (Array.isArray(m.sources)) list.push(...m.sources);
      if (Array.isArray(m.researchData?.sources))
        list.push(...m.researchData.sources);
      if (m.memorySaved && m.memoryFact) {
        list.push({
          title: m.memoryFact,
          domain: "memory",
          type: "memory",
        });
      }
      if (Array.isArray(m.workingSteps)) {
        m.workingSteps.forEach((s) => {
          if (!s) return;
          if (s.url || s.domain) {
            list.push({
              url: s.url,
              title: s.text || s.query,
              domain: s.domain,
            });
          } else if (s.stateType === "composio" || isComposioTool(s.tool)) {
            const platform =
              s.platform ||
              getComposioPlatform(
                s.tool,
                `${s.resolvedLabel || ""} ${s.text || ""} ${s.runningLabel || ""}`,
              );
            if (platform && COMPOSIO_TOOLKITS[platform]) {
              list.push({
                title: COMPOSIO_TOOLKITS[platform].name,
                domain: "connector",
                type: "connector",
                platform,
              });
            } else {
              list.push({
                title: "Connectors",
                domain: "connector",
                type: "connector",
                platform: null,
              });
            }
          } else if (
            s.stateType === "memory" ||
            s.stateType === "remembering" ||
            s.tool === "user_memory"
          ) {
            const memTitle = (s.text || s.query || "Memory")
              .replace(/^Updated memory:\s*/i, "")
              .trim();
            if (memTitle) {
              list.push({
                title: memTitle,
                domain: "memory",
                type: "memory",
              });
            }
          }
        });
      }
    };

    if (Array.isArray(messages)) {
      messages.forEach((m) => {
        if (m.pageContext?.title) {
          list.push({
            title: m.pageContext.title,
            pageId: m.pageContext.id,
            domain: "workspace",
          });
        }
        if (m.role === "assistant") {
          collectAssistantSources(m);
        }
      });
    }
    if (streamingMessage) {
      collectAssistantSources(streamingMessage);
    }
    const hasSpecificConnector = list.some(
      (s) => s.type === "connector" && Boolean(s.platform),
    );
    const seen = new Set();
    return list
      .filter((s) => {
        if (s.type === "connector" && !s.platform && hasSpecificConnector) {
          return false;
        }
        const key =
          s.url ||
          s.pageId ||
          (s.type === "connector"
            ? `connector:${s.platform || "generic"}`
            : s.title);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map(formatSource);
  }, [messages, streamingMessage]);

  const handleDockToSidebar = () => {
    setIsRightChatOpen(true);
    const lastPage = localStorage.getItem("noema-last-page-route");
    const targetRoute =
      lastPage &&
      lastPage.startsWith("/dashboard/") &&
      lastPage !== "/dashboard/chat"
        ? lastPage
        : "/dashboard/page/new";

    const mode = localStorage.getItem("noema-chat-startup-mode") || "resume";
    if (mode === "resume") {
      localStorage.setItem("noema-last-route", targetRoute);
    }
    navigate(targetRoute);
  };

  useEffect(() => {
    if (messages.length === 0) {
      const interval = setInterval(() => {
        setGreetingIndex((prev) => (prev + 1) % greetings.length);
      }, 150000);
      return () => clearInterval(interval);
    }
  }, [messages.length, greetings.length]);

  useKeyboardInset();

  const { showScrollButton, handleScroll, scrollToBottom } = useChatScroll({
    chatScrollRef,
    messages,
    isStreaming,
    streamingMessage,
    isRightPanel,
    isLoadingMore,
    hasMore,
    fetchMoreMessages,
  });

  // Mobile: keep the newest turn visible when focusing the composer without a delayed jump
  const handleComposerFocus = useCallback(() => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return;

    requestAnimationFrame(() => {
      const container = chatScrollRef.current;
      if (!container) return;

      const distanceFromBottom =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      if (distanceFromBottom < 160) {
        scrollToBottom("auto");
      }
    });
  }, [scrollToBottom]);

  const [choiceSelectedIndex, setChoiceSelectedIndex] = useState(-1);

  const handleSend = useCallback(
    async (pageCtx = null, overrideText = null, sendOptions = {}) => {
      const text = (
        overrideText !== null && overrideText !== undefined ? overrideText : ""
      ).trim();
      if (!text || isStreaming) return;
      sendMessage(text, null, pageCtx, sendOptions);
    },
    [isStreaming, sendMessage],
  );

  const handleSelectChoice = useCallback(
    (chosenAnswer, prompt) => {
      if (prompt?.id) {
        setDismissedChoiceId(prompt.id);
      }
      let payload = chosenAnswer;
      if (
        prompt?.question &&
        /delete/i.test(prompt.question) &&
        !/^delete/i.test(chosenAnswer) &&
        !/^(yes|no|cancel|skip)/i.test(chosenAnswer)
      ) {
        payload = `Delete task: ${chosenAnswer}`;
      }
      handleSend(null, payload, { isChoiceResponse: true });
    },
    [handleSend],
  );

  const handleSkipChoice = useCallback((promptId) => {
    if (promptId) {
      setDismissedChoiceId(promptId);
    }
  }, []);

  const sourcesSheetValue = useMemo(
    () => ({ openSources: setActiveSources }),
    [],
  );

  const renderedMessages = useMemo(
    () =>
      streamingMessage
        ? [...messages, { ...streamingMessage, __isStreaming: true }]
        : messages,
    [messages, streamingMessage],
  );

  // If rendered as a Right Sidebar Panel in Dashboard
  const handleNavHome = useCallback(() => {
    toggleSidebar?.();
  }, [toggleSidebar]);

  const handleNavChat = useCallback(() => {
    setActiveSources((prev) => (prev ? null : prev));
  }, []);

  const handleNavToggleSources = useCallback(() => {
    if (sessionSources.length === 0) return;
    setActiveSources((prev) => (prev ? null : sessionSources));
  }, [sessionSources]);

  const handleNavToggleThinking = useCallback(() => {
    setIsThinking((prev) => !prev);
  }, [setIsThinking]);

  const [mascotMood, setMascotMood] = useState(null);
  const wasStreamingRef = useRef(isStreaming);
  useEffect(() => {
    let timer;
    if (wasStreamingRef.current && !isStreaming) {
      const lastMsg = messages[messages.length - 1];
      const hasError = Boolean(
        lastMsg?.isError || lastMsg?.error || lastMsg?.stateType === "error",
      );
      setMascotMood(hasError ? "error" : "done");
      timer = setTimeout(() => setMascotMood(null), 2600);
    } else if (isStreaming) {
      setMascotMood(null);
    }
    wasStreamingRef.current = isStreaming;
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isStreaming, messages]);

  const mascotState = useMemo(() => {
    if (!isStreaming) return mascotMood || "idle";
    if (streamingMessage?.content && streamingMessage.content.trim().length > 0) {
      return "content";
    }
    const steps = Array.isArray(streamingMessage?.workingSteps)
      ? streamingMessage.workingSteps
      : [];
    const runningStep =
      steps.find((s) => s?.isLive || s?.status === "running") ||
      steps[steps.length - 1] ||
      null;
    const text = `${runningStep?.tool || ""} ${runningStep?.runningLabel || ""} ${runningStep?.event || ""} ${streamingMessage?.status || ""} ${streamingMessage?.stateType || ""}`.toLowerCase();

    if (/composio|connector|manage_connection|multi_execute_tool|\bgmail\b|\bgithub\b|\byoutube\b/.test(text)) {
      return "composio";
    }
    if (/research/.test(text)) return "research";
    if (/source|read_url|crawl|scrape/.test(text)) return "sources";
    if (/web_search|search|browse|fetch/.test(text)) return "search";
    if (/memory|remember|recall|save_fact|profile/.test(text)) return "memory_saved";
    if (/task|todo/.test(text)) return "tasks_updated";
    if (/ask_user|choice/.test(text)) return "ask_user";
    if (/context|note|page/.test(text)) return "context_status";
    if (/think|reason|plan|analyz/.test(text) || !runningStep) return "thinking";
    if (runningStep?.status === "done" || runningStep?.status === "completed") return "tool_end";
    return "tool_start";
  }, [isStreaming, streamingMessage, mascotMood]);

  if (isRightPanel) {
    return (
      <SourcesSheetContext.Provider value={sourcesSheetValue}>
        <div className="flex flex-col h-full bg-white dark:bg-[var(--color-dark-bg)] border-l border-black/[0.06] dark:border-white/[0.07] overflow-hidden relative shadow-sm">
          {/* Right Panel Header */}
          <div className="h-[44px] sm:h-[46px] w-full px-3 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[var(--color-dark-bg)] z-40 shrink-0">
            {/* Left: Back/Close + Title */}
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                onClick={() => {
                  if (setIsRightChatOpen) {
                    setIsRightChatOpen(false);
                  } else if (
                    window.history.state &&
                    window.history.state.idx > 0
                  ) {
                    navigate(-1);
                  } else {
                    const lastPage = localStorage.getItem(
                      "noema-last-page-route",
                    );
                    navigate(lastPage || "/dashboard/page/new");
                  }
                }}
                className="w-8 h-8 flex items-center justify-center rounded-[7px] text-gray-700 dark:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                title="Close chat"
                aria-label="Close chat"
              >
                <span className="material-symbols-outlined text-[18px] leading-none select-none text-current">
                  keyboard_backspace
                </span>
              </button>

              <span className="text-[13.5px] font-medium text-gray-800 dark:text-white truncate max-w-[140px] select-none">
                {activeChatTitle || "Chat"}
              </span>
            </div>

            {/* Right: Sources Toggle + New Chat + Expand to full chat */}
            <div className="flex items-center gap-1 shrink-0">
              {sessionSources.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveSources((prev) => (prev ? null : sessionSources))
                  }
                  className={`w-8 h-8 flex items-center justify-center rounded-[7px] transition-colors cursor-pointer ${
                    activeSources
                      ? "bg-black/10 dark:bg-white/15 text-black dark:text-white"
                      : "text-gray-700 dark:text-white hover:bg-black/5 dark:hover:bg-white/10"
                  }`}
                  title={
                    activeSources
                      ? "Hide sources"
                      : "View sources used in this session"
                  }
                  aria-label="Toggle sources"
                >
                  <SourcesIcon
                    size={17}
                    strokeWidth={1.8}
                    className="shrink-0 select-none text-current"
                  />
                </button>
              )}

              <button
                onClick={() => clearChat()}
                className="w-8 h-8 flex items-center justify-center rounded-[7px] text-gray-700 dark:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="New Chat"
                aria-label="New Chat"
              >
                <NewChatIcon
                  size={18}
                  className="shrink-0 select-none text-current"
                />
              </button>

              <button
                onClick={() => navigate("/dashboard/chat")}
                className="w-8 h-8 flex items-center justify-center rounded-[7px] text-gray-700 dark:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Expand to full chat"
                aria-label="Expand to full chat"
              >
                <HugeiconsIcon
                  icon={ExpandIcon}
                  size={18}
                  strokeWidth={1.8}
                  className="shrink-0 select-none text-current"
                />
              </button>
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div
            className="flex-1 overflow-y-auto px-4 pb-4 pt-[18px] custom-scrollbar space-y-4"
            ref={chatScrollRef}
            onScroll={handleScroll}
          >
            {isLoadingMore && <MessageSkeletonLoader />}
            {messages.length === 0 && !streamingMessage ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-400">
                <div className="relative w-full h-[28px] mb-1">
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={greetingIndex}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.5, ease: "easeInOut" }}
                      className="text-base font-semibold text-gray-700 dark:text-[#ece6da] absolute w-full text-center"
                    >
                      {greetings[greetingIndex]}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>
            ) : (
              <>
                {renderedMessages.map((msg, idx) => {
                  const isActiveStream = Boolean(msg.__isStreaming);
                  const nextMsg =
                    !isActiveStream && idx < renderedMessages.length - 1
                      ? renderedMessages[idx + 1]
                      : null;
                  const isChoiceResolved = Boolean(
                    nextMsg &&
                    nextMsg.role === "user" &&
                    nextMsg.isChoiceResponse,
                  );
                  const resolvedAnswer = isChoiceResolved
                    ? nextMsg.content
                    : null;
                  return (
                    <ChatMessageItem
                      key={
                        msg.clientId ||
                        msg.id ||
                        msg._id ||
                        `${msg.role}-${msg.createdAt || msg.timestamp || idx}`
                      }
                      msg={msg}
                      idx={idx}
                      isLatest={idx === renderedMessages.length - 1}
                      isStreaming={isActiveStream}
                      isChoiceResolved={isChoiceResolved}
                      resolvedAnswer={resolvedAnswer}
                      onSelectChoice={handleSelectChoice}
                      onSkipChoice={handleSkipChoice}
                      dismissedChoiceId={dismissedChoiceId}
                      choiceSelectedIndex={choiceSelectedIndex}
                      onSelectedIndexChange={setChoiceSelectedIndex}
                      composio={composio}
                      onConnectorError={handleConnectorError}
                      onUseConnector={handleUseConnector}
                    />
                  );
                })}
              </>
            )}
          </div>

          {/* Input Composer */}
          <div className="p-4 bg-white dark:bg-[var(--color-dark-bg)] z-10 relative">
            <AnimatePresence>
              {showScrollButton && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 6 }}
                  transition={{ duration: 0.15 }}
                  onClick={() => scrollToBottom("smooth")}
                  className="absolute -top-14 left-1/2 -translate-x-1/2 z-50 w-11 h-11 rounded-full bg-white dark:bg-[#252525] border border-black/[0.08] dark:border-white/[0.12] shadow-[0_4px_20px_rgba(0,0,0,0.18)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.6)] flex items-center justify-center text-gray-700 hover:text-black dark:text-neutral-200 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-[#2e2e2e] transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  title="Scroll to bottom"
                  aria-label="Scroll to bottom"
                >
                  <DownArrowIcon
                    size={20}
                    className="select-none text-current"
                  />
                </motion.button>
              )}
            </AnimatePresence>
            <SelectionQuotePill
              containerRef={chatScrollRef}
              onQuote={handleQuoteText}
            />
            <ChatComposer
              textareaRef={textareaRef}
              handleSend={handleSend}
              isStreaming={isStreaming}
              dismissedChoiceId={dismissedChoiceId}
              setDismissedChoiceId={setDismissedChoiceId}
              isRightPanel={isRightPanel}
              onComposerFocus={handleComposerFocus}
              quotedItems={quotedItems}
              onRemoveQuote={removeQuotedItem}
              onClearQuotes={clearQuotedItems}
            />
          </div>

          {/* Sources slide-over drawer in window mode */}
          <AnimatePresence>
            {activeSources && (
              <SourcesSidebar
                sources={activeSources}
                onClose={() => setActiveSources(null)}
                isRightPanel={true}
              />
            )}
          </AnimatePresence>
        </div>
      </SourcesSheetContext.Provider>
    );
  }

  // Full Screen View (/dashboard/chat)
  const titleDropdownMenu = (
    <AnimatePresence>
      {isTitleMenuOpen && (
        <motion.div
          initial={{ opacity: 0, y: 4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.98 }}
          transition={{ duration: 0.15 }}
          className="absolute left-0 top-full mt-1.5 w-68 max-h-[360px] overflow-y-auto custom-scrollbar bg-white dark:bg-[#1e1e1e] border border-black/[0.08] dark:border-white/[0.1] rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)] p-1.5 z-50 flex flex-col gap-0.5"
        >
          <button
            type="button"
            onClick={() => {
              clearChat();
              setIsTitleMenuOpen(false);
            }}
            className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg text-[13px] text-gray-700 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors text-left cursor-pointer"
          >
            <NewChatIcon
              size={16}
              className="shrink-0 text-gray-500 dark:text-gray-400"
            />
            <span className="font-medium">New Chat</span>
          </button>

          {recentSessions.length > 0 && (
            <>
              <div className="h-px bg-black/[0.06] dark:bg-white/[0.08] my-1" />
              <div className="px-2.5 py-1 text-[11px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">
                Recent Chats
              </div>
              {recentSessions.slice(0, 8).map((session) => (
                <button
                  key={session.sessionId}
                  type="button"
                  onClick={() => {
                    if (session.sessionId !== sessionId) {
                      loadSession(session.sessionId);
                    }
                    setIsTitleMenuOpen(false);
                  }}
                  className={`flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-[13px] transition-colors text-left cursor-pointer ${
                    session.sessionId === sessionId
                      ? "bg-black/[0.05] dark:bg-white/[0.1] text-gray-900 dark:text-white font-medium"
                      : "text-gray-700 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10"
                  }`}
                >
                  <span className="truncate">
                    {session.title || "Untitled Chat"}
                  </span>
                  {session.sessionId === sessionId && (
                    <span className="material-symbols-outlined text-[15px] text-blue-500 shrink-0 ml-1">
                      check
                    </span>
                  )}
                </button>
              ))}
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <SourcesSheetContext.Provider value={sourcesSheetValue}>
      <div className="flex flex-col w-full h-full relative bg-white dark:bg-[var(--color-dark-bg)] overflow-hidden">
        {!isRightPanel && <KagzMascot state={mascotState} />}
        {/* Mobile Top Floating Pills (no black strip) */}
        <div className="md:hidden pt-[calc(14px+env(safe-area-inset-top))] pb-2 px-3.5 w-full flex items-center justify-between gap-2 z-40 shrink-0 bg-transparent">
          {/* Left Pill: Chat Title */}
          <div className="h-[40px] px-3.5 flex items-center rounded-full bg-black/[0.06] dark:bg-[#242424] text-[13.5px] font-medium text-[#2c2c2b] dark:text-[#f0efed] select-none min-w-0 max-w-[135px]">
            <span className="truncate">{activeChatTitle}</span>
          </div>

          {/* Right Pill: New Chat */}
          <button
            type="button"
            onClick={() => clearChat()}
            className="h-[40px] w-[42px] flex items-center justify-center rounded-full bg-black/[0.06] dark:bg-[#242424] active:bg-black/[0.1] dark:active:bg-[#2e2e30] text-[#2c2c2b] dark:text-[#f0efed] transition-colors cursor-pointer shrink-0"
            title="New Chat"
            aria-label="New Chat"
          >
            <NewChatIcon
              size={18}
              className="shrink-0 select-none text-current"
            />
          </button>
        </div>

        {/* Desktop Top Navbar */}
        <div className="chat-navbar hidden md:flex h-[46px] w-full px-4 items-center justify-between bg-white dark:bg-[var(--color-dark-bg)] z-40 shrink-0">
          {/* Left: Sidebar Toggle + Chat Title Dropdown */}
          <div className="flex items-center gap-2 min-w-0">
            {(!isMobileSidebarOpen || isSidebarCollapsed) && (
              <button
                type="button"
                onClick={toggleSidebar}
                onMouseEnter={() => {
                  if (isSidebarCollapsed) peekSidebar?.();
                }}
                className={`w-8 h-8 items-center justify-center rounded-[7px] text-[#555450] hover:text-[#181817] dark:text-[#e5e4e2] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0 ${
                  !isMobileSidebarOpen ? "flex" : "hidden"
                } ${isSidebarCollapsed ? "md:flex" : "md:hidden"}`}
                title="Open sidebar"
                aria-label="Open sidebar"
              >
                <SidebarToggleIcon
                  isOpen={false}
                  size={20}
                  className="shrink-0 select-none text-current"
                />
              </button>
            )}

            <div
              className="relative"
              ref={!isMobileViewport ? titleDropdownRef : undefined}
            >
              <button
                type="button"
                onClick={() => setIsTitleMenuOpen((prev) => !prev)}
                className="flex items-center gap-1 px-2 py-1 rounded-[7px] text-[14px] font-medium text-gray-800 dark:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer select-none max-w-[460px]"
              >
                <span className="truncate">{activeChatTitle}</span>
                <span
                  className={`material-symbols-outlined text-[16px] text-gray-500 dark:text-white leading-none transition-transform duration-200 ${isTitleMenuOpen ? "rotate-180" : ""}`}
                >
                  keyboard_arrow_down
                </span>
              </button>

              {titleDropdownMenu}
            </div>
          </div>

          {/* Right: Sources Toggle + Dock to Sidebar + New Chat */}
          <div className="flex items-center gap-1 shrink-0">
            {sessionSources.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  setActiveSources((prev) => (prev ? null : sessionSources))
                }
                className={`w-8 h-8 flex items-center justify-center rounded-[7px] transition-colors cursor-pointer ${
                  activeSources
                    ? "bg-black/10 dark:bg-white/15 text-black dark:text-white"
                    : "text-gray-700 dark:text-white hover:bg-black/5 dark:hover:bg-white/10"
                }`}
                title={
                  activeSources
                    ? "Hide sources"
                    : "View sources used in this session"
                }
                aria-label="Toggle sources"
              >
                <SourcesIcon
                  size={18}
                  strokeWidth={1.8}
                  className="shrink-0 select-none text-current"
                />
              </button>
            )}

            <button
              type="button"
              onClick={handleDockToSidebar}
              className="hidden md:flex w-8 h-8 items-center justify-center rounded-[7px] text-[#555450] hover:text-[#181817] dark:text-[#e5e4e2] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Open in Sidebar"
              aria-label="Open in Sidebar"
            >
              <SidebarToggleIcon
                isOpen={false}
                side="right"
                size={20}
                className="shrink-0 select-none text-current"
              />
            </button>

            <button
              type="button"
              onClick={() => clearChat()}
              className="w-8 h-8 flex items-center justify-center rounded-[7px] text-gray-700 dark:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="New Chat"
              aria-label="New Chat"
            >
              <NewChatIcon
                size={19}
                className="shrink-0 select-none text-current"
              />
            </button>
          </div>
        </div>

        {/* Content area BELOW top header */}
        <div className="flex flex-row flex-1 w-full min-h-0 relative overflow-hidden bg-white dark:bg-[var(--color-dark-bg)]">
          <div className="chat-container flex-1 min-w-0 flex flex-col h-full relative overflow-hidden">
            {messages.length === 0 && !streamingMessage ? (
              <>
                <div className="flex-1 flex flex-col items-center justify-center w-full max-w-[870px] mx-auto px-3 sm:px-4 mt-[-4vh] sm:mt-[-5vh] z-10 relative">
                  {/* Logo Emblem */}
                  <div className="flex items-center justify-center mb-4 sm:mb-5 relative group cursor-default">
                    <KagzIcon
                      size={44}
                      className="w-[44px] h-[44px] sm:w-[52px] sm:h-[52px] text-[#7d7a75] dark:text-[#96938d] transition-transform duration-300 group-hover:scale-105 select-none"
                    />
                  </div>

                  {/* Editorial Serif Greeting */}
                  <div className="min-h-[38px] sm:min-h-[46px] mb-6 sm:mb-7 w-full relative flex items-center justify-center">
                    <AnimatePresence mode="wait">
                      <motion.h1
                        key={greetingIndex}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                        style={{
                          fontFamily:
                            '"Kag_Z Serif", "Times New Roman", Georgia, serif',
                        }}
                        className="text-[26px] sm:text-[36px] leading-[1.2] font-normal text-[#1a1918] dark:text-[#ece6da] tracking-[-0.02em] text-center w-full px-2"
                      >
                        {greetings[greetingIndex]}
                      </motion.h1>
                    </AnimatePresence>
                  </div>

                  {/* Centered Composer - Desktop Only (single mounted instance so textareaRef never collides) */}
                  {!isMobileViewport && (
                    <div className="w-full max-w-[870px] mb-8 relative z-20 px-2 sm:px-4">
                      <ChatComposer
                        textareaRef={textareaRef}
                        handleSend={handleSend}
                        isStreaming={isStreaming}
                        dismissedChoiceId={dismissedChoiceId}
                        setDismissedChoiceId={setDismissedChoiceId}
                        isRightPanel={isRightPanel}
                        onComposerFocus={handleComposerFocus}
                      />
                    </div>
                  )}
                </div>

                {/* Bottom Composer on Mobile in Normal Reply Position */}
                {isMobileViewport && (
                  <div className="chat-footer">
                    <div className="w-full max-w-[870px] mx-auto px-1 sm:px-4 relative z-20 pointer-events-auto">
                      <ChatComposer
                        textareaRef={textareaRef}
                        handleSend={handleSend}
                        isStreaming={isStreaming}
                        dismissedChoiceId={dismissedChoiceId}
                        setDismissedChoiceId={setDismissedChoiceId}
                        isRightPanel={isRightPanel}
                        onComposerFocus={handleComposerFocus}
                      />
                      <MobileBottomNav
                        activeTab={activeSources ? "sources" : "chat"}
                        hasSources={sessionSources.length > 0}
                        onHome={handleNavHome}
                        onChat={handleNavChat}
                        onToggleSources={handleNavToggleSources}
                        selectedModel={selectedModel}
                        onSelectModel={setSelectedModel}
                        isThinking={isThinking}
                        onToggleThinking={handleNavToggleThinking}
                      />
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                {/* Chat Scroll Area */}
                <div
                  className="chat-scroll-area custom-scrollbar"
                  ref={chatScrollRef}
                  onScroll={handleScroll}
                >
                  {isLoadingMore && (
                    <MessageSkeletonLoader isRightPanel={true} />
                  )}
                  <div className="message-list">
                    {renderedMessages.map((msg, idx) => {
                      const isActiveStream = Boolean(msg.__isStreaming);
                      const nextMsg =
                        !isActiveStream && idx < renderedMessages.length - 1
                          ? renderedMessages[idx + 1]
                          : null;
                      const isChoiceResolved = Boolean(
                        nextMsg &&
                        nextMsg.role === "user" &&
                        nextMsg.isChoiceResponse,
                      );
                      const resolvedAnswer = isChoiceResolved
                        ? nextMsg.content
                        : null;
                      return (
                        <ChatMessageItem
                          variant="main"
                          key={
                            msg.clientId ||
                            msg.id ||
                            msg._id ||
                            `${msg.role}-${msg.createdAt || msg.timestamp || idx}`
                          }
                          msg={msg}
                          idx={idx}
                          isLatest={idx === renderedMessages.length - 1}
                          isStreaming={isActiveStream}
                          isChoiceResolved={isChoiceResolved}
                          resolvedAnswer={resolvedAnswer}
                          onSelectChoice={handleSelectChoice}
                          onSkipChoice={handleSkipChoice}
                          dismissedChoiceId={dismissedChoiceId}
                          choiceSelectedIndex={choiceSelectedIndex}
                          onSelectedIndexChange={setChoiceSelectedIndex}
                          composio={composio}
                          onConnectorError={handleConnectorError}
                          onUseConnector={handleUseConnector}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Footer with Composer */}
                <div className="chat-footer">
                  <div className="w-full max-w-[870px] mx-auto px-2 sm:px-4 relative z-20 pointer-events-auto">
                    <AnimatePresence>
                      {showScrollButton && (
                        <motion.button
                          type="button"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 6 }}
                          transition={{ duration: 0.15 }}
                          onClick={() => scrollToBottom("smooth")}
                          className="absolute -top-14 left-1/2 -translate-x-1/2 z-50 w-11 h-11 rounded-full bg-white dark:bg-[#252525] border border-black/[0.08] dark:border-white/[0.12] shadow-[0_4px_20px_rgba(0,0,0,0.18)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.6)] flex items-center justify-center text-gray-700 hover:text-black dark:text-neutral-200 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-[#2e2e2e] transition-all hover:scale-105 active:scale-95 cursor-pointer"
                          title="Scroll to bottom"
                          aria-label="Scroll to bottom"
                        >
                          <DownArrowIcon
                            size={20}
                            className="select-none text-current"
                          />
                        </motion.button>
                      )}
                    </AnimatePresence>
                    <SelectionQuotePill
                      containerRef={chatScrollRef}
                      onQuote={handleQuoteText}
                    />
                    <ChatComposer
                      textareaRef={textareaRef}
                      handleSend={handleSend}
                      isStreaming={isStreaming}
                      dismissedChoiceId={dismissedChoiceId}
                      setDismissedChoiceId={setDismissedChoiceId}
                      isRightPanel={isRightPanel}
                      onComposerFocus={handleComposerFocus}
                      quotedItems={quotedItems}
                      onRemoveQuote={removeQuotedItem}
                      onClearQuotes={clearQuotedItems}
                    />
                    {isMobileViewport && !isRightPanel && (
                      <MobileBottomNav
                        activeTab={activeSources ? "sources" : "chat"}
                        hasSources={sessionSources.length > 0}
                        onHome={handleNavHome}
                        onChat={handleNavChat}
                        onToggleSources={handleNavToggleSources}
                        selectedModel={selectedModel}
                        onSelectModel={setSelectedModel}
                        isThinking={isThinking}
                        onToggleThinking={handleNavToggleThinking}
                      />
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Sources Sidebar (Desktop In-Flow / Mobile Slide-over) */}
          <AnimatePresence>
            {activeSources && (
              <SourcesSidebar
                sources={activeSources}
                onClose={() => setActiveSources(null)}
                isRightPanel={false}
              />
            )}
          </AnimatePresence>
        </div>
      </div>
    </SourcesSheetContext.Provider>
  );
};

export default AIChat;
