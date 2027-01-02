import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { CHAT_MODELS } from "../../constants/chatModels";
import KagzIcon from "./KagzIcon";

const MobileBottomNav = ({
  activeTab = "chat",
  onHome,
  onChat,
  onToggleSources,
  hasSources = false,
  selectedModel,
  onSelectModel,
  isThinking = false,
  onToggleThinking,
}) => {
  const [isModelSheetOpen, setIsModelSheetOpen] = useState(false);

  const activeModel =
    CHAT_MODELS.find((m) => m.value === selectedModel) || CHAT_MODELS[0];

  useEffect(() => {
    if (!isModelSheetOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsModelSheetOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModelSheetOpen]);

  return (
    <>
      <nav
        className="mobile-bottom-nav md:hidden"
        aria-label="Mobile chat navigation"
      >
        <button
          className="mobile-nav-icon"
          type="button"
          aria-label="Home"
          data-icon="Home"
          aria-pressed={activeTab === "home"}
          onClick={() => onHome?.()}
        >
          <svg viewBox="0 0 24 24" strokeWidth="1.6" aria-hidden="true">
            <path
              className="fill"
              d="M10.7 3.5a2 2 0 0 1 2.6 0l7 6a2 2 0 0 1 .7 1.5v7.5a2.5 2.5 0 0 1-2.5 2.5H15v-5a3 3 0 0 0-6 0v5H5.5A2.5 2.5 0 0 1 3 18.5V11a2 2 0 0 1 .7-1.5Z"
            />
            <path d="M10.7 3.5a2 2 0 0 1 2.6 0l7 6a2 2 0 0 1 .7 1.5v7.5a2.5 2.5 0 0 1-2.5 2.5H15v-5a3 3 0 0 0-6 0v5H5.5A2.5 2.5 0 0 1 3 18.5V11a2 2 0 0 1 .7-1.5Z" />
          </svg>
        </button>

        <button
          className="mobile-nav-icon"
          type="button"
          aria-label="Chat"
          data-icon="Chat"
          aria-pressed={activeTab === "chat"}
          onClick={() => onChat?.()}
        >
          <svg viewBox="38 1 108 108" strokeWidth="7" aria-hidden="true">
            <path
              className="fill"
              d="M76 87 A45.5 37 0 1 0 58 77 C58 85 54 93 47.5 98 C58 98.5 69 94 76 87 Z"
            />
            <path d="M76 87 A45.5 37 0 1 0 58 77 C58 85 54 93 47.5 98 C58 98.5 69 94 76 87 Z" />
          </svg>
        </button>

        <button
          className="mobile-nav-icon"
          type="button"
          aria-label="Sources"
          data-icon="Sources"
          aria-pressed={activeTab === "sources"}
          disabled={!hasSources && activeTab !== "sources"}
          onClick={() => onToggleSources?.()}
          title={hasSources ? "Toggle sources" : "No sources yet"}
        >
          <svg viewBox="0 0 24 24" strokeWidth="1.6" aria-hidden="true">
            <path
              className="fill"
              d="M9 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 0 2-2V5a2 2 0 0 1 2-2Z"
            />
            <path d="M9 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 0 2-2V5a2 2 0 0 1 2-2Z" />
            <path className="flap" d="M7 8.5H5a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2" />
            <g className="marks">
              <path className="tick" pathLength="1" d="M11 8h6" />
              <path className="tick t2" pathLength="1" d="M11 12h4" />
            </g>
          </svg>
        </button>

        <button
          className="mobile-model-pill"
          type="button"
          aria-label="Select model"
          aria-haspopup="listbox"
          aria-expanded={isModelSheetOpen}
          onClick={() => setIsModelSheetOpen((prev) => !prev)}
        >
          <span>{activeModel.label}</span>
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={`transition-transform duration-200 ${isModelSheetOpen ? "rotate-180" : ""}`}
          >
            <path d="m7 10 5 5 5-5" />
          </svg>
        </button>
      </nav>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {isModelSheetOpen && (
              <div className="md:hidden fixed inset-0 z-[100000] flex flex-col justify-end pointer-events-auto">
                {/* Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                  onClick={() => setIsModelSheetOpen(false)}
                  className="absolute inset-0 bg-black/55"
                />

                {/* Bottom Sheet (matches SourcesSidebar mobile sheet) */}
                <motion.div
                  role="listbox"
                  aria-label="Select model"
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{
                    type: "spring",
                    stiffness: 380,
                    damping: 34,
                    mass: 0.8,
                  }}
                  className="relative z-10 w-full max-h-[75dvh] rounded-t-[32px] bg-[var(--c-surface-elevated)] border-t border-[var(--c-border-hairline)] pt-2 pb-[calc(10px+env(safe-area-inset-bottom,0px))] shadow-[0_-12px_36px_rgba(0,0,0,0.35)] flex flex-col overflow-hidden select-none"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="w-9 h-1 rounded-full bg-black/15 dark:bg-white/25 mx-auto mb-1 shrink-0" />

                  {/* Header */}
                  <div className="h-[40px] px-4 flex items-center justify-between border-b border-[var(--c-border-hairline)] shrink-0">
                    <span
                      style={{
                        fontFamily: '"Kag_Z Sans", sans-serif',
                        fontWeight: 300,
                      }}
                      className="text-[14px] font-normal text-[var(--c-text-primary)] tracking-[-0.01em]"
                    >
                      Select model
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsModelSheetOpen(false)}
                      className="w-7 h-7 flex items-center justify-center rounded-[8px] text-[var(--c-icon-secondary)] hover:text-[var(--c-text-primary)] hover:bg-[var(--ca-hover)] transition-colors cursor-pointer"
                      title="Close"
                      aria-label="Close"
                    >
                      <HugeiconsIcon
                        icon={Cancel01Icon}
                        size={15}
                        strokeWidth={2}
                      />
                    </button>
                  </div>

                  {/* Model List */}
                  <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-1 flex flex-col">
                    {CHAT_MODELS.map((model) => {
                      const isActive = selectedModel === model.value;
                      return (
                        <button
                          key={model.value}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onClick={() => {
                            onSelectModel?.(model.value);
                            setIsModelSheetOpen(false);
                          }}
                          className="w-full flex items-center justify-between gap-2.5 py-2 text-left transition-opacity active:opacity-70 cursor-pointer"
                        >
                          <KagzIcon
                            size={20}
                            className="shrink-0 select-none text-[#7d7a75] dark:text-[#96938d]"
                          />
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[15px] font-medium leading-[1.2] text-[var(--c-text-primary)] truncate">
                                {model.label}
                              </span>
                              {model.badge && (
                                <span className="px-1.5 py-[2px] rounded-full bg-black/[0.06] dark:bg-white/[0.1] text-[10.5px] font-medium leading-none text-[var(--c-text-secondary)]">
                                  {model.badge}
                                </span>
                              )}
                            </div>
                            <span className="text-[12.5px] leading-[1.25] text-[var(--c-text-secondary)] truncate">
                              {model.description || model.subtitle}
                            </span>
                          </div>
                          {isActive && (
                            <svg
                              viewBox="0 0 24 24"
                              className="w-[17px] h-[17px] shrink-0 text-[#2b7fff] dark:text-[#3b82f6]"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M5 12.5 9.5 17 19 7" />
                            </svg>
                          )}
                        </button>
                      );
                    })}

                    {typeof onToggleThinking === "function" && (
                      <>
                        <div className="h-px bg-[var(--c-border-hairline)] my-1.5" />
                        <span className="text-[12px] font-normal text-[var(--c-text-secondary)] pt-0.5 pb-0.5">
                          Thinking
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (isThinking) onToggleThinking();
                          }}
                          className="w-full flex items-center justify-between py-1.5 text-left transition-opacity active:opacity-70 cursor-pointer"
                        >
                          <span className="text-[15px] font-medium text-[var(--c-text-primary)]">
                            Off
                          </span>
                          {!isThinking && (
                            <svg
                              viewBox="0 0 24 24"
                              className="w-[17px] h-[17px] shrink-0 text-[#2b7fff] dark:text-[#3b82f6]"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M5 12.5 9.5 17 19 7" />
                            </svg>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!isThinking) onToggleThinking();
                          }}
                          className="w-full flex items-center justify-between py-1.5 text-left transition-opacity active:opacity-70 cursor-pointer"
                        >
                          <span className="text-[15px] font-medium text-[var(--c-text-primary)]">
                            High
                          </span>
                          {isThinking && (
                            <svg
                              viewBox="0 0 24 24"
                              className="w-[17px] h-[17px] shrink-0 text-[#2b7fff] dark:text-[#3b82f6]"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M5 12.5 9.5 17 19 7" />
                            </svg>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
};

export default React.memo(MobileBottomNav);
