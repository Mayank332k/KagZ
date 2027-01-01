import React, {
  useState,
  useRef,
  useEffect,
  useContext,
  useLayoutEffect,
  useMemo,
  useCallback,
} from "react";
import { createPortal } from "react-dom";
import { Brain, CornerDownRight } from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Edit03Icon,
  Cancel01Icon,
  Brain03Icon,
  ExpandIcon,
  QuillWrite01Icon,
  Attachment01Icon,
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
import ConnectorsIcon from "../UI/ConnectorsIcon";
import ToolkitIcon from "../Connectors/ToolkitIcon";
import ChevronRightIcon from "../UI/ChevronRightIcon";
import DownArrowIcon from "../UI/DownArrowIcon";
import UpArrowIcon from "../UI/UpArrowIcon";
import PageIcon from "../UI/PageIcon";
import QuoteIcon from "../UI/QuoteIcon";
import SidebarToggleIcon from "../UI/SidebarToggleIcon";
import HighThinkingIcon from "../UI/HighThinkingIcon";
import MobileBottomNav from "../UI/MobileBottomNav";
import KagzMascot from "../UI/KagzMascot";
import InteractiveChoiceCard, {
  parseInlineMarkdown,
} from "./InteractiveChoiceCard";
import GmailPermissionCard from "./GmailPermissionCard";
import { AssistantSuggestedConnectors } from "../Connectors/SuggestedConnectorCard";
import { useComposioConnections } from "../../hooks/useComposioConnections";
import { COMPOSIO_TOOLKITS } from "../../utils/composio";
import WorkingProcessAccordion, {
  FaviconIcon,
} from "./WorkingProcessAccordion";
import {
  parseThoughtAndContent,
  getComposioPlatform,
  isComposioTool,
} from "../../utils/thoughtParser";
import ToolMentionMenu, { AVAILABLE_TOOLS } from "./ToolMentionMenu";
import { CHAT_MODELS } from "../../constants/chatModels";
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

const cleanSourceTitle = (title, domain) => {
  if (!title) return domain || "Source";
  let clean = String(title).trim();

  // Extract from quotes if search query
  const searchMatch = clean.match(
    /^Search(?:ing)?(?:\s+web)?\s+for\s+["'“](.*?)["'”]/i,
  );
  if (searchMatch) return searchMatch[1];

  const noteMatch = clean.match(
    /^Search(?:ing)?\s+notes\s+for\s+["'“](.*?)["'”]/i,
  );
  if (noteMatch) return noteMatch[1];

  // Strip prefix words like "Looking into ...", "Read ...", "Checking ..."
  clean = clean.replace(
    /^(?:Looking into|Read|Checking|Reviewing|Searched|Searching)\s+/i,
    "",
  );
  clean = clean.replace(/^\s*["']|["']\s*$/g, "").trim();

  // If title is a full URL, extract clean slug or domain
  if (/^https?:\/\//i.test(clean)) {
    try {
      const u = new URL(clean);
      const slug =
        u.pathname
          .replace(/^\/|\/$/g, "")
          .split("/")
          .pop() || "";
      if (slug && slug.length > 2) {
        clean = slug.replace(/[-_]+/g, " ");
        clean = clean.charAt(0).toUpperCase() + clean.slice(1);
      } else {
        clean = u.hostname.replace(/^www\./, "");
      }
    } catch {
      // keep clean
    }
  }

  return clean || domain || "Source";
};

const SourcesSidebar = ({ sources, onClose, isRightPanel = false }) => {
  const navigate = useNavigate();
  const [openingIndex, setOpeningIndex] = useState(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!sources || sources.length === 0) return null;

  const handleOpenItem = (item, idx) => {
    setOpeningIndex(idx);
    if (item.isWeb && item.url) {
      const targetUrl =
        item.url.startsWith("http://") || item.url.startsWith("https://")
          ? item.url
          : `https://${item.url}`;
      window.open(targetUrl, "_blank", "noopener,noreferrer");
      setTimeout(() => setOpeningIndex(null), 150);
    } else if (
      item.domain === "memory" ||
      item.type === "memory" ||
      item.stateType === "memory" ||
      item.domain === "connector" ||
      item.type === "connector"
    ) {
      window.dispatchEvent(
        new CustomEvent("open-settings", { detail: { tab: "ai" } }),
      );
      setTimeout(() => {
        setOpeningIndex(null);
        onClose();
      }, 150);
    } else {
      const targetPageId = item.pageId || item._id || item.id;
      if (targetPageId) {
        navigate(`/dashboard/page/${targetPageId}`);
        setTimeout(() => {
          setOpeningIndex(null);
          onClose();
        }, 150);
      } else {
        setOpeningIndex(null);
      }
    }
  };

  const getItemIcon = (item) => {
    if (item.domain === "connector" || item.type === "connector") {
      if (item.platform) {
        return (
          <ToolkitIcon
            toolkit={item.platform}
            className="w-[18px] h-[18px] shrink-0 select-none"
          />
        );
      }
      return (
        <ConnectorsIcon
          size={18}
          className="shrink-0 select-none text-current"
        />
      );
    }
    if (item.isUpload || item.type === "upload" || item.type === "attachment") {
      return (
        <HugeiconsIcon
          icon={Attachment01Icon}
          size={18}
          strokeWidth={1.8}
          className="select-none text-current"
        />
      );
    }
    if (
      item.domain === "memory" ||
      item.type === "memory" ||
      item.stateType === "memory"
    ) {
      return (
        <HugeiconsIcon
          icon={Brain03Icon}
          size={18}
          strokeWidth={1.8}
          className="select-none text-current"
        />
      );
    }
    if (
      !item.isWeb &&
      (item.domain === "workspace" || item.pageId || item.type === "note")
    ) {
      return <PageIcon size={18} className="select-none text-current" />;
    }
    // Web search: Real website favicon with Globe fallback
    return <FaviconIcon domain={item.domain} />;
  };

  const renderItemRow = (item, idx) => {
    const displayTitle = cleanSourceTitle(item.title, item.domain);

    return (
      <div
        key={idx}
        onClick={() => handleOpenItem(item, idx)}
        className="group relative flex items-center gap-3 px-3 py-2 rounded-[8px] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] active:bg-black/[0.06] dark:active:bg-white/[0.08] transition-colors cursor-pointer select-none"
        title={item.url || displayTitle}
      >
        {/* Leading icon */}
        <div className="w-5 h-5 flex items-center justify-center shrink-0 text-[#8e8b86] dark:text-[#908e89] group-hover:text-black dark:group-hover:text-white transition-colors">
          {getItemIcon(item)}
        </div>

        {/* Title / Query */}
        <span
          style={{ fontFamily: '"Kag_Z Sans", sans-serif', fontWeight: 300 }}
          className="min-w-0 flex-1 truncate text-[13.5px] font-light text-[#1a1918] dark:text-[#edece8] group-hover:underline underline-offset-2 transition-colors"
        >
          {displayTitle}
        </span>

        {/* Loading Spinner */}
        {openingIndex === idx && (
          <div className="shrink-0 w-3.5 h-3.5 border-2 border-neutral-300 dark:border-neutral-600 border-t-neutral-800 dark:border-t-white rounded-full animate-spin" />
        )}
      </div>
    );
  };

  // Docked window / right-panel mode: slide-over within container below top header
  if (isRightPanel) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Used in this session"
        className="absolute top-[44px] sm:top-[46px] bottom-0 left-0 right-0 z-[160] flex flex-col justify-end pointer-events-auto bg-black/50 dark:bg-black/70"
      >
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 30, stiffness: 340 }}
          className="relative z-10 w-full h-[75%] max-h-[500px] bg-white dark:bg-[#1a1a1a] rounded-t-[30px] shadow-2xl flex flex-col overflow-hidden border-t border-black/[0.08] dark:border-white/[0.08]"
        >
          {/* Header */}
          <div className="h-[48px] px-4.5 flex items-center justify-between border-b border-black/[0.04] dark:border-white/[0.06] shrink-0">
            <span
              style={{
                fontFamily: '"Kag_Z Sans", sans-serif',
                fontWeight: 300,
              }}
              className="text-[14px] font-normal text-[#1a1918] dark:text-[#ededed] tracking-[-0.01em]"
            >
              Used in this session
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-7.5 h-7.5 flex items-center justify-center rounded-[6px] text-[#8e8b86] hover:text-[#1a1918] dark:text-[#908e89] dark:hover:text-[#ededed] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
              title="Close"
              aria-label="Close"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2} />
            </button>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-0.5">
            {sources.map(renderItemRow)}
          </div>
        </motion.div>
      </div>
    );
  }

  // Full Screen view: In-flow right sidebar on desktop (md+), smooth overlay drawer on mobile (< md)
  return (
    <>
      {/* 1. Desktop In-Flow Sidebar (md and up) */}
      <motion.aside
        initial={{ width: 0, opacity: 0 }}
        animate={{ width: 340, opacity: 1 }}
        exit={{ width: 0, opacity: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="hidden md:flex flex-col h-full shrink-0 border-l border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[var(--color-dark-bg)] z-30 overflow-hidden select-none"
        style={{ width: 340 }}
      >
        {/* Header */}
        <div className="h-[48px] px-4.5 flex items-center justify-between border-b border-black/[0.04] dark:border-white/[0.06] shrink-0">
          <span className="text-[14px] font-medium text-[#1a1918] dark:text-[#ededed] tracking-[-0.01em]">
            Used in this session
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-7.5 h-7.5 flex items-center justify-center rounded-[6px] text-[#8e8b86] hover:text-[#1a1918] dark:text-[#908e89] dark:hover:text-[#ededed] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title="Close"
            aria-label="Close"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2} />
          </button>
        </div>

        {/* Content list */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-0.5">
          {sources.map(renderItemRow)}
        </div>
      </motion.aside>

      {/* 2. Mobile Bottom Sheet (< md, matching mobile model selector) */}
      <div className="md:hidden fixed inset-0 z-[100000] flex flex-col justify-end pointer-events-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          onClick={onClose}
          className="absolute inset-0 bg-black/55"
        />

        {/* Bottom Sheet */}
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{
            type: "spring",
            stiffness: 380,
            damping: 34,
            mass: 0.8,
          }}
          className="relative z-10 w-full max-h-[75dvh] rounded-t-[32px] bg-[var(--c-surface-elevated)] border-t border-[var(--c-border-hairline)] pt-2 pb-[calc(18px+env(safe-area-inset-bottom,0px))] shadow-[0_-12px_36px_rgba(0,0,0,0.35)] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/25 mx-auto mb-1.5 shrink-0" />

          {/* Header */}
          <div className="h-[44px] px-4 flex items-center justify-between border-b border-[var(--c-border-hairline)] shrink-0">
            <span
              style={{
                fontFamily: '"Kag_Z Sans", sans-serif',
                fontWeight: 300,
              }}
              className="text-[14.5px] font-normal text-[var(--c-text-primary)] tracking-[-0.01em]"
            >
              Used in this session
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-[8px] text-[var(--c-icon-secondary)] hover:text-[var(--c-text-primary)] hover:bg-[var(--ca-hover)] transition-colors cursor-pointer"
              title="Close"
              aria-label="Close"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
            </button>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto custom-scrollbar px-2 py-2 space-y-0.5">
            {sources.map(renderItemRow)}
          </div>
        </motion.div>
      </div>
    </>
  );
};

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
  }) => {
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

      const isNewlySent = !msg._id && !msg.id && !msg.createdAt;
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
          className="flex flex-col items-end group/msg will-change-transform"
        >
          <div className="bg-[rgba(30,64,175,0.3)] text-gray-800 dark:text-gray-200 text-[13.5px] px-4 py-2 rounded-[12px] max-w-[85%] leading-normal shadow-sm [&_p]:mb-0">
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
        className={`flex flex-col items-start group/msg w-full ${isLatest ? "min-h-[calc(100%-120px)]" : ""}`}
      >
        <div className="bg-transparent text-gray-800 dark:text-gray-200 text-[15px] py-0.5 max-w-[100%] leading-relaxed w-full min-w-0">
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

          {finalContent && (
            <div className="text-[15px] leading-relaxed">
              <MarkdownRenderer
                content={finalContent}
                isStreaming={isLatestStreaming && !isThinkingTagActive}
              />
            </div>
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

const RightPanelMessageItem = React.memo(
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
  }) => {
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

      const isNewlySent = isLatest || (!msg._id && !msg.id && !msg.createdAt);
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
          className="message-row user group/msg flex flex-col items-end will-change-transform"
        >
          <div className="message-bubble-user">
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
        className={`message-row assistant group/msg w-full ${isLatest ? "min-h-[calc(100vh-280px)]" : ""}`}
      >
        <div className="message-bubble-assistant w-full min-w-0">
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

          <div className="markdown-content">
            {finalContent && (
              <MarkdownRenderer
                content={finalContent}
                isStreaming={isLatestStreaming && !isThinkingTagActive}
              />
            )}
          </div>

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

function parseInteractiveChoice(content) {
  if (!content || typeof content !== "string") return null;

  const tryParseJson = (str) => {
    try {
      let clean = str.trim();
      if (clean.startsWith("```")) {
        clean = clean
          .replace(/^```[a-z]*\n?/i, "")
          .replace(/\n?```$/i, "")
          .trim();
      }
      const data = JSON.parse(clean);
      if (
        data &&
        (data.question || data.prompt) &&
        Array.isArray(data.options) &&
        data.options.length > 0
      ) {
        const normalizedOptions = data.options
          .map((opt) => {
            if (typeof opt === "string") {
              return { title: opt, description: "" };
            }
            return {
              title: opt.title || opt.text || opt.label || "",
              description: opt.description || opt.desc || opt.subtitle || "",
            };
          })
          .filter((opt) => opt.title);

        if (normalizedOptions.length > 0) {
          return {
            question: data.question || data.prompt,
            options: normalizedOptions,
            approval: data.approval || null,
          };
        }
      }
    } catch {
      // ignore JSON parse error
    }
    return null;
  };

  // Only trigger interactive choice card when explicitly emitted by backend ask_user
  // (<interactive_choice>...</interactive_choice>)
  const tagMatch = content.match(
    /<interactive_choice>([\s\S]*?)<\/interactive_choice>/i,
  );
  if (tagMatch) {
    const result = tryParseJson(tagMatch[1]);
    if (result) return result;
  }

  return null;
}

const PROMPT_SUGGESTIONS = [
  {
    placeholder: "Try @ for tools",
    tabValue: "@",
  },
  {
    placeholder: "Try asking what's going on in my workspace",
    tabValue: "What's going on in my workspace?",
  },
  {
    placeholder: "Try asking to summarize my recent notes",
    tabValue: "Summarize my recent notes",
  },
  {
    placeholder: "Try asking to find notes about...",
    tabValue: "Find notes about ",
  },
  {
    placeholder: "Try asking what should I focus on today",
    tabValue: "What should I focus on today?",
  },
];

const ModelPreviewCard = ({ model, side = "right" }) => {
  if (!model) return null;

  const renderMeter = (value = 4, total = 5) => (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={`w-[20px] h-[3.5px] rounded-full transition-colors ${
            i < value
              ? "bg-[#181817] dark:bg-[#ededed]"
              : "bg-black/10 dark:bg-white/20"
          }`}
        />
      ))}
    </div>
  );

  const isLeft = side === "left";

  return (
    <motion.div
      role="tooltip"
      initial={{ opacity: 0, x: isLeft ? 6 : -6, scale: 0.98 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: isLeft ? 6 : -6, scale: 0.98 }}
      transition={{ duration: 0.14, ease: "easeOut" }}
      className={`absolute ${
        isLeft ? "right-[calc(100%+10px)]" : "left-[calc(100%+10px)]"
      } top-0 w-[252px] p-3.5 rounded-[14px] bg-[var(--c-surface-elevated)] border border-[var(--c-border-hairline)] shadow-[var(--shadow-menu)] z-50 select-none pointer-events-none`}
    >
      <div className="flex items-center gap-2.5 mb-2">
        <KagzIcon
          size={24}
          className="shrink-0 select-none text-[#7d7a75] dark:text-[#96938d]"
        />
        <span className="font-semibold text-[15px] text-[var(--c-text-primary)] leading-tight">
          {model.label}
        </span>
      </div>

      <p className="text-[12.5px] text-[var(--c-text-tertiary)] leading-snug mb-3.5">
        {model.description || model.subtitle}
      </p>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-[13px] text-[var(--c-text-secondary)] font-normal">
          <span>Speed</span>
          {renderMeter(model.speed ?? 4)}
        </div>
        <div className="flex items-center justify-between text-[13px] text-[var(--c-text-secondary)] font-normal">
          <span>Intelligence</span>
          {renderMeter(model.intelligence ?? 4)}
        </div>
      </div>
    </motion.div>
  );
};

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

const ChatComposer = React.memo(
  ({
    textareaRef,
    handleKeyDown = null,
    handleSend,
    isStreaming,
    dismissedChoiceId,
    setDismissedChoiceId,
    isRightPanel = false,
    onComposerFocus = null,
    quotedItems = [],
    onRemoveQuote = null,
    onClearQuotes = null,
  }) => {
    const {
      messages = [],
      query: externalQuery = "",
      setQuery: setExternalQuery,
      isThinking,
      setIsThinking,
      selectedModel,
      setSelectedModel,
      stopGeneration,
      chatError,
      clearChatError,
      retryLastMessage,
      isResponseWriting,
      sessionId,
    } = useContext(ChatContext);
    const draftKey =
      messages.length > 0 && sessionId
        ? `noema-chat-draft:${sessionId}`
        : "noema-chat-draft:new";

    const [query, setQuery] = useState(() => {
      if (externalQuery) return externalQuery;
      try {
        return localStorage.getItem(draftKey) || "";
      } catch {
        return "";
      }
    });

    const prevDraftKeyRef = useRef(draftKey);
    useEffect(() => {
      if (prevDraftKeyRef.current !== draftKey) {
        const prevKey = prevDraftKeyRef.current;
        prevDraftKeyRef.current = draftKey;
        if (prevKey !== "noema-chat-draft:new") {
          try {
            setQuery(localStorage.getItem(draftKey) || "");
          } catch {
            setQuery("");
          }
        }
      }
    }, [draftKey]);

    useEffect(() => {
      if (externalQuery) {
        setQuery(externalQuery);
      }
    }, [externalQuery]);

    useEffect(() => {
      try {
        if (query) {
          localStorage.setItem(draftKey, query);
        } else {
          localStorage.removeItem(draftKey);
        }
      } catch {
        // Ignore storage quota errors
      }
    }, [query, draftKey]);

    useLayoutEffect(() => {
      const el = textareaRef?.current;
      if (!el) return;
      const isReplyMode = messages.length > 0;
      const maxHeight = isReplyMode ? 180 : 240;

      if (!query) {
        const isMobile =
          typeof window !== "undefined" && window.innerWidth < 768;
        const baseH =
          isMobile && !isRightPanel
            ? "24px"
            : isReplyMode
              ? !isRightPanel &&
                typeof window !== "undefined" &&
                window.innerWidth >= 768
                ? "32px"
                : "26px"
              : "30px";
        el.style.height = baseH;
        el.style.overflowY = "hidden";
        return;
      }

      el.style.height = "auto";
      const measured = el.scrollHeight;
      el.style.height = `${Math.min(measured, maxHeight)}px`;
      el.style.overflowY = measured > maxHeight ? "auto" : "hidden";
    }, [query, messages.length, isRightPanel, textareaRef]);
    const { activePage } = useContext(EditorContext);
    const { showToast } = useToast();
    const [attachedPage, setAttachedPage] = useState(null);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [hoveredModel, setHoveredModel] = useState(null);
    const [openDirection, setOpenDirection] = useState("down");
    const [previewSide, setPreviewSide] = useState("right");
    const dropdownRef = useRef(null);
    const mobileSheetRef = useRef(null);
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

    // Advanced Tools (@ Mention) State
    const [activeTool, setActiveTool] = useState(null);
    const [isMentionOpen, setIsMentionOpen] = useState(false);
    const [mentionFilter, setMentionFilter] = useState("");
    const [mentionSelectedIndex, setMentionSelectedIndex] = useState(0);
    const [choiceSelectedIndex, setChoiceSelectedIndex] = useState(-1);

    // Rotating prompt suggestions for empty query
    const activeSuggestions = useMemo(() => {
      if (attachedPage) {
        const pageTitle =
          attachedPage.title && attachedPage.title !== "Untitled"
            ? attachedPage.title
            : "this note";
        return [
          {
            placeholder: `Try asking to summarize "${pageTitle}"`,
            tabValue: `Summarize "${pageTitle}"`,
          },
          {
            placeholder: `Try asking key takeaways from ${pageTitle}`,
            tabValue: `What are the key takeaways from ${pageTitle}?`,
          },
          {
            placeholder: "Try @ for tools",
            tabValue: "@",
          },
        ];
      }
      return PROMPT_SUGGESTIONS;
    }, [attachedPage]);

    const [suggestionIndex, setSuggestionIndex] = useState(0);

    useEffect(() => {
      if (query.trim() !== "") return;
      const interval = setInterval(() => {
        setSuggestionIndex((prev) => (prev + 1) % activeSuggestions.length);
      }, 3200);
      return () => clearInterval(interval);
    }, [query, activeSuggestions.length]);

    const currentSuggestion =
      activeSuggestions[suggestionIndex % activeSuggestions.length];

    // Derive active choice prompt from last message if it's from assistant and streaming is done
    const activeChoicePrompt = useMemo(() => {
      if (isStreaming || !messages || messages.length === 0) return null;
      const lastMsg = messages[messages.length - 1];
      if (!lastMsg || lastMsg.role !== "assistant") return null;

      const parsed = parseInteractiveChoice(lastMsg.content);
      if (!parsed) return null;

      const promptId =
        lastMsg.id ||
        lastMsg._id ||
        `${lastMsg.createdAt || lastMsg.timestamp || messages.length - 1}`;
      if (dismissedChoiceId === promptId) return null;

      return {
        id: promptId,
        ...parsed,
      };
    }, [messages, isStreaming, dismissedChoiceId]);

    const handleSelectChoice = (chosenAnswer) => {
      if (activeChoicePrompt?.id && setDismissedChoiceId) {
        setDismissedChoiceId(activeChoicePrompt.id);
      }
      let payload = chosenAnswer;
      if (
        activeChoicePrompt?.question &&
        /delete/i.test(activeChoicePrompt.question) &&
        !/^delete/i.test(chosenAnswer) &&
        !/^(yes|no|cancel|skip|approve)/i.test(chosenAnswer)
      ) {
        payload = `Delete task: ${chosenAnswer}`;
      }
      handleSend(attachedPage, payload, { isChoiceResponse: true });
    };

    const handleSkipChoice = () => {
      if (activeChoicePrompt?.id && setDismissedChoiceId) {
        setDismissedChoiceId(activeChoicePrompt.id);
      }
    };

    useEffect(() => {
      setChoiceSelectedIndex(0);
    }, [activeChoicePrompt?.id]);

    useEffect(() => {
      const handleClickOutside = (e) => {
        if (
          dropdownRef.current &&
          !dropdownRef.current.contains(e.target) &&
          !mobileSheetRef.current?.contains(e.target)
        ) {
          setIsDropdownOpen(false);
          setHoveredModel(null);
        }
      };
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
        document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    useLayoutEffect(() => {
      if (!dropdownRef.current) return;

      const updatePlacement = () => {
        if (!dropdownRef.current) return;
        const rect = dropdownRef.current.getBoundingClientRect();
        const menuHeight = 175;
        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;

        if (!isRightPanel) {
          if (spaceBelow >= menuHeight + 14) {
            setOpenDirection("down");
          } else if (spaceAbove >= menuHeight + 14 || spaceAbove > spaceBelow) {
            setOpenDirection("up");
          } else {
            setOpenDirection("down");
          }
        } else {
          if (spaceBelow >= menuHeight + 14) {
            setOpenDirection("down");
          } else {
            setOpenDirection("up");
          }
        }

        const previewWidth = 262;
        if (rect.right + 10 + previewWidth > window.innerWidth - 12) {
          setPreviewSide("left");
        } else {
          setPreviewSide("right");
        }
      };

      if (isDropdownOpen) {
        updatePlacement();
        window.addEventListener("resize", updatePlacement);
        window.addEventListener("scroll", updatePlacement, true);
        return () => {
          window.removeEventListener("resize", updatePlacement);
          window.removeEventListener("scroll", updatePlacement, true);
        };
      }
    }, [isDropdownOpen, isRightPanel]);

    // Auto-add the open page into textarea context ONLY if not in sidebar panel
    useEffect(() => {
      if (!isRightPanel && activePage && activePage.id) {
        setAttachedPage(activePage);
      } else if (!isRightPanel) {
        setAttachedPage(null);
      }
    }, [activePage?.id, isRightPanel]);

    // Keep attached page in sync with live title/content updates in NoteEditor
    useEffect(() => {
      if (attachedPage && activePage && attachedPage.id === activePage.id) {
        setAttachedPage(activePage);
      }
    }, [activePage?.title, activePage?.content]);

    const handleToggleAttachPage = () => {
      if (attachedPage) {
        setAttachedPage(null);
      } else if (activePage && activePage.id) {
        setAttachedPage(activePage);
      } else {
        showToast("No active page open to add", "info");
      }
    };

    const onFormSubmit = (e) => {
      if (e) e.preventDefault();
      if (!query.trim() || isStreaming) return;
      if (activeChoicePrompt?.id && setDismissedChoiceId) {
        setDismissedChoiceId(activeChoicePrompt.id);
      }

      let finalQuery = query.trim();
      if (activeTool?.tag) {
        finalQuery = `${activeTool.tag} ${finalQuery}`;
      }
      if (quotedItems.length > 0) {
        const formattedQuotes = quotedItems
          .map((item) =>
            item.text
              .trim()
              .split(/\r?\n/)
              .map((line) => `> ${line}`)
              .join("\n"),
          )
          .join("\n\n");
        finalQuery = `${formattedQuotes}\n\n${finalQuery}`;
      }

      handleSend(attachedPage, finalQuery);
      setQuery("");
      if (onClearQuotes) onClearQuotes();
      try {
        localStorage.removeItem(draftKey);
        localStorage.removeItem("noema-chat-draft:new");
      } catch {
        // Ignore storage errors
      }
      if (setExternalQuery) setExternalQuery("");
      setActiveTool(null);
    };

    const onKeyDown = (e) => {
      if (isMentionOpen) {
        const filtered = AVAILABLE_TOOLS.filter((tool) => {
          if (!mentionFilter) return true;
          const clean = mentionFilter.toLowerCase().replace(/^@/, "");
          return (
            tool.id.toLowerCase().includes(clean) ||
            tool.label.toLowerCase().includes(clean) ||
            tool.tag.toLowerCase().includes(clean)
          );
        });

        if (e.key === "ArrowDown") {
          e.preventDefault();
          setMentionSelectedIndex((prev) => (prev + 1) % filtered.length);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setMentionSelectedIndex(
            (prev) => (prev - 1 + filtered.length) % filtered.length,
          );
          return;
        }
        if ((e.key === "Enter" || e.key === "Tab") && filtered.length > 0) {
          e.preventDefault();
          const chosen = filtered[mentionSelectedIndex] || filtered[0];
          if (chosen.id === "thinking") {
            setIsThinking(true);
          } else {
            setActiveTool(chosen);
          }
          setIsMentionOpen(false);
          const cleaned = query.replace(/(?:^|\s)@[a-zA-Z0-9_-]*$/, "").trim();
          setQuery(cleaned);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setIsMentionOpen(false);
          return;
        }
      }

      if (e.key === "Backspace" && query === "" && activeTool) {
        e.preventDefault();
        setActiveTool(null);
        return;
      }

      // Tab autocompletion for suggested query when textarea is empty
      if (
        e.key === "Tab" &&
        !e.shiftKey &&
        !query &&
        !isMentionOpen &&
        !activeChoicePrompt &&
        currentSuggestion
      ) {
        e.preventDefault();
        const insertVal = currentSuggestion.tabValue;
        setQuery(insertVal);
        if (insertVal === "@") {
          setIsMentionOpen(true);
          setMentionFilter("");
          setMentionSelectedIndex(0);
        }
        setTimeout(() => {
          if (textareaRef?.current) {
            textareaRef.current.focus();
            const len = insertVal.length;
            textareaRef.current.setSelectionRange(len, len);
          }
        }, 0);
        return;
      }

      // Interactive Question Navigation (1-9, Arrows, and Enter)
      if (
        activeChoicePrompt &&
        activeChoicePrompt.approval?.kind !== "gmail_permission" &&
        Array.isArray(activeChoicePrompt.options) &&
        activeChoicePrompt.options.length > 0
      ) {
        const opts = activeChoicePrompt.options;

        // 1. Enter key
        if (e.key === "Enter" && !e.shiftKey) {
          const trimmed = query.trim();
          const num = parseInt(trimmed, 10);
          if (!isNaN(num) && num >= 1 && num <= opts.length) {
            e.preventDefault();
            const targetOpt = opts[num - 1];
            handleSelectChoice(
              targetOpt.title || targetOpt.text || String(targetOpt),
            );
            setQuery("");
            return;
          }
          if (trimmed === "") {
            e.preventDefault();
            const targetOpt = opts[choiceSelectedIndex] || opts[0];
            handleSelectChoice(
              targetOpt.title || targetOpt.text || String(targetOpt),
            );
            return;
          }
          // If user typed custom text, fall through to regular form submission
        }

        // 2. Numeric hotkeys (1-9) when textarea is empty
        if (
          query === "" &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !e.shiftKey
        ) {
          const num = parseInt(e.key, 10);
          if (!isNaN(num) && num >= 1 && num <= opts.length) {
            e.preventDefault();
            const targetOpt = opts[num - 1];
            handleSelectChoice(
              targetOpt.title || targetOpt.text || String(targetOpt),
            );
            return;
          }
        }

        // 3. ArrowUp / ArrowDown navigation when textarea is empty
        if (query === "" && e.key === "ArrowDown") {
          e.preventDefault();
          setChoiceSelectedIndex((prev) => (prev + 1) % opts.length);
          return;
        }
        if (query === "" && e.key === "ArrowUp") {
          e.preventDefault();
          setChoiceSelectedIndex((prev) =>
            prev <= 0 ? opts.length - 1 : prev - 1,
          );
          return;
        }
      }

      if (e.key === "Enter" && !e.shiftKey && !isMobileViewport) {
        e.preventDefault();
        onFormSubmit(e);
      } else if (handleKeyDown) {
        handleKeyDown(e);
      }
    };

    const models = CHAT_MODELS;

    const activeModel =
      models.find((m) => m.value === selectedModel) || models[0];

    const isReplyMode = messages && messages.length > 0;

    const renderModelDropdown = (isMinimal = false) => (
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsDropdownOpen((prev) => !prev);
            setHoveredModel(null);
          }}
          className={
            isMinimal
              ? `flex items-center gap-1 text-[13px] transition-colors cursor-pointer select-none py-1 px-2 rounded-[7px] border-0 text-[#7d7a75] hover:text-[#3d3b37] dark:text-[#96938d] dark:hover:text-[#d8d5ce] ${
                  isDropdownOpen
                    ? "bg-black/[0.05] dark:bg-white/[0.08] text-[#3d3b37] dark:text-[#d8d5ce]"
                    : "bg-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                }`
              : `flex items-center gap-1.5 px-2 py-1 rounded-[7px] text-[13px] transition-colors duration-160 cursor-pointer ${
                  isDropdownOpen
                    ? "text-[#3d3b37] dark:text-[#d8d5ce] bg-black/[0.05] dark:bg-white/[0.08]"
                    : "text-[#7d7a75] hover:text-[#3d3b37] dark:text-[#96938d] dark:hover:text-[#d8d5ce] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                }`
          }
        >
          {!isMinimal && (
            <KagzIcon
              size={16}
              className="shrink-0 select-none text-[#7d7a75] dark:text-[#96938d]"
            />
          )}
          <span style={{ fontWeight: 450 }}>{activeModel.label}</span>
        </button>

        {isMobileViewport ? (
          typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {isDropdownOpen && (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="fixed inset-0 bg-black/55 z-[100000]"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsDropdownOpen(false);
                      setHoveredModel(null);
                    }}
                  />
                  <motion.div
                    ref={mobileSheetRef}
                    role="listbox"
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    exit={{ y: "100%" }}
                    transition={{
                      type: "spring",
                      stiffness: 380,
                      damping: 34,
                      mass: 0.8,
                    }}
                    className="fixed inset-x-0 bottom-0 w-full rounded-t-[18px] bg-[var(--c-surface-elevated)] border-t border-[var(--c-border-hairline)] pt-2 pb-[calc(18px+env(safe-area-inset-bottom,0px))] px-2 max-h-[75dvh] overflow-y-auto z-[100001] shadow-[0_-12px_36px_rgba(0,0,0,0.35)] select-none"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/25 mx-auto mb-2.5 shrink-0" />
                    <div className="flex flex-col gap-0.5">
                      {models.map((model) => {
                        const isActive = selectedModel === model.value;
                        return (
                          <button
                            key={model.value}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onClick={() => {
                              setSelectedModel(model.value);
                              setIsDropdownOpen(false);
                              setHoveredModel(null);
                            }}
                            className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-left active:scale-[0.99] transition-all duration-150 cursor-pointer ${
                              isActive
                                ? "bg-[var(--ca-selected)] text-[var(--c-text-primary)]"
                                : "text-[var(--c-text-primary)] hover:bg-[var(--ca-hover)]"
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <div className="w-7 h-7 shrink-0 flex items-center justify-center mt-0.5">
                                <KagzIcon
                                  size={20}
                                  className="select-none text-[#7d7a75] dark:text-[#96938d]"
                                />
                              </div>
                              <div className="flex flex-col min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`text-[15px] leading-snug ${isActive ? "font-medium" : "font-normal"}`}
                                  >
                                    {model.label}
                                  </span>
                                  {model.badge && (
                                    <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--ca-hover)] text-[10.5px] font-medium text-[var(--c-text-tertiary)]">
                                      {model.badge}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[12.5px] text-[var(--c-text-secondary)] leading-tight mt-0.5">
                                  {model.subtitle}
                                </span>
                              </div>
                            </div>
                            {isActive && (
                              <span className="material-symbols-outlined text-[18px] text-[var(--c-brand)] select-none shrink-0 ml-2">
                                check
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>,
            document.body,
          )
        ) : (
          <AnimatePresence>
            {isDropdownOpen && (
              <motion.div
                role="listbox"
                initial={{
                  opacity: 0,
                  y: openDirection === "down" ? -4 : 4,
                  scale: 0.98,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: openDirection === "down" ? -4 : 4,
                  scale: 0.98,
                }}
                transition={{ duration: 0.16, ease: "easeOut" }}
                onMouseLeave={() => setHoveredModel(null)}
                className={`absolute right-0 ${
                  openDirection === "down"
                    ? "top-full mt-1.5"
                    : "bottom-full mb-1.5"
                } w-[315px] max-w-[calc(100vw-32px)] bg-[var(--c-surface-elevated)] border border-[var(--c-border-hairline)] shadow-[var(--shadow-menu)] z-50 overflow-visible rounded-[14px] p-1.5 select-none`}
              >
                {!isRightPanel &&
                  typeof window !== "undefined" &&
                  window.innerWidth >= 768 &&
                  hoveredModel && (
                    <ModelPreviewCard model={hoveredModel} side={previewSide} />
                  )}

                <div className="flex flex-col gap-0.5">
                  {models.map((model) => {
                    const isActive = selectedModel === model.value;

                    return (
                      <button
                        key={model.value}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onMouseEnter={() => {
                          if (!isRightPanel) setHoveredModel(model);
                        }}
                        onClick={() => {
                          setSelectedModel(model.value);
                          setIsDropdownOpen(false);
                          setHoveredModel(null);
                        }}
                        className={`flex items-start w-full px-2.5 py-2 rounded-[8px] text-left transition-colors duration-160 cursor-pointer ${
                          isActive
                            ? "bg-[var(--ca-selected)] text-[var(--c-text-primary)]"
                            : "text-[var(--c-text-secondary)] hover:text-[var(--c-text-primary)] hover:bg-[var(--ca-hover)]"
                        }`}
                      >
                        <div className="w-7 h-7 shrink-0 flex items-center justify-center mt-0.5">
                          <KagzIcon
                            size={22}
                            className="select-none text-[#7d7a75] dark:text-[#96938d]"
                          />
                        </div>
                        <div className="flex flex-col ml-1.5 min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`text-[14.5px] leading-snug ${isActive ? "font-medium text-[var(--c-text-primary)]" : "font-normal text-[var(--c-text-primary)]"}`}
                            >
                              {model.label}
                            </span>
                            {model.badge && (
                              <span className="px-1.5 py-0.5 rounded-[4px] bg-[var(--ca-hover)] text-[10.5px] font-medium text-[var(--c-text-tertiary)]">
                                {model.badge}
                              </span>
                            )}
                          </div>
                          <span className="text-[12.5px] text-[var(--c-text-tertiary)] leading-tight mt-0.5">
                            {model.subtitle}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    );

    return (
      <div className="w-full relative">
        {/* Floating Tool Mention Menu */}
        <AnimatePresence>
          {isMentionOpen && (
            <ToolMentionMenu
              isOpen={isMentionOpen}
              selectedIndex={mentionSelectedIndex}
              filterText={mentionFilter}
              onSelect={(tool) => {
                if (tool.id === "thinking") {
                  setIsThinking(true);
                } else {
                  setActiveTool(tool);
                }
                setIsMentionOpen(false);
                const cleaned = query
                  .replace(/(?:^|\s)@[a-zA-Z0-9_-]*$/, "")
                  .trim();
                setQuery(cleaned);
                if (textareaRef?.current) textareaRef.current.focus();
              }}
              onClose={() => setIsMentionOpen(false)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {chatError && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="flex items-center justify-between mb-2 px-3.5 py-2 rounded-[16px] bg-[var(--sources-card-bg)] border border-[var(--border)] shadow-[0_4px_16px_rgba(0,0,0,0.06)] text-[13.5px]"
            >
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <span className="material-symbols-outlined text-[16px] leading-none select-none text-red-500 shrink-0">
                  error
                </span>
                <span className="truncate font-medium text-[var(--composer-text)]">
                  {chatError.message || "Failed to generate response"}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={retryLastMessage}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12.5px] font-medium bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200 transition-colors shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px] leading-none select-none">
                    refresh
                  </span>
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={clearChatError}
                  className="p-1 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors cursor-pointer"
                  title="Dismiss"
                >
                  <span className="material-symbols-outlined text-[14px] leading-none select-none">
                    close
                  </span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Interactive Choice Card / Gmail Permission Card docked directly above composer */}
        <AnimatePresence>
          {activeChoicePrompt && (
            <div className="mb-2 w-full">
              {activeChoicePrompt.approval?.kind === "gmail_permission" ? (
                <GmailPermissionCard
                  key={activeChoicePrompt.id}
                  approval={activeChoicePrompt.approval}
                  question={activeChoicePrompt.question}
                  onApprove={() => handleSelectChoice("Approve")}
                  onCancel={() => handleSelectChoice("Cancel")}
                />
              ) : (
                <InteractiveChoiceCard
                  question={activeChoicePrompt.question}
                  options={activeChoicePrompt.options}
                  selectedIndex={choiceSelectedIndex}
                  onSelectedIndexChange={setChoiceSelectedIndex}
                  onSelect={handleSelectChoice}
                  onSkip={handleSkipChoice}
                  onDismiss={handleSkipChoice}
                />
              )}
            </div>
          )}
        </AnimatePresence>

        {isReplyMode || isMobileViewport ? (
          /* Reply Mode / Mobile Composer (Rounded rectangle matching KagZ) */
          <form
            onSubmit={onFormSubmit}
            className="flex flex-col w-full mx-auto"
          >
            {/* Top Context Pills (Page Context) */}
            {attachedPage && (
              <div className="flex items-center gap-1.5 mb-2 px-1 flex-wrap">
                <div className="inline-flex items-center gap-2 pl-3 pr-2 py-1 rounded-[10px] bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.07] dark:hover:bg-white/[0.1] border border-black/[0.04] dark:border-white/[0.08] text-[13px] font-medium text-gray-600 dark:text-neutral-300 transition-colors select-none group max-w-full">
                  <PageIcon
                    size={17}
                    className="shrink-0 text-gray-400 dark:text-neutral-400"
                  />
                  <span className="max-w-[260px] truncate leading-tight">
                    {attachedPage.title || "Untitled"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachedPage(null)}
                    className="w-4.5 h-4.5 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer ml-0.5"
                    title="Remove page context"
                    aria-label="Remove page context"
                  >
                    <HugeiconsIcon
                      icon={Cancel01Icon}
                      size={10}
                      className="shrink-0 select-none"
                    />
                  </button>
                </div>
              </div>
            )}

            {(() => {
              const isPcPill = !isMobileViewport && !isRightPanel;
              const attachBtn = (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleAttachPage();
                  }}
                  className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer select-none border-0 shrink-0 ${
                    attachedPage
                      ? "text-[#007AFF] dark:text-[#2f88ff] bg-[#007AFF]/10"
                      : "text-gray-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/10"
                  }`}
                  title={
                    attachedPage
                      ? `Page added: ${attachedPage.title || "Untitled"} (Click to remove)`
                      : activePage
                        ? `Add current page: ${activePage.title || "Untitled"}`
                        : "Add current page"
                  }
                  aria-label="Add current page context"
                >
                  <PlusIcon size={15} className="shrink-0" />
                </button>
              );

              const thinkingBtn = (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsThinking(!isThinking);
                  }}
                  className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors cursor-pointer select-none border-0 shrink-0 ${
                    isThinking
                      ? "text-red-500 dark:text-red-400 hover:bg-black/5 dark:hover:bg-white/10"
                      : "text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10"
                  }`}
                  title={isThinking ? "Thinking Enabled" : "Enable Thinking"}
                  aria-label="Toggle Thinking"
                >
                  {isThinking ? (
                    <HighThinkingIcon size={21} className="shrink-0" />
                  ) : (
                    <Brain size={17} strokeWidth={1.75} className="shrink-0" />
                  )}
                </button>
              );

              const textareaEl = (
                <textarea
                  ref={textareaRef}
                  value={query}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuery(val);
                    const cursor = e.target.selectionStart ?? val.length;
                    const textBeforeCursor = val.slice(0, cursor);
                    const match = textBeforeCursor.match(
                      /(?:^|\s)@([a-zA-Z0-9_-]*)$/,
                    );
                    if (match) {
                      setIsMentionOpen(true);
                      setMentionFilter(match[1]);
                      setMentionSelectedIndex(0);
                    } else if (isMentionOpen) {
                      setIsMentionOpen(false);
                    }
                  }}
                  onKeyUp={(e) => {
                    if (
                      e.key !== "ArrowLeft" &&
                      e.key !== "ArrowRight" &&
                      e.key !== "Home" &&
                      e.key !== "End"
                    ) {
                      return;
                    }
                    const cursor =
                      e.target.selectionStart ?? e.target.value.length;
                    const textBeforeCursor = e.target.value.slice(0, cursor);
                    const match = textBeforeCursor.match(
                      /(?:^|\s)@([a-zA-Z0-9_-]*)$/,
                    );
                    if (match) {
                      setIsMentionOpen(true);
                      setMentionFilter(match[1]);
                    } else if (isMentionOpen) {
                      setIsMentionOpen(false);
                    }
                  }}
                  onKeyDown={onKeyDown}
                  onFocus={onComposerFocus}
                  enterKeyHint={isMobileViewport ? "enter" : "send"}
                  placeholder={
                    activeChoicePrompt
                      ? "Or reply directly..."
                      : activeTool?.id === "research"
                        ? "Ask anything to research deeply..."
                        : activeTool
                          ? `Ask anything with ${activeTool.label.toLowerCase()}...`
                          : "Ask KagZ"
                  }
                  rows={1}
                  autoFocus={!isMobileViewport}
                  className={`flex-1 min-w-[120px] bg-transparent resize-none outline-none border-0 m-0 text-[14.5px] leading-[23px] font-normal text-[var(--c-text-primary)] placeholder-[var(--c-text-tertiary)] px-0 custom-scrollbar max-h-[180px] ${
                    isPcPill || isRightPanel
                      ? "py-[4.5px] min-h-[32px]"
                      : "py-0 min-h-[24px]"
                  }`}
                  style={{
                    height: isPcPill || isRightPanel ? "32px" : "24px",
                  }}
                />
              );

              const sendOrStopBtn = isStreaming ? (
                isResponseWriting ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      stopGeneration();
                    }}
                    className="group/stop relative w-[40px] h-[40px] rounded-full md:w-[30px] md:h-[30px] md:rounded-[8px] flex items-center justify-center text-gray-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                    title="Stop generation"
                  >
                    <span className="absolute inset-0 flex items-center justify-center transition-opacity duration-200 ease-out opacity-100 group-hover/stop:opacity-0 text-[#8e8e93] dark:text-[#a09d96]">
                      <span className="quill-writing-animation">
                        <HugeiconsIcon
                          icon={QuillWrite01Icon}
                          size={16}
                          strokeWidth={1.8}
                        />
                      </span>
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center transition-opacity duration-200 ease-out opacity-0 group-hover/stop:opacity-100 text-gray-900 dark:text-white">
                      <div className="w-3.5 h-3.5 bg-black dark:bg-white rounded-[2.5px]" />
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      stopGeneration();
                    }}
                    className="w-[40px] h-[40px] rounded-full md:w-[30px] md:h-[30px] md:rounded-[8px] flex items-center justify-center text-gray-900 dark:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                    title="Stop generation"
                  >
                    <div className="w-3.5 h-3.5 bg-black dark:bg-white rounded-[2.5px]" />
                  </button>
                )
              ) : (
                <button
                  type="submit"
                  disabled={!query.trim()}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[40px] h-[40px] rounded-full bg-[rgb(53,132,224)] text-white hover:bg-[rgb(43,118,208)] md:w-[30px] md:h-[30px] md:rounded-[8px] md:bg-[#1a1918] md:hover:bg-[#333230] md:dark:bg-white md:dark:text-black md:dark:hover:bg-gray-200 flex items-center justify-center disabled:opacity-45 md:disabled:opacity-35 transition-colors shadow-sm cursor-pointer shrink-0"
                  title="Send message (Enter)"
                >
                  <UpArrowIcon
                    size={18}
                    className="shrink-0 select-none text-current"
                  />
                </button>
              );

              const quotePillEl =
                quotedItems.length > 0 ? (
                  <div className="mb-2.5 flex items-center flex-wrap gap-1.5 max-w-full">
                    {quotedItems.map((item) => (
                      <div
                        key={item.id}
                        className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-2 ${
                          isPcPill || isRightPanel
                            ? "rounded-[9px]"
                            : "rounded-[19px]"
                        } bg-black/[0.04] dark:bg-white/[0.06] text-[12.5px] font-normal text-[#2c2c2b] dark:text-[#f0efed] select-none max-w-full`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <CornerDownRight
                          size={12.5}
                          strokeWidth={1.8}
                          className="shrink-0 text-[#7d7a75] dark:text-[#ada9a3]"
                        />
                        <span className="max-w-[200px] sm:max-w-[260px] truncate leading-tight">
                          “{item.text.replace(/\s+/g, " ")}”
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveQuote?.(item.id)}
                          className="w-4 h-4 rounded-full flex items-center justify-center text-[#7d7a75] hover:text-[#2c2c2b] dark:text-[#ada9a3] dark:hover:text-[#f0efed] hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                          title="Remove quote"
                          aria-label="Remove quote"
                        >
                          <HugeiconsIcon
                            icon={Cancel01Icon}
                            size={10}
                            className="shrink-0 select-none"
                          />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null;

              if (isPcPill) {
                return (
                  <>
                    {/* PC Active Chat Compact Composer */}
                    <div
                      className={`KagZ-composer-box relative flex w-full rounded-[14px] border focus-within:border-black/[0.14] dark:focus-within:border-[rgb(70,70,70)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition-all duration-200 cursor-text ${
                        quotePillEl
                          ? "flex-col px-1.5 pt-[6px] pb-2.5"
                          : "items-end gap-2 pl-3.5 pr-[11.3px] py-[7px]"
                      }`}
                      onClick={() => textareaRef?.current?.focus()}
                    >
                      {quotePillEl}
                      <div
                        className={`flex items-end gap-2 w-full ${quotePillEl ? "pl-2 pr-[5.3px] min-h-[40px]" : ""}`}
                      >
                        <div className="flex items-center flex-wrap flex-1 min-w-0 gap-x-1.5">
                          {activeTool && (
                            <div className="inline-flex items-center gap-1.5 py-0.5 select-none shrink-0 mr-1 text-[13.5px]">
                              {activeTool.toolkit ? (
                                <ToolkitIcon
                                  toolkit={activeTool.toolkit}
                                  className="w-[15px] h-[15px] shrink-0"
                                />
                              ) : typeof activeTool.icon === "function" ? (
                                <activeTool.icon
                                  size={15}
                                  className="shrink-0 text-[#007AFF] dark:text-[#2f88ff]"
                                />
                              ) : activeTool.icon ? (
                                <HugeiconsIcon
                                  icon={activeTool.icon}
                                  size={15}
                                  strokeWidth={2}
                                  className="shrink-0 text-[#007AFF] dark:text-[#2f88ff]"
                                />
                              ) : null}
                              <span className="text-[#007AFF] dark:text-[#2f88ff] font-medium">
                                {activeTool.label}
                              </span>
                            </div>
                          )}
                          {textareaEl}
                        </div>

                        <div className="flex items-center shrink-0 self-end">
                          {sendOrStopBtn}
                        </div>
                      </div>
                    </div>

                    {/* Footer Controls below PC Composer */}
                    <div className="relative flex items-center justify-between mt-1.5 px-3">
                      <div className="flex items-center gap-1">{attachBtn}</div>
                      <span className="absolute left-1/2 -translate-x-1/2 text-[11.5px] text-[#7A7875] select-none pointer-events-none whitespace-nowrap">
                        KagZ is AI and can make mistakes.
                      </span>
                      <div className="flex items-center gap-1">
                        {thinkingBtn}
                        {renderModelDropdown(true)}
                      </div>
                    </div>
                  </>
                );
              }

              if (!isPcPill && !isRightPanel) {
                return (
                  <div
                    className={`KagZ-composer-box relative flex w-full transition-colors duration-150 cursor-text ${
                      quotePillEl
                        ? "flex-col p-[10px] rounded-[28px]"
                        : "items-end gap-1.5 p-[10px] min-h-[60px] rounded-[30px]"
                    }`}
                    onClick={() => textareaRef?.current?.focus()}
                  >
                    {quotePillEl}
                    <div className="flex items-end gap-2 w-full">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleAttachPage();
                        }}
                        className={`w-[40px] h-[40px] rounded-full flex items-center justify-center transition-colors cursor-pointer select-none border-0 shrink-0 ${
                          attachedPage
                            ? "text-[#007AFF] dark:text-[#2f88ff] bg-[#007AFF]/10"
                            : "text-[#55524d] dark:text-[#ece9e3] hover:bg-black/5 dark:hover:bg-white/10"
                        }`}
                        title={
                          attachedPage
                            ? `Page added: ${attachedPage.title || "Untitled"} (Click to remove)`
                            : activePage
                              ? `Add current page: ${activePage.title || "Untitled"}`
                              : "Add current page"
                        }
                        aria-label="Add current page context"
                      >
                        <PlusIcon size={20} className="shrink-0" />
                      </button>

                      <div className="flex items-center flex-wrap gap-x-1.5 flex-1 min-w-0 min-h-[40px] self-center">
                        {activeTool && (
                          <div className="inline-flex items-center gap-1.5 py-0.5 select-none shrink-0 mr-1 text-[13.5px] self-center">
                            {activeTool.toolkit ? (
                              <ToolkitIcon
                                toolkit={activeTool.toolkit}
                                className="w-[15px] h-[15px] shrink-0"
                              />
                            ) : typeof activeTool.icon === "function" ? (
                              <activeTool.icon
                                size={15}
                                className="shrink-0 text-[#007AFF] dark:text-[#2f88ff]"
                              />
                            ) : activeTool.icon ? (
                              <HugeiconsIcon
                                icon={activeTool.icon}
                                size={15}
                                strokeWidth={2}
                                className="shrink-0 text-[#007AFF] dark:text-[#2f88ff]"
                              />
                            ) : null}
                            <span className="text-[#007AFF] dark:text-[#2f88ff] font-medium">
                              {activeTool.label}
                            </span>
                          </div>
                        )}
                        {textareaEl}
                      </div>

                      <div className="flex items-center shrink-0">
                        {sendOrStopBtn}
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <>
                  {/* Mobile / Right Panel Composer Box */}
                  <div
                    className={`KagZ-composer-box relative flex w-full border focus-within:border-black/[0.14] dark:focus-within:border-[rgb(70,70,70)] shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition-all duration-200 cursor-text ${
                      isRightPanel
                        ? quotePillEl
                          ? "flex-col px-1.5 pt-[6px] pb-2.5 rounded-[14px]"
                          : "items-end gap-2 pl-3.5 pr-[11.3px] py-[7px] rounded-[14px]"
                        : `flex-col ${quotePillEl ? "px-1.5 pt-[6px] pb-3" : "px-4 pt-3 pb-2.5"} rounded-[24px]`
                    }`}
                    onClick={() => textareaRef?.current?.focus()}
                  >
                    {quotePillEl}
                    <div
                      className={
                        isRightPanel
                          ? `flex items-end gap-2 w-full ${quotePillEl ? "pl-2 pr-[5.3px] min-h-[40px]" : ""}`
                          : quotePillEl
                            ? "px-2.5 min-h-[38px]"
                            : "contents"
                      }
                    >
                      <div
                        className={`flex flex-wrap gap-x-1.5 ${
                          isRightPanel
                            ? "items-center flex-1 min-w-0"
                            : "items-start w-full"
                        }`}
                      >
                        {activeTool && (
                          <div className="inline-flex items-center gap-1.5 py-0.5 select-none shrink-0 mr-1 text-[13.5px] self-center">
                            {activeTool.toolkit ? (
                              <ToolkitIcon
                                toolkit={activeTool.toolkit}
                                className="w-[15px] h-[15px] shrink-0"
                              />
                            ) : typeof activeTool.icon === "function" ? (
                              <activeTool.icon
                                size={15}
                                className="shrink-0 text-[#007AFF] dark:text-[#2f88ff]"
                              />
                            ) : activeTool.icon ? (
                              <HugeiconsIcon
                                icon={activeTool.icon}
                                size={15}
                                strokeWidth={2}
                                className="shrink-0 text-[#007AFF] dark:text-[#2f88ff]"
                              />
                            ) : null}
                            <span className="text-[#007AFF] dark:text-[#2f88ff] font-medium">
                              {activeTool.label}
                            </span>
                          </div>
                        )}
                        {textareaEl}
                      </div>

                      {isRightPanel ? (
                        <div className="flex items-center shrink-0 self-end">
                          {sendOrStopBtn}
                        </div>
                      ) : (
                        /* Mobile: all controls stay inside the composer */
                        <div className="flex items-center justify-between mt-2 -mx-1 relative">
                          <div className="flex items-center gap-1">
                            {attachBtn}
                            {thinkingBtn}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {renderModelDropdown(true)}
                            {sendOrStopBtn}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer Controls below composer (right panel only; mobile keeps them inside) */}
                  {isRightPanel && (
                    <div className="relative flex items-center justify-between px-2 mt-1.5">
                      <div className="flex items-center gap-1">{attachBtn}</div>
                      <div className="flex items-center gap-1">
                        {thinkingBtn}
                        {renderModelDropdown(true)}
                      </div>
                    </div>
                  )}

                  {/* Centered Disclaimer below box */}
                  <div className="hidden sm:flex items-center justify-center mt-1.5 pointer-events-none">
                    <span className="text-[11.5px] text-[#7A7875] select-none text-center">
                      KagZ is AI and can make mistakes.
                    </span>
                  </div>
                </>
              );
            })()}
          </form>
        ) : (
          /* Regular Composer (New Chat / Empty messages state) */
          <form
            onSubmit={onFormSubmit}
            className="KagZ-composer-box flex flex-col border rounded-[14px] md:rounded-[15px] shadow-[0_2px_12px_rgb(0,0,0,0.04)] focus-within:shadow-[0_4px_24px_rgba(0,0,0,0.08)] transition-all duration-200 px-4 pt-3 pb-2 md:pt-3 md:pb-2.5 mx-auto"
          >
            {/* Top Context Pills (Page Context) */}
            {attachedPage && (
              <div className="flex items-center gap-1.5 mb-2 pt-0.5 flex-wrap">
                <div className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-[10px] bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.07] dark:hover:bg-white/[0.1] border border-black/[0.04] dark:border-white/[0.08] text-[13px] font-medium text-gray-600 dark:text-neutral-300 transition-colors select-none group max-w-full">
                  <PageIcon
                    size={17}
                    className="shrink-0 text-gray-400 dark:text-neutral-400"
                  />
                  <span className="max-w-[260px] truncate leading-tight">
                    {attachedPage.title || "Untitled"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachedPage(null)}
                    className="w-4.5 h-4.5 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-white hover:bg-black/10 dark:hover:bg-white/10 transition-colors cursor-pointer ml-0.5"
                    title="Remove page context"
                    aria-label="Remove page context"
                  >
                    <HugeiconsIcon
                      icon={Cancel01Icon}
                      size={10}
                      className="shrink-0 select-none"
                    />
                  </button>
                </div>
              </div>
            )}

            <div
              className="flex items-start flex-wrap w-full cursor-text gap-x-1.5"
              onClick={() => textareaRef?.current?.focus()}
            >
              {activeTool && (
                <div className="inline-flex items-center gap-1.5 py-1 select-none shrink-0 text-[16px] leading-[1.5]">
                  {activeTool.icon && (
                    <HugeiconsIcon
                      icon={activeTool.icon}
                      size={17}
                      strokeWidth={2}
                      className="shrink-0 text-[#007AFF] dark:text-[#2f88ff]"
                    />
                  )}
                  <span className="text-[#007AFF] dark:text-[#2f88ff] font-medium leading-[1.5]">
                    {activeTool.label}
                  </span>
                </div>
              )}
              <div
                className={`relative ${activeTool ? "flex-1 min-w-[120px]" : "w-full"}`}
              >
                {!isMobileViewport &&
                  !query &&
                  !activeChoicePrompt &&
                  !activeTool && (
                    <div className="absolute top-0 left-0 right-0 pointer-events-none px-1 py-1 text-[15.5px] leading-[1.5] text-[var(--text-muted)] select-none overflow-hidden">
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={suggestionIndex}
                          initial={{ opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -3 }}
                          transition={{
                            duration: 0.2,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          className="inline-flex items-baseline gap-2 truncate max-w-full leading-[1.5]"
                        >
                          <span className="truncate leading-[1.5]">
                            {currentSuggestion?.placeholder}
                          </span>
                          {!isRightPanel && (
                            <span className="shrink-0 text-[11px] leading-none px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-neutral-400 font-mono tracking-wide align-middle inline-block">
                              Tab ⇥
                            </span>
                          )}
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  )}
                <textarea
                  ref={textareaRef}
                  value={query}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuery(val);
                    const cursor = e.target.selectionStart ?? val.length;
                    const textBeforeCursor = val.slice(0, cursor);
                    const match = textBeforeCursor.match(
                      /(?:^|\s)@([a-zA-Z0-9_-]*)$/,
                    );
                    if (match) {
                      setIsMentionOpen(true);
                      setMentionFilter(match[1]);
                      setMentionSelectedIndex(0);
                    } else if (isMentionOpen) {
                      setIsMentionOpen(false);
                    }
                  }}
                  onKeyUp={(e) => {
                    if (
                      e.key !== "ArrowLeft" &&
                      e.key !== "ArrowRight" &&
                      e.key !== "Home" &&
                      e.key !== "End"
                    ) {
                      return;
                    }
                    const cursor =
                      e.target.selectionStart ?? e.target.value.length;
                    const textBeforeCursor = e.target.value.slice(0, cursor);
                    const match = textBeforeCursor.match(
                      /(?:^|\s)@([a-zA-Z0-9_-]*)$/,
                    );
                    if (match) {
                      setIsMentionOpen(true);
                      setMentionFilter(match[1]);
                    } else if (isMentionOpen) {
                      setIsMentionOpen(false);
                    }
                  }}
                  onKeyDown={onKeyDown}
                  onFocus={onComposerFocus}
                  enterKeyHint={isMobileViewport ? "enter" : "send"}
                  placeholder={
                    activeChoicePrompt
                      ? "Or reply directly..."
                      : activeTool?.id === "research"
                        ? "Ask anything to research deeply..."
                        : activeTool
                          ? `Ask anything with ${activeTool.label.toLowerCase()}...`
                          : isMobileViewport
                            ? "Ask anything..."
                            : ""
                  }
                  rows={1}
                  autoFocus
                  className="w-full bg-transparent resize-none outline-none border-0 m-0 text-[15px] leading-[22px] font-normal text-[var(--c-text-primary)] placeholder-[var(--c-text-tertiary)] px-1 py-1 custom-scrollbar overflow-y-hidden"
                  style={{ minHeight: "30px", maxHeight: "240px" }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between mt-2.5 md:mt-1.5 pt-0.5 relative">
              {/* Left Controls */}
              <div className="flex items-center gap-1 -ml-1">
                <button
                  type="button"
                  onClick={handleToggleAttachPage}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer select-none border-0 ${
                    attachedPage
                      ? "text-[#007AFF] dark:text-[#2f88ff] bg-[#007AFF]/10 dark:bg-[#007AFF]/15 hover:bg-[#007AFF]/20"
                      : "text-[#77736d] dark:text-[#c9c6c0] hover:text-[#2c2a27] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                  title={
                    attachedPage
                      ? `Page added: ${attachedPage.title || "Untitled"} (Click to remove)`
                      : activePage
                        ? `Add current page: ${activePage.title || "Untitled"}`
                        : "Add current page"
                  }
                  aria-label="Add current page context"
                >
                  <PlusIcon size={16} className="shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsThinking(!isThinking)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer select-none border-0 ${
                    isThinking
                      ? "text-red-500 dark:text-red-400 hover:bg-red-500/10"
                      : "text-gray-400 dark:text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 hover:bg-black/5 dark:hover:bg-white/5"
                  }`}
                  title={isThinking ? "Thinking Enabled" : "Enable Thinking"}
                  aria-label="Toggle Thinking"
                >
                  {isThinking ? (
                    <HighThinkingIcon size={23} className="shrink-0" />
                  ) : (
                    <HugeiconsIcon
                      icon={Brain03Icon}
                      size={18.5}
                      strokeWidth={1.8}
                      className="shrink-0"
                    />
                  )}
                </button>
              </div>

              {/* Right Controls */}
              <div className="flex items-center gap-1.5 -mr-1.5 md:mr-0 md:gap-2">
                {renderModelDropdown()}

                {isStreaming ? (
                  isResponseWriting ? (
                    <button
                      type="button"
                      onClick={stopGeneration}
                      className="group/stop relative w-9 h-9 rounded-full md:w-[38px] md:h-[38px] md:rounded-[9px] bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 flex items-center justify-center text-gray-900 dark:text-white transition-colors shadow-sm ml-1 cursor-pointer"
                      title="Stop generation"
                    >
                      {/* Normal state: Animated Feather/Quill with writing sway */}
                      <span className="absolute inset-0 flex items-center justify-center transition-opacity duration-200 ease-out opacity-100 group-hover/stop:opacity-0 text-[#8e8e93] dark:text-[#a09d96]">
                        <span className="quill-writing-animation">
                          <HugeiconsIcon
                            icon={QuillWrite01Icon}
                            size={18}
                            strokeWidth={1.8}
                          />
                        </span>
                      </span>

                      {/* Hover state: Stop Button */}
                      <span className="absolute inset-0 flex items-center justify-center transition-opacity duration-200 ease-out opacity-0 group-hover/stop:opacity-100 text-gray-900 dark:text-white">
                        <div className="w-4 h-4 bg-black dark:bg-white rounded-[3px]" />
                      </span>
                    </button>
                  ) : (
                    /* Thinking / Tool phase: Direct Stop Button (No feather writing animation) */
                    <button
                      type="button"
                      onClick={stopGeneration}
                      className="w-9 h-9 rounded-full md:w-[38px] md:h-[38px] md:rounded-[9px] bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 flex items-center justify-center text-gray-900 dark:text-white transition-colors shadow-sm ml-1 cursor-pointer"
                      title="Stop generation"
                    >
                      <div className="w-4 h-4 bg-black dark:bg-white rounded-[3px]" />
                    </button>
                  )
                ) : (
                  <button
                    type="submit"
                    disabled={!query.trim()}
                    className="w-9 h-9 rounded-full md:w-[38px] md:h-[38px] md:rounded-[9px] bg-[#1a1918] text-white hover:bg-[#333230] dark:bg-white dark:text-black dark:hover:bg-gray-200 flex items-center justify-center disabled:opacity-40 transition-colors shadow-sm ml-1 cursor-pointer"
                  >
                    <UpArrowIcon
                      size={20}
                      className="select-none text-current"
                    />
                  </button>
                )}
              </div>
            </div>
          </form>
        )}
      </div>
    );
  },
);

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
                        onHome={() => {
                          const lastPage = localStorage.getItem(
                            "noema-last-page-route",
                          );
                          navigate(lastPage || "/dashboard/page/new");
                        }}
                        onChat={() => {
                          if (activeSources) setActiveSources(null);
                        }}
                        onToggleSources={() => {
                          if (sessionSources.length === 0) return;
                          setActiveSources((prev) =>
                            prev ? null : sessionSources,
                          );
                        }}
                        selectedModel={selectedModel}
                        onSelectModel={setSelectedModel}
                        isThinking={isThinking}
                        onToggleThinking={() => setIsThinking((prev) => !prev)}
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
                        <RightPanelMessageItem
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
                        onHome={() => {
                          const lastPage = localStorage.getItem(
                            "noema-last-page-route",
                          );
                          navigate(lastPage || "/dashboard/page/new");
                        }}
                        onChat={() => {
                          if (activeSources) setActiveSources(null);
                        }}
                        onToggleSources={() => {
                          if (sessionSources.length === 0) return;
                          setActiveSources((prev) =>
                            prev ? null : sessionSources,
                          );
                        }}
                        selectedModel={selectedModel}
                        onSelectModel={setSelectedModel}
                        isThinking={isThinking}
                        onToggleThinking={() => setIsThinking((prev) => !prev)}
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
