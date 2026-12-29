import React, { useState, useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CHAT_MODELS } from "../../constants/chatModels";
import HighThinkingIcon from "./HighThinkingIcon";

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
  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const modelWrapRef = useRef(null);

  const activeModel =
    CHAT_MODELS.find((m) => m.value === selectedModel) || CHAT_MODELS[0];

  useEffect(() => {
    if (!isModelMenuOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsModelMenuOpen(false);
    };
    const onPointerDown = (e) => {
      if (modelWrapRef.current && !modelWrapRef.current.contains(e.target)) {
        setIsModelMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isModelMenuOpen]);

  return (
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

      <div className="relative" ref={modelWrapRef}>
        <button
          className="mobile-model-pill"
          type="button"
          aria-label="Select model"
          aria-haspopup="listbox"
          aria-expanded={isModelMenuOpen}
          onClick={() => setIsModelMenuOpen((prev) => !prev)}
        >
          <span>{activeModel.label}</span>
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className={`transition-transform duration-200 ${isModelMenuOpen ? "rotate-180" : ""}`}
          >
            <path d="m7 10 5 5 5-5" />
          </svg>
        </button>

        <AnimatePresence>
          {isModelMenuOpen && (
            <motion.div
              role="listbox"
              aria-label="Select model"
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
              style={{ transformOrigin: "bottom right" }}
              className="absolute bottom-[calc(100%+12px)] right-0 w-[268px] max-w-[calc(100vw-24px)] rounded-[24px] bg-[#fcfcfb] dark:bg-[#2a2a2a] border-0 shadow-[0_14px_40px_rgba(0,0,0,0.16)] dark:shadow-[0_18px_48px_rgba(0,0,0,0.68)] py-2.5 z-[1000] select-none"
            >
              <div className="flex flex-col">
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
                        setIsModelMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-black/[0.05] dark:active:bg-white/[0.06] cursor-pointer"
                    >
                      <span className="w-5 h-5 shrink-0 flex items-center justify-center text-[#181817] dark:text-[#ece9e3]">
                        {isActive && (
                          <svg
                            viewBox="0 0 24 24"
                            className="w-[18px] h-[18px]"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M5 12.5 9.5 17 19 7" />
                          </svg>
                        )}
                      </span>
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="text-[15.5px] font-medium leading-[1.25] text-[#181817] dark:text-[#f2f0ec] truncate">
                          {model.subtitle}
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[13px] leading-[1.25] text-[#6b6760] dark:text-[#9a958e]">
                            {model.label}
                          </span>
                          {model.badge && (
                            <span className="px-1.5 py-[1px] rounded-[5px] bg-black/[0.06] dark:bg-white/[0.08] text-[10px] font-medium text-[#6b6760] dark:text-[#b5b0a8]">
                              {model.badge}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {typeof onToggleThinking === "function" && (
                <>
                  <div className="h-px bg-black/[0.08] dark:bg-white/[0.1] mx-4 my-1.5" />
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isThinking}
                    onClick={() => onToggleThinking()}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-black/[0.05] dark:active:bg-white/[0.06] cursor-pointer"
                  >
                    <span className="w-5 h-5 shrink-0 flex items-center justify-center">
                      {isThinking && <HighThinkingIcon size={18} />}
                    </span>
                    <span className="flex-1 text-[15px] font-medium text-[#181817] dark:text-[#f2f0ec]">
                      Thinking mode
                    </span>
                    <span
                      className={`text-[12.5px] font-medium transition-colors ${
                        isThinking
                          ? "text-[#007AFF] dark:text-[#4ea1ff]"
                          : "text-[#6b6760] dark:text-[#9a958e]"
                      }`}
                    >
                      {isThinking ? "On" : "Off"}
                    </span>
                  </button>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </nav>
  );
};

export default MobileBottomNav;
