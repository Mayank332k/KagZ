import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import PageIcon from "../UI/PageIcon";
import ConnectorsIcon from "../UI/ConnectorsIcon";
import ToolkitIcon from "../Connectors/ToolkitIcon";
import { FaviconIcon } from "./WorkingProcessAccordion";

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

export default React.memo(SourcesSidebar);
