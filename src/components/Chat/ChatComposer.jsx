import React, {
  useState,
  useRef,
  useEffect,
  useContext,
  useLayoutEffect,
  useMemo,
} from "react";
import { createPortal } from "react-dom";
import { Brain, CornerDownRight } from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Brain03Icon, QuillWrite01Icon } from "@hugeicons/core-free-icons";
import { motion, AnimatePresence } from "framer-motion";
import { ChatContext } from "../../context/ChatContextDefinition";
import { EditorContext } from "../../context/EditorContext";
import { useToast } from "../../context/ToastContext";
import KagzIcon from "../UI/KagzIcon";
import PlusIcon from "../UI/PlusIcon";
import ToolkitIcon from "../Connectors/ToolkitIcon";
import UpArrowIcon from "../UI/UpArrowIcon";
import PageIcon from "../UI/PageIcon";
import HighThinkingIcon from "../UI/HighThinkingIcon";
import InteractiveChoiceCard from "./InteractiveChoiceCard";
import GmailPermissionCard from "./GmailPermissionCard";
import ToolMentionMenu, { AVAILABLE_TOOLS } from "./ToolMentionMenu";
import { CHAT_MODELS } from "../../constants/chatModels";

export function parseInteractiveChoice(content) {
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
      if (
        isMobileViewport ||
        isRightPanel ||
        messages.length > 0 ||
        query.trim() !== ""
      ) {
        return undefined;
      }
      const interval = setInterval(() => {
        if (typeof document !== "undefined" && document.hidden) return;
        setSuggestionIndex((prev) => (prev + 1) % activeSuggestions.length);
      }, 3200);
      return () => clearInterval(interval);
    }, [
      isMobileViewport,
      isRightPanel,
      messages.length,
      query,
      activeSuggestions.length,
    ]);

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

export default ChatComposer;
