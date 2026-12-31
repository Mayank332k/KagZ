import {
  useState,
  useEffect,
  useContext,
  useCallback,
  useRef,
  startTransition,
} from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useTheme } from "next-themes";
import { HugeiconsIcon } from "@hugeicons/react";
import { TextIcon } from "@hugeicons/core-free-icons";
import { ChatContext } from "../../context/ChatContextDefinition";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../context/ToastContext";
import ChevronRightIcon from "../UI/ChevronRightIcon";
import ConnectorsIcon from "../UI/ConnectorsIcon";
import AccountIcon from "../UI/AccountIcon";
import SecurityPrivacyIcon from "../UI/SecurityPrivacyIcon";
import ActionModal from "../UI/ActionModal";
import ConnectorsPanel from "../Connectors/ConnectorsPanel";

const AI_PERSONA_OPTIONS = [
  {
    id: "professional",
    label: "Professional",
    badge: "Default",
    desc: "Direct, structured, concise, and professional. Zero filler words or conversational pleasantries.",
    icon: "work",
  },
  {
    id: "playful_friend",
    label: "Playful Friend",
    badge: "Warm & Witty",
    desc: "Warm, witty, and conversational like an insightful close friend. Natural phrasing and fitting humor.",
    icon: "sentiment_very_satisfied",
  },
  {
    id: "concise",
    label: "Concise",
    badge: "Dense & Crisp",
    desc: "Extremely dense, bullet-point focused, 1-2 sentence answers. Straight to the point.",
    icon: "bolt",
  },
  {
    id: "socratic_mentor",
    label: "Socratic Mentor",
    badge: "Pedagogical",
    desc: "Encouraging teacher. Guides step-by-step using mental models, analogies, and intuitive questions.",
    icon: "school",
  },
  {
    id: "creative",
    label: "Creative Partner",
    badge: "Exploratory",
    desc: "Imaginative and enthusiastic. Offers novel angles, vivid phrasing, and creative brainstorming.",
    icon: "lightbulb",
  },
];

const SettingsModal = ({
  isOpen,
  onClose,
  isSettingsMobile,
  fontSize,
  setFontSize,
  fontFamily,
  setFontFamily,
  extraContrast,
  setExtraContrast,
  spellCheck,
  setSpellCheck,
}) => {
  const {
    user,
    logout,
    updatePreferences,
    memory: memoryStatus,
    refreshMemory,
  } = useAuth();
  const { showToast } = useToast();
  const { theme, setTheme } = useTheme();
  const { chatStartupMode, setChatStartupMode } = useContext(ChatContext);

  const handleThemeChange = useCallback(
    (nextTheme) => setTheme(nextTheme),
    [setTheme],
  );

  const [showClearDataModal, setShowClearDataModal] = useState(false);
  const [mascotEnabled, setMascotEnabled] = useState(() => {
    try {
      return localStorage.getItem("kagz-mascot-enabled") !== "false";
    } catch {
      return true;
    }
  });
  const [mascotVariant, setMascotVariant] = useState(() => {
    try {
      return localStorage.getItem("kagz-mascot-variant") === "v2"
        ? "v2"
        : "v1";
    } catch {
      return "v1";
    }
  });
  const handleToggleMascot = useCallback(() => {
    setMascotEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("kagz-mascot-enabled", String(next));
      } catch {
        // Ignore storage errors
      }
      window.dispatchEvent(
        new CustomEvent("kagz:mascot-toggle", { detail: next }),
      );
      return next;
    });
  }, []);
  const handleMascotVariantChange = useCallback((nextVariant) => {
    setMascotVariant(nextVariant);
    try {
      localStorage.setItem("kagz-mascot-variant", nextVariant);
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(
      new CustomEvent("kagz:mascot-variant", { detail: nextVariant }),
    );
  }, []);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [settingsTab, setSettingsTab] = useState("preferences");
  const [aiSubTab, setAiSubTab] = useState("general"); // 'general' | 'connectors'
  const [settingsSearchQuery, setSettingsSearchQuery] = useState("");
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const mobileSearchInputRef = useRef(null);
  const [cookiePrefs, setCookiePrefs] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("noema-cookie-prefs") ||
          '{"essential":true,"analytics":false,"marketing":false}',
      );
    } catch {
      return { essential: true, analytics: false, marketing: false };
    }
  });
  const [showCookiePanel, setShowCookiePanel] = useState(false);
  const [showFontDropdown, setShowFontDropdown] = useState(false);
  const [showThemeDropdown, setShowThemeDropdown] = useState(false);
  const [showStartupDropdown, setShowStartupDropdown] = useState(false);
  const [showPersonaDropdown, setShowPersonaDropdown] = useState(false);
  const [storageUsage, setStorageUsage] = useState("0 B");
  const [aiPersona, setAiPersona] = useState(
    () => user?.preferences?.aiPersona || "professional",
  );
  const [aiCustomInstructions, setAiCustomInstructions] = useState(
    () => user?.preferences?.customInstructions || "",
  );
  const [isSavingAiPrefs, setIsSavingAiPrefs] = useState(false);

  useEffect(() => {
    if (isOpen && settingsTab === "ai") {
      refreshMemory(true).catch(() => {});
    }
  }, [isOpen, settingsTab, refreshMemory]);

  useEffect(() => {
    if (user?.preferences) {
      if (user.preferences.aiPersona) setAiPersona(user.preferences.aiPersona);
      if (user.preferences.customInstructions !== undefined) {
        setAiCustomInstructions(user.preferences.customInstructions);
      }
    }
  }, [user?.preferences]);

  const countWords = (text) => {
    if (!text || !text.trim()) return 0;
    return text.trim().split(/\s+/).length;
  };

  const savedAiPersona = user?.preferences?.aiPersona || "professional";
  const savedAiInstructions = user?.preferences?.customInstructions || "";
  const hasAiPrefsChanged =
    aiPersona !== savedAiPersona ||
    aiCustomInstructions !== savedAiInstructions;

  const handleSaveAiPrefs = async () => {
    if (
      isSavingAiPrefs ||
      !hasAiPrefsChanged ||
      countWords(aiCustomInstructions) > 100
    )
      return;
    setIsSavingAiPrefs(true);
    try {
      await updatePreferences({
        aiPersona,
        customInstructions: aiCustomInstructions,
      });
      showToast("AI preferences saved successfully!", "success");
    } catch (err) {
      showToast(
        err.response?.data?.message || "Failed to save AI preferences",
        "error",
      );
    } finally {
      setIsSavingAiPrefs(false);
    }
  };

  const calcStorageUsage = () => {
    let total = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      total += (key.length + (localStorage.getItem(key) || "").length) * 2;
    }
    if (total < 1024) return `${total} B`;
    if (total < 1024 * 1024) return `${(total / 1024).toFixed(1)} KB`;
    return `${(total / (1024 * 1024)).toFixed(2)} MB`;
  };

  useEffect(() => {
    if (isOpen) setStorageUsage(calcStorageUsage());
  }, [isOpen, settingsTab]);

  const handleFontSizeChange = (delta) => {
    setFontSize((prev) => Math.min(24, Math.max(12, prev + delta)));
  };

  const handleCookieToggle = (key) => {
    if (key === "essential") return;
    setCookiePrefs((prev) => {
      const updated = { ...prev, [key]: !prev[key] };
      localStorage.setItem("noema-cookie-prefs", JSON.stringify(updated));
      return updated;
    });
  };

  const handleClearStorage = () => {
    const preserveKeys = [
      "theme",
      "noema-font-size",
      "noema-high-contrast",
      "noema-cookie-prefs",
      "noema-font-family",
      "noema-spellcheck",
      "noema-chat-model",
      "noema-chat-thinking",
      "noema-chat-startup-mode",
      "noema-last-route",
      "noema-sidebar-width",
    ];
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!preserveKeys.includes(key)) keysToRemove.push(key);
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
    setStorageUsage(calcStorageUsage());
    setShowClearDataModal(false);
  };

  const showSettingsCard = isOpen;
  const setShowSettingsCard = (val) => {
    if (!val) onClose();
  };

  const renderSettingsCard = () => {
    if (!showSettingsCard) return null;

    const joinedDate = user?.createdAt
      ? new Date(user.createdAt).toLocaleDateString("en-US", {
          month: "long",
          year: "numeric",
        })
      : "Unknown";
    const avatar = user?.avatar || user?.profilePicture || null;
    const displayName = user?.username || user?.name || "User";

    const query = settingsSearchQuery.toLowerCase().trim();
    const queryTerms = query ? query.split(/\s+/).filter(Boolean) : [];
    const matchesQuery = (text, desc = "") => {
      if (queryTerms.length === 0) return true;
      const haystack = `${text} ${desc}`.toLowerCase();
      return queryTerms.every((term) => haystack.includes(term));
    };

    const hasAnySearchMatch =
      queryTerms.length > 0 &&
      (matchesQuery("Theme", "appearance dark light system color mode") ||
        matchesQuery(
          "High contrast",
          "contrast accessibility visibility borders",
        ) ||
        matchesQuery(
          "On startup & reload",
          "startup resume last chat fresh new reload",
        ) ||
        matchesQuery(
          "Font family",
          "typography typeface kagz inter serif system font",
        ) ||
        matchesQuery("Font size", "typography text size interface zoom px") ||
        matchesQuery(
          "Spell check",
          "writing assistance spellcheck browser notes",
        ) ||
        matchesQuery(
          "Cookie preferences",
          "privacy cookies analytics tracking",
        ) ||
        matchesQuery("Local storage", "privacy data cache clear quota") ||
        matchesQuery(
          "KagZ AI",
          "ai personality tone persona custom instructions prompt memory",
        ) ||
        matchesQuery("Account", "profile email sign in member log out logout"));

    const closeAllSettingsDropdowns = () => {
      setShowThemeDropdown(false);
      setShowStartupDropdown(false);
      setShowFontDropdown(false);
      setShowPersonaDropdown(false);
    };

    const renderSettingsDropdownMenu = ({
      isOpen,
      options,
      selectedValue,
      onSelect,
      widthClass = "w-48",
      renderOption,
    }) => (
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="hidden max-md:block fixed inset-0 bg-black/55 z-[100000]"
              onClick={(e) => {
                e.stopPropagation();
                closeAllSettingsDropdowns();
              }}
            />
            <motion.div
              initial={
                isSettingsMobile
                  ? { y: "100%" }
                  : { opacity: 0, y: -4, scale: 0.97 }
              }
              animate={
                isSettingsMobile ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }
              }
              exit={
                isSettingsMobile
                  ? { y: "100%" }
                  : { opacity: 0, y: -4, scale: 0.97 }
              }
              transition={
                isSettingsMobile
                  ? { type: "spring", stiffness: 380, damping: 34, mass: 0.8 }
                  : { duration: 0.16, ease: [0.22, 1, 0.36, 1] }
              }
              className={`absolute right-0 top-full mt-1 ${widthClass} py-1 bg-[var(--c-surface-elevated)] border border-[var(--c-border)] rounded-[6px] shadow-[0_4px_16px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)] z-50 text-[12.5px] max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:top-auto max-md:mt-0 max-md:w-full max-md:rounded-t-[18px] max-md:rounded-b-none max-md:border-x-0 max-md:border-b-0 max-md:border-[var(--c-border-hairline)] max-md:pt-2 max-md:pb-[calc(18px+env(safe-area-inset-bottom,0px))] max-md:px-2 max-md:max-h-[75dvh] max-md:overflow-y-auto max-md:z-[100001] max-md:text-[15px] max-md:shadow-[0_-12px_36px_rgba(0,0,0,0.35)]`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="hidden max-md:block w-9 h-1 rounded-full bg-black/15 dark:bg-white/25 mx-auto mb-2.5 shrink-0" />
              {options.map((opt) => {
                const isSelected =
                  typeof opt.isSelected === "boolean"
                    ? opt.isSelected
                    : selectedValue === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSelect(opt.id);
                      closeAllSettingsDropdowns();
                    }}
                    className="w-full flex items-center justify-between px-3 py-1.5 text-[var(--c-text-secondary)] hover:bg-[var(--ca-hover)] hover:text-[var(--c-text-primary)] active:scale-[0.99] transition-all duration-150 cursor-pointer text-left max-md:min-h-[44px] max-md:rounded-[10px] max-md:px-3.5 max-md:py-2.5 max-md:text-[var(--c-text-primary)]"
                  >
                    {renderOption ? (
                      renderOption(opt)
                    ) : (
                      <span>{opt.label}</span>
                    )}
                    {isSelected && (
                      <span className="material-symbols-outlined text-[15px] max-md:text-[18px] text-[var(--c-brand)] select-none shrink-0 ml-2">
                        check
                      </span>
                    )}
                  </button>
                );
              })}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    );

    return createPortal(
      <div
        className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 backdrop-blur-[4px]"
        onClick={(e) => {
          if (e.target === e.currentTarget) setShowSettingsCard(false);
        }}
      >
        <div
          className="bg-[var(--c-surface)] text-[var(--c-text-primary)] shadow-[0_14px_28px_-6px_rgba(0,0,0,0.1),0_2px_4px_-1px_rgba(0,0,0,0.06)] dark:shadow-[0_20px_40px_rgba(0,0,0,0.5)] flex w-full h-[100dvh] max-w-none max-h-none rounded-none border-0 md:w-[92vw] md:max-w-[1040px] md:h-[86vh] md:max-h-[760px] md:rounded-[16px] md:border md:border-[var(--c-border)] overflow-hidden text-sm relative"
          style={{
            fontFamily:
              "var(--ui-font, ui-sans-serif, -apple-system, system-ui, sans-serif)",
          }}
          onClick={(e) => {
            e.stopPropagation();
            setShowThemeDropdown(false);
            setShowStartupDropdown(false);
            setShowFontDropdown(false);
            setShowPersonaDropdown(false);
          }}
        >
          {/* Close button */}
          <button
            type="button"
            onClick={() => setShowSettingsCard(false)}
            className="hidden md:flex absolute top-3.5 right-3.5 w-7 h-7 items-center justify-center hover:bg-[var(--ca-hover)] rounded-[6px] transition-colors duration-100 text-[var(--c-icon-secondary)] hover:text-[var(--c-text-primary)] z-20 cursor-pointer"
            aria-label="Close settings"
          >
            <span className="material-symbols-outlined text-[18px] leading-none select-none">
              close
            </span>
          </button>

          {/* Left Sidebar Nav (Desktop) */}
          <div className="hidden md:flex w-[240px] bg-[var(--c-surface-elevated)] border-r border-[var(--c-border-hairline)] flex-col py-3.5 px-2.5 shrink-0 select-none">
            {/* Search settings */}
            <div className="mb-2 px-0.5">
              <div className="flex items-center gap-2 h-8 px-2.5 bg-[var(--c-surface)] border border-[var(--c-border)] rounded-[8px] text-[var(--c-icon-secondary)] focus-within:border-[var(--c-border-strong)] transition-colors duration-100">
                <span className="material-symbols-outlined text-[16px] select-none text-[var(--c-icon-secondary)] shrink-0">
                  search
                </span>
                <input
                  type="text"
                  value={settingsSearchQuery}
                  onChange={(e) => setSettingsSearchQuery(e.target.value)}
                  placeholder="Search settings"
                  className="bg-transparent text-[13px] text-[var(--c-text-primary)] placeholder:text-[var(--c-text-tertiary)] outline-none w-full"
                />
              </div>
            </div>

            {/* Categories */}
            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-3 pr-0.5">
              {/* Account & Preferences Group */}
              <div className="flex flex-col gap-0.5">
                <div className="px-2 pt-1.5 pb-0.5">
                  <span className="text-[11.5px] font-medium leading-none text-[var(--c-text-tertiary)]">
                    General
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsTab("preferences")}
                  aria-current={
                    settingsTab === "preferences" ? "page" : undefined
                  }
                  className={`flex items-center gap-2.5 w-full px-2 h-8 rounded-[6px] text-[13.5px] transition-colors duration-100 text-left cursor-pointer ${
                    settingsTab === "preferences"
                      ? "bg-[var(--ca-selected)] text-[var(--c-text-primary)] font-medium"
                      : "text-[var(--c-text-secondary)] hover:text-[var(--c-text-primary)] hover:bg-[var(--ca-hover)]"
                  }`}
                >
                  <AccountIcon
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0 select-none"
                  />
                  <span className="truncate">Account & Preferences</span>
                </button>
              </div>

              {/* Workspace Group */}
              <div className="flex flex-col gap-0.5">
                <div className="px-2 pt-1.5 pb-0.5">
                  <span className="text-[11.5px] font-medium leading-none text-[var(--c-text-tertiary)]">
                    Workspace
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsTab("typography")}
                  aria-current={
                    settingsTab === "typography" ? "page" : undefined
                  }
                  className={`flex items-center gap-2.5 w-full px-2 h-8 rounded-[6px] text-[13.5px] transition-colors duration-100 text-left cursor-pointer ${
                    settingsTab === "typography"
                      ? "bg-[var(--ca-selected)] text-[var(--c-text-primary)] font-medium"
                      : "text-[var(--c-text-secondary)] hover:text-[var(--c-text-primary)] hover:bg-[var(--ca-hover)]"
                  }`}
                >
                  <HugeiconsIcon
                    icon={TextIcon}
                    size={15}
                    className="shrink-0"
                  />
                  <span className="truncate">Typography & Editor</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab("privacy")}
                  aria-current={settingsTab === "privacy" ? "page" : undefined}
                  className={`flex items-center gap-2.5 w-full px-2 h-8 rounded-[6px] text-[13.5px] transition-colors duration-100 text-left cursor-pointer ${
                    settingsTab === "privacy"
                      ? "bg-[var(--ca-selected)] text-[var(--c-text-primary)] font-medium"
                      : "text-[var(--c-text-secondary)] hover:text-[var(--c-text-primary)] hover:bg-[var(--ca-hover)]"
                  }`}
                >
                  <SecurityPrivacyIcon
                    size={16}
                    strokeWidth={1.5}
                    className="shrink-0 select-none"
                  />
                  <span className="truncate">Privacy & Data</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsTab("ai")}
                  aria-current={settingsTab === "ai" ? "page" : undefined}
                  className={`flex items-center gap-2.5 w-full px-2 h-8 rounded-[6px] text-[13.5px] transition-colors duration-100 text-left cursor-pointer ${
                    settingsTab === "ai"
                      ? "bg-[var(--ca-selected)] text-[var(--c-text-primary)] font-medium"
                      : "text-[var(--c-text-secondary)] hover:text-[var(--c-text-primary)] hover:bg-[var(--ca-hover)]"
                  }`}
                >
                  <img
                    src="/kagz.svg"
                    alt="KagZ AI"
                    className="w-5 h-5 object-contain shrink-0 rounded-[4px] select-none"
                  />
                  <span className="truncate">KagZ AI</span>
                </button>
              </div>
            </div>

            {/* Bottom Logout */}
            <div className="mt-auto pt-2 border-t border-[var(--c-border-hairline)] px-0.5">
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                className="w-full flex items-center gap-2 px-2 h-8 text-[13px] font-medium rounded-[6px] transition-colors duration-100 text-[var(--c-text-secondary)] hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px] leading-none select-none">
                  logout
                </span>{" "}
                Log out
              </button>
            </div>
          </div>

          {/* Right Content */}
          <div className="flex flex-1 min-h-0 flex-col overflow-y-auto custom-scrollbar px-0 py-0 md:px-12 md:py-8 relative bg-[var(--c-surface)]">
            {/* Unified Mobile Settings Header (Title + Search + Horizontal Tabs) */}
            <div className="md:hidden sticky top-0 z-30 bg-[var(--c-surface)] px-5 pt-[calc(18px+env(safe-area-inset-top,0px))] pb-3 shrink-0">
              <div className="flex items-center justify-between h-9">
                <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[var(--c-text-primary)]">
                  Settings
                </h1>
                <div className="flex items-center gap-2">
                  {settingsTab === "ai" && !settingsSearchQuery && (
                    <button
                      type="button"
                      onClick={handleSaveAiPrefs}
                      disabled={
                        isSavingAiPrefs ||
                        !hasAiPrefsChanged ||
                        countWords(aiCustomInstructions) > 100
                      }
                      className="h-8 px-2.5 rounded-[7px] text-[13.5px] font-semibold text-[var(--c-brand)] disabled:opacity-40 disabled:cursor-not-allowed transition-opacity cursor-pointer"
                    >
                      {isSavingAiPrefs ? "Saving..." : "Save"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSettingsCard(false)}
                    aria-label="Close settings"
                    className="w-8 h-8 -mr-1 flex items-center justify-center rounded-full text-[var(--c-text-secondary)] hover:bg-[var(--ca-hover)] active:scale-95 transition-all cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[21px] leading-none select-none">
                      close
                    </span>
                  </button>
                </div>
              </div>

              {/* Horizontal Tab Pills + Expandable Search Pill */}
              {(() => {
                const isSearchActive =
                  isMobileSearchOpen || Boolean(settingsSearchQuery);
                const tabs = [
                  { id: "preferences", label: "Account", isAccount: true },
                  { id: "typography", label: "Typography", icon: TextIcon },
                  { id: "privacy", label: "Privacy", isPrivacy: true },
                  { id: "ai", label: "KagZ AI", isKagz: true },
                ];

                return (
                  <div
                    role="tablist"
                    aria-label="Settings sections"
                    style={{ contain: "layout style" }}
                    className="mt-3 flex items-center overflow-x-auto no-scrollbar"
                  >
                    <div
                      aria-hidden="true"
                      className={`shrink-0 transition-[flex-grow] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                        isSearchActive ? "flex-1" : "flex-grow-0"
                      }`}
                    />
                    {/* Back Arrow Pill (Left, when search is active) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setSettingsSearchQuery("");
                        setIsMobileSearchOpen(false);
                      }}
                      aria-label="Back from search"
                      inert={!isSearchActive ? true : undefined}
                      tabIndex={isSearchActive ? 0 : -1}
                      title="Back"
                      style={{
                        width: isSearchActive ? 44 : 0,
                        marginRight: isSearchActive ? 6 : 0,
                      }}
                      className={`h-[36px] shrink-0 rounded-full flex items-center justify-center overflow-hidden bg-black/[0.035] dark:bg-white/[0.05] text-[#605d57] hover:text-[#181817] dark:text-[#a09d96] dark:hover:text-[#f7f6f4] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] transition-[width,margin,opacity] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] cursor-pointer ${
                        isSearchActive
                          ? "opacity-100"
                          : "opacity-0 pointer-events-none"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[17px] leading-none select-none">
                        arrow_back
                      </span>
                    </button>

                    {tabs.map((tab) => {
                      const isActive =
                        !isSearchActive && settingsTab === tab.id;
                      const isHiddenInSearch = isSearchActive;

                      if (tab.id === "ai") {
                        const isAiGeneralActive =
                          isActive && aiSubTab === "general";
                        const isConnectorsActive =
                          isActive && aiSubTab === "connectors";
                        const kagzWidth = isHiddenInSearch
                          ? 0
                          : isAiGeneralActive
                            ? 98
                            : 38;
                        const connectorsWidth = isHiddenInSearch
                          ? 0
                          : isConnectorsActive
                            ? 116
                            : 38;

                        return (
                          <div
                            key={tab.id}
                            style={{
                              marginRight: isHiddenInSearch ? 0 : 5,
                            }}
                            className={`flex items-center shrink-0 transition-[margin,opacity] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                              isHiddenInSearch
                                ? "opacity-0 pointer-events-none"
                                : "opacity-100"
                            }`}
                          >
                            <button
                              type="button"
                              role="tab"
                              aria-selected={isAiGeneralActive}
                              aria-hidden={isHiddenInSearch}
                              tabIndex={isHiddenInSearch ? -1 : 0}
                              aria-label={tab.label}
                              title={tab.label}
                              onClick={() => {
                                startTransition(() => {
                                  setSettingsTab("ai");
                                  setAiSubTab("general");
                                  setSettingsSearchQuery("");
                                  setIsMobileSearchOpen(false);
                                });
                              }}
                              style={{
                                width: kagzWidth,
                                marginRight: isHiddenInSearch ? 0 : 3,
                                borderRadius: "18px 8px 8px 18px",
                              }}
                              className="block shrink-0 cursor-pointer outline-none overflow-hidden transition-[width,margin] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)]"
                            >
                              <div
                                style={{
                                  borderRadius: "18px 8px 8px 18px",
                                }}
                                className={`flex items-center w-full h-[36px] overflow-hidden transition-[background-color,color] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                                  isAiGeneralActive
                                    ? "bg-[rgb(53,132,224)] text-white font-medium"
                                    : "bg-black/[0.035] dark:bg-white/[0.05] text-[#605d57] hover:text-[#181817] dark:text-[#a09d96] dark:hover:text-[#f7f6f4] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                                }`}
                              >
                                <div className="w-[38px] h-[36px] shrink-0 flex items-center justify-center">
                                  <img
                                    src="/kagz.svg"
                                    alt=""
                                    className="w-4 h-4 object-contain shrink-0 rounded-[3px] select-none"
                                  />
                                </div>
                                <span
                                  className={`text-[13px] font-medium whitespace-nowrap leading-none select-none pr-2.5 -ml-1 transition-opacity duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                                    isAiGeneralActive
                                      ? "opacity-100 pointer-events-auto"
                                      : "opacity-0 pointer-events-none"
                                  }`}
                                >
                                  {tab.label}
                                </span>
                              </div>
                            </button>

                            <button
                              type="button"
                              role="tab"
                              aria-selected={isConnectorsActive}
                              aria-hidden={isHiddenInSearch}
                              tabIndex={isHiddenInSearch ? -1 : 0}
                              aria-label="Connectors"
                              title="Connectors"
                              onClick={() => {
                                startTransition(() => {
                                  setSettingsTab("ai");
                                  setAiSubTab("connectors");
                                  setSettingsSearchQuery("");
                                  setIsMobileSearchOpen(false);
                                });
                              }}
                              style={{
                                width: connectorsWidth,
                                borderRadius: "8px 18px 18px 8px",
                              }}
                              className={`block shrink-0 cursor-pointer outline-none overflow-hidden transition-[width,opacity] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                                isHiddenInSearch
                                  ? "opacity-0 pointer-events-none"
                                  : "opacity-100"
                              }`}
                            >
                              <div
                                style={{ borderRadius: "8px 18px 18px 8px" }}
                                className={`flex items-center w-full h-[36px] overflow-hidden transition-[background-color,color] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                                  isConnectorsActive
                                    ? "bg-[rgb(53,132,224)] text-white font-medium"
                                    : "bg-black/[0.035] dark:bg-white/[0.05] text-[#605d57] hover:text-[#181817] dark:text-[#a09d96] dark:hover:text-[#f7f6f4] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                                }`}
                              >
                                <div className="w-[38px] h-[36px] shrink-0 flex items-center justify-center">
                                  <ConnectorsIcon
                                    size={16}
                                    className="shrink-0 select-none"
                                  />
                                </div>
                                <span
                                  className={`text-[13px] font-medium whitespace-nowrap leading-none select-none pr-2.5 -ml-1 transition-opacity duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                                    isConnectorsActive
                                      ? "opacity-100 pointer-events-auto"
                                      : "opacity-0 pointer-events-none"
                                  }`}
                                >
                                  Connectors
                                </span>
                              </div>
                            </button>
                          </div>
                        );
                      }

                      const pillWidth = isHiddenInSearch
                        ? 0
                        : isActive
                          ? 118
                          : 38;

                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          aria-hidden={isHiddenInSearch}
                          tabIndex={isHiddenInSearch ? -1 : 0}
                          aria-label={tab.label}
                          title={tab.label}
                          onClick={() => {
                            startTransition(() => {
                              setSettingsTab(tab.id);
                              setSettingsSearchQuery("");
                              setIsMobileSearchOpen(false);
                            });
                          }}
                          style={{
                            width: pillWidth,
                            marginRight: isHiddenInSearch ? 0 : 5,
                          }}
                          className={`block shrink-0 cursor-pointer outline-none overflow-hidden rounded-full transition-[width,margin,opacity] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                            isHiddenInSearch
                              ? "opacity-0 pointer-events-none"
                              : "opacity-100"
                          }`}
                        >
                          <div
                            className={`flex items-center w-full h-[36px] rounded-full overflow-hidden transition-[background-color,color] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                              isActive
                                ? "bg-[rgb(53,132,224)] text-white font-medium"
                                : "bg-black/[0.035] dark:bg-white/[0.05] text-[#605d57] hover:text-[#181817] dark:text-[#a09d96] dark:hover:text-[#f7f6f4] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                            }`}
                          >
                            <div className="w-[38px] h-[36px] shrink-0 flex items-center justify-center">
                              {tab.isKagz ? (
                                <img
                                  src="/kagz.svg"
                                  alt=""
                                  className="w-4 h-4 object-contain shrink-0 rounded-[3px] select-none"
                                />
                              ) : tab.isAccount ? (
                                <AccountIcon
                                  size={16}
                                  strokeWidth={1.5}
                                  className="shrink-0 select-none"
                                />
                              ) : tab.isPrivacy ? (
                                <SecurityPrivacyIcon
                                  size={16}
                                  strokeWidth={1.5}
                                  className="shrink-0 select-none"
                                />
                              ) : (
                                <HugeiconsIcon
                                  icon={tab.icon}
                                  size={15}
                                  strokeWidth={1.8}
                                  className="shrink-0 select-none"
                                />
                              )}
                            </div>
                            <span
                              className={`text-[13.5px] font-medium whitespace-nowrap leading-none select-none pr-3 -ml-1 transition-opacity duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                                isActive
                                  ? "opacity-100 pointer-events-auto"
                                  : "opacity-0 pointer-events-none"
                              }`}
                            >
                              {tab.label}
                            </span>
                          </div>
                        </button>
                      );
                    })}

                    {/* Expandable Search Pill */}
                    <div
                      onClick={() => {
                        if (!isSearchActive) {
                          setIsMobileSearchOpen(true);
                          setTimeout(
                            () => mobileSearchInputRef.current?.focus(),
                            60,
                          );
                        }
                      }}
                      style={{
                        width: isSearchActive ? 256 : 38,
                        maxWidth: isSearchActive ? "calc(100vw - 96px)" : 38,
                      }}
                      className={`flex items-center h-[36px] shrink-0 rounded-full overflow-hidden transition-[width,max-width,background-color] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                        isSearchActive
                          ? "bg-black/[0.06] dark:bg-white/[0.1] text-[var(--c-text-primary)]"
                          : "bg-black/[0.035] dark:bg-white/[0.05] text-[#605d57] hover:text-[#181817] dark:text-[#a09d96] dark:hover:text-[#f7f6f4] hover:bg-black/[0.06] dark:hover:bg-white/[0.08] cursor-pointer"
                      }`}
                    >
                      <button
                        type="button"
                        aria-label="Search settings"
                        title="Search"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isSearchActive) {
                            setIsMobileSearchOpen(true);
                            setTimeout(
                              () => mobileSearchInputRef.current?.focus(),
                              60,
                            );
                          } else {
                            mobileSearchInputRef.current?.focus();
                          }
                        }}
                        style={{ width: isSearchActive ? 36 : 38 }}
                        className="h-[36px] shrink-0 flex items-center justify-center transition-[width] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] cursor-pointer outline-none"
                      >
                        <span className="material-symbols-outlined text-[16px] leading-none select-none">
                          search
                        </span>
                      </button>
                      <input
                        ref={mobileSearchInputRef}
                        type="text"
                        value={settingsSearchQuery}
                        onChange={(e) => setSettingsSearchQuery(e.target.value)}
                        placeholder="Search..."
                        tabIndex={isSearchActive ? 0 : -1}
                        className={`min-w-0 flex-1 bg-transparent pr-3 text-[13.5px] text-[var(--c-text-primary)] placeholder:text-[var(--c-text-tertiary)] outline-none transition-opacity duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                          isSearchActive
                            ? "opacity-100 pointer-events-auto"
                            : "opacity-0 pointer-events-none"
                        }`}
                      />
                    </div>
                    <div
                      aria-hidden="true"
                      className={`shrink-0 transition-[flex-grow] duration-[240ms] ease-[cubic-bezier(0.45,0,0.55,1)] ${
                        isSearchActive ? "flex-1" : "flex-grow-0"
                      }`}
                    />
                  </div>
                );
              })()}
            </div>

            <div className="px-5 pb-12 pt-3 md:px-0 md:pb-0 md:pt-0 md:flex md:flex-col md:flex-1">
              {/* Account & Preferences Tab */}
              {settingsTab === "preferences" && !settingsSearchQuery && (
                <div className="flex flex-col max-w-[680px] w-full mx-auto">
                  <h2 className="hidden md:block text-[19px] font-semibold text-[var(--c-text-primary)] tracking-tight">
                    Account & Preferences
                  </h2>
                  <p className="hidden md:block text-[13px] text-[var(--c-text-secondary)] mt-0.5 mb-7">
                    Manage your personal profile, credentials, and app
                    preferences
                  </p>

                  <div className="flex flex-col gap-7">
                    {/* Account Section */}
                    <div>
                      <h3 className="text-[12px] font-medium text-[var(--c-text-tertiary)] uppercase tracking-[0.04em] mb-2.5 max-md:normal-case max-md:tracking-normal max-md:text-[15px] max-md:font-semibold max-md:text-[var(--c-text-primary)] max-md:mb-1">
                        Account
                      </h3>

                      <div className="rounded-[10px] max-md:rounded-none bg-[var(--c-surface-elevated)] max-md:bg-transparent border border-[var(--c-border-hairline)] max-md:border-0 max-md:border-b max-md:border-[var(--c-border-hairline)] divide-y divide-[var(--c-border-hairline)] overflow-hidden">
                        {/* Identity Row */}
                        <div className="relative flex items-center gap-3.5 p-3.5 max-md:px-0 max-md:py-3.5 overflow-hidden">
                          {avatar ? (
                            <img
                              src={avatar}
                              alt="Avatar"
                              className="relative w-11 h-11 rounded-full object-cover shrink-0 border border-[var(--c-border-hairline)] max-md:w-10 max-md:h-10"
                            />
                          ) : (
                            <div className="relative w-11 h-11 rounded-full bg-[var(--c-brand-subtle)] text-[var(--c-brand)] border border-[var(--c-brand)]/20 flex items-center justify-center font-medium text-base shrink-0 select-none max-md:w-10 max-md:h-10 max-md:text-[15px]">
                              {displayName.charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div className="relative flex flex-col min-w-0">
                            <span className="font-medium text-[var(--c-text-primary)] text-[14px] leading-tight truncate max-md:font-semibold max-md:text-[15px]">
                              {displayName}
                            </span>
                            <span className="text-[12.5px] text-[var(--c-text-secondary)] mt-0.5 truncate max-md:text-[13px]">
                              {user?.email || "No email"}
                            </span>
                          </div>
                        </div>

                        {/* Metadata Rows */}
                        <div className="px-3.5 py-2.5 max-md:px-0 max-md:py-3 flex items-center justify-between text-[12.5px] max-md:text-[13.5px]">
                          <span className="text-[var(--c-text-secondary)]">
                            Sign-in method
                          </span>
                          <span className="text-[var(--c-text-primary)] font-medium capitalize">
                            {user?.authProvider === "google" ? (
                              <div className="flex items-center gap-1.5">
                                <svg
                                  className="w-3.5 h-3.5"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                    fill="#4285F4"
                                  />
                                  <path
                                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                    fill="#34A853"
                                  />
                                  <path
                                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                    fill="#FBBC05"
                                  />
                                  <path
                                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                    fill="#EA4335"
                                  />
                                </svg>
                                Google
                              </div>
                            ) : (
                              user?.authProvider || "Local"
                            )}
                          </span>
                        </div>
                        <div className="px-3.5 py-2.5 max-md:px-0 max-md:py-3 flex items-center justify-between text-[12.5px] max-md:text-[13.5px]">
                          <span className="text-[var(--c-text-secondary)]">
                            Member since
                          </span>
                          <span className="text-[var(--c-text-primary)] font-medium">
                            {joinedDate}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Appearance Section */}
                    <div>
                      <h3 className="text-[12px] font-medium text-[var(--c-text-tertiary)] uppercase tracking-[0.04em] mb-2.5 max-md:normal-case max-md:tracking-normal max-md:text-[15px] max-md:font-semibold max-md:text-[var(--c-text-primary)] max-md:mb-1">
                        Appearance
                      </h3>

                      <div className="flex flex-col divide-y divide-[var(--c-border-hairline)] md:border-y md:border-[var(--c-border-hairline)] max-md:border-b max-md:border-[var(--c-border-hairline)]">
                        {/* Theme */}
                        <div className="flex items-center justify-between gap-3 py-3 max-md:flex-col max-md:items-start max-md:gap-2.5">
                          <div className="flex flex-col pr-4 max-md:pr-0">
                            <span className="text-[13px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)] leading-snug">
                              Theme
                            </span>
                            <span className="text-[12px] text-[var(--c-text-secondary)] mt-0.5 max-md:hidden">
                              Choose your interface theme for this device
                            </span>
                          </div>

                          {/* Mobile 3-icon Segmented Theme Switcher */}
                          <div className="flex md:hidden items-center gap-0.5 p-0.5 rounded-[8px] bg-[var(--c-surface-well)] dark:bg-white/[0.06] border border-[var(--c-border-hairline)]">
                            {[
                              {
                                id: "system",
                                icon: "desktop_windows",
                                label: "System",
                              },
                              {
                                id: "light",
                                icon: "light_mode",
                                label: "Light",
                              },
                              { id: "dark", icon: "dark_mode", label: "Dark" },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleThemeChange(opt.id)}
                                aria-label={opt.label}
                                className={`relative w-9 h-7 flex items-center justify-center rounded-[6px] transition-colors duration-150 cursor-pointer ${
                                  theme === opt.id
                                    ? "text-[var(--c-text-primary)]"
                                    : "text-[var(--c-text-tertiary)] hover:text-[var(--c-text-primary)]"
                                }`}
                              >
                                {theme === opt.id && (
                                  <motion.span
                                    layoutId="mobile-theme-pill"
                                    transition={{
                                      type: "spring",
                                      stiffness: 440,
                                      damping: 32,
                                    }}
                                    className="absolute inset-0 rounded-[6px] bg-[var(--c-surface-elevated)] shadow-xs"
                                  />
                                )}
                                <span className="relative z-10 material-symbols-outlined text-[17px] leading-none select-none">
                                  {opt.icon}
                                </span>
                              </button>
                            ))}
                          </div>

                          {/* Desktop 3-icon Segmented Theme Switcher */}
                          <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[var(--c-surface-well)] dark:bg-white/[0.06] border border-[var(--c-border-hairline)]">
                            {[
                              {
                                id: "system",
                                icon: "desktop_windows",
                                label: "System",
                              },
                              {
                                id: "light",
                                icon: "light_mode",
                                label: "Light",
                              },
                              { id: "dark", icon: "dark_mode", label: "Dark" },
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => handleThemeChange(opt.id)}
                                aria-label={opt.label}
                                className={`relative w-9 h-7 flex items-center justify-center rounded-[6px] transition-colors duration-150 cursor-pointer ${
                                  theme === opt.id
                                    ? "text-[var(--c-text-primary)]"
                                    : "text-[var(--c-text-tertiary)] hover:text-[var(--c-text-primary)]"
                                }`}
                              >
                                {theme === opt.id && (
                                  <motion.span
                                    layoutId="desktop-theme-pill"
                                    transition={{
                                      type: "spring",
                                      stiffness: 440,
                                      damping: 32,
                                    }}
                                    className="absolute inset-0 rounded-[6px] bg-[var(--c-surface-elevated)] shadow-xs"
                                  />
                                )}
                                <span className="relative z-10 material-symbols-outlined text-[17px] leading-none select-none">
                                  {opt.icon}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* High Contrast */}
                        <div className="flex items-center justify-between gap-3 py-3">
                          <div className="flex flex-1 flex-col pr-4 max-md:pr-2">
                            <span className="text-[13px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)] leading-snug">
                              High contrast
                            </span>
                            <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                              Increase interface contrast and borders for
                              improved visibility
                            </span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={extraContrast}
                            onClick={() => setExtraContrast(!extraContrast)}
                            className={`w-9 h-5 max-md:w-10 max-md:h-[22px] rounded-full p-0.5 relative transition-colors duration-200 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-brand)] ${
                              extraContrast
                                ? "bg-[var(--c-brand)]"
                                : "bg-black/15 dark:bg-white/15"
                            }`}
                          >
                            <div
                              className={`w-4 h-4 max-md:w-[18px] max-md:h-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ${extraContrast ? "translate-x-4 max-md:translate-x-[18px]" : "translate-x-0"}`}
                            />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Input options Section */}
                    <div>
                      <h3 className="text-[12px] font-medium text-[var(--c-text-tertiary)] uppercase tracking-[0.04em] mb-2.5 max-md:normal-case max-md:tracking-normal max-md:text-[15px] max-md:font-semibold max-md:text-[var(--c-text-primary)] max-md:mb-1">
                        Input & Interaction
                      </h3>

                      <div className="flex flex-col divide-y divide-[var(--c-border-hairline)] md:border-y md:border-[var(--c-border-hairline)] max-md:border-b max-md:border-[var(--c-border-hairline)]">
                        {/* On Startup & Reload Dropdown */}
                        <div className="flex items-center justify-between gap-3 py-3 max-md:flex-col max-md:items-start max-md:gap-1">
                          <div className="flex flex-1 flex-col pr-4 max-md:pr-0">
                            <span className="text-[13px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)] leading-snug">
                              On startup & reload
                            </span>
                            <span className="text-[12px] text-[var(--c-text-secondary)] mt-0.5 max-w-[420px] max-md:text-[12.5px]">
                              {chatStartupMode === "resume"
                                ? "Resumes previous chat session on reload"
                                : "Opens fresh on a clean new chat"}
                            </span>
                          </div>
                          <div className="relative shrink-0 max-md:mt-0.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setShowStartupDropdown(!showStartupDropdown);
                                setShowThemeDropdown(false);
                                setShowFontDropdown(false);
                                setShowPersonaDropdown(false);
                              }}
                              className="flex items-center justify-between gap-2 min-w-[150px] h-8 px-2.5 text-[12.5px] font-medium rounded-[6px] border border-[var(--c-border)] bg-[var(--c-surface)] hover:bg-[var(--ca-hover)] text-[var(--c-text-primary)] transition-colors duration-100 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-brand)] max-md:min-w-0 max-md:h-8 max-md:px-0 max-md:border-0 max-md:bg-transparent max-md:hover:bg-transparent max-md:text-[14px] max-md:text-[var(--c-text-secondary)] max-md:font-normal max-md:gap-1.5"
                            >
                              <span>
                                {chatStartupMode === "resume"
                                  ? "Resume last chat"
                                  : "Fresh new chat"}
                              </span>
                              <span
                                className={`material-symbols-outlined text-[15px] max-md:text-[17px] text-[var(--c-icon-secondary)] select-none transition-transform duration-100 ${showStartupDropdown ? "rotate-180" : ""}`}
                              >
                                expand_more
                              </span>
                            </button>
                            {renderSettingsDropdownMenu({
                              isOpen: showStartupDropdown,
                              options: [
                                { id: "resume", label: "Resume last chat" },
                                { id: "fresh", label: "Fresh new chat" },
                              ],
                              selectedValue: chatStartupMode,
                              onSelect: setChatStartupMode,
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Mobile Log out */}
                  <div className="md:hidden mt-6 pt-5 border-t border-[var(--c-border-hairline)]">
                    <button
                      type="button"
                      onClick={() => setShowLogoutConfirm(true)}
                      className="w-full flex items-center justify-center gap-2 px-4 h-10 rounded-[10px] bg-[var(--c-surface-elevated)] border border-[var(--c-border-hairline)] text-[#d93025] dark:text-[#ff6961] hover:bg-red-500/[0.06] active:bg-red-500/[0.1] transition-colors duration-100 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px] leading-none select-none">
                        logout
                      </span>
                      <span className="text-[14px] font-medium">Log out</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Dedicated Tab: Typography & Editor */}
              {settingsTab === "typography" && !settingsSearchQuery && (
                <div className="flex flex-col max-w-[680px] w-full mx-auto">
                  <h2 className="hidden md:block text-[24px] font-semibold text-[var(--c-text-primary)] tracking-tight leading-[1.3]">
                    Typography & Editor
                  </h2>
                  <p className="hidden md:block text-[13px] text-[var(--c-text-secondary)] mt-1 mb-6">
                    Customize your reading and writing experience across notes
                    and documents
                  </p>

                  <div className="flex flex-col gap-6">
                    {/* Editor typography */}
                    <div>
                      <h3 className="text-[14px] font-semibold text-[var(--c-text-primary)] mb-1 max-md:text-[15px]">
                        Editor typography
                      </h3>

                      {/* Font Family */}
                      <div className="flex items-center justify-between gap-3 py-2.5 max-md:py-3 max-md:flex-col max-md:items-start max-md:gap-1 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-1 flex-col pr-4 max-md:pr-0">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Font family
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Choose the default typeface
                          </span>
                        </div>
                        <div className="relative shrink-0 max-md:mt-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowFontDropdown(!showFontDropdown);
                              setShowThemeDropdown(false);
                              setShowStartupDropdown(false);
                              setShowPersonaDropdown(false);
                            }}
                            className="flex items-center justify-between gap-1.5 min-w-[150px] h-8 px-2.5 text-[13px] rounded-[6px] border border-[var(--c-border)] bg-transparent hover:bg-[var(--ca-hover)] text-[var(--c-text-primary)] transition-colors duration-100 cursor-pointer select-none font-normal max-md:min-w-0 max-md:h-8 max-md:px-0 max-md:border-0 max-md:bg-transparent max-md:hover:bg-transparent max-md:text-[14px] max-md:text-[var(--c-text-secondary)] max-md:gap-1.5"
                          >
                            <span className="capitalize">
                              {fontFamily === "inter"
                                ? "Inter"
                                : fontFamily === "source-serif"
                                  ? "Source Serif 4"
                                  : fontFamily === "system"
                                    ? "System Default"
                                    : "KagZ"}
                            </span>
                            <span
                              className={`material-symbols-outlined text-[15px] max-md:text-[19px] text-[var(--c-icon-secondary)] select-none transition-transform duration-100 ${showFontDropdown ? "rotate-180" : ""}`}
                            >
                              expand_more
                            </span>
                          </button>

                          {renderSettingsDropdownMenu({
                            isOpen: showFontDropdown,
                            options: [
                              {
                                id: "kagz",
                                label: "KagZ",
                                isSelected:
                                  fontFamily === "kagz" ||
                                  fontFamily === "sans" ||
                                  fontFamily === "serif" ||
                                  fontFamily === "mono",
                              },
                              { id: "inter", label: "Inter" },
                              { id: "source-serif", label: "Source Serif 4" },
                              { id: "system", label: "System Default" },
                            ],
                            selectedValue: fontFamily,
                            onSelect: setFontFamily,
                          })}
                        </div>
                      </div>

                      {/* Font Size */}
                      <div className="flex items-center justify-between gap-3 py-2.5 max-md:py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-1 flex-col pr-4 max-md:pr-2">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Font size
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Adjust interface and editor text size ({fontSize}px)
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[var(--c-text-secondary)] bg-transparent rounded-[6px] border border-[var(--c-border)] px-1 h-8 shrink-0 max-md:h-8 max-md:rounded-[8px]">
                          <button
                            type="button"
                            onClick={() => handleFontSizeChange(-1)}
                            disabled={fontSize <= 12}
                            className="w-6 h-6 flex items-center justify-center hover:bg-[var(--ca-hover)] rounded-[4px] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer text-sm transition-colors duration-100"
                          >
                            -
                          </button>
                          <span className="text-[12px] w-7 text-center font-mono font-medium text-[var(--c-text-primary)]">
                            {fontSize}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleFontSizeChange(1)}
                            disabled={fontSize >= 24}
                            className="w-6 h-6 flex items-center justify-center hover:bg-[var(--ca-hover)] rounded-[4px] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer text-sm transition-colors duration-100"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-[var(--c-border-hairline)] my-1 max-md:hidden" />

                    {/* Writing assistance */}
                    <div>
                      <h3 className="text-[14px] font-semibold text-[var(--c-text-primary)] mb-1 max-md:text-[15px]">
                        Writing assistance
                      </h3>
                      <div className="flex items-center justify-between gap-3 py-2.5 max-md:py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-1 flex-col pr-4 max-md:pr-2">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Spell check
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Enable browser spell checker in notes
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={spellCheck}
                          onClick={() => setSpellCheck(!spellCheck)}
                          className={`w-8 h-[18px] max-md:w-10 max-md:h-[22px] rounded-full relative transition-colors duration-200 shrink-0 cursor-pointer ${spellCheck ? "bg-[var(--c-brand)]" : "bg-black/15 dark:bg-white/15"}`}
                        >
                          <div
                            className={`absolute top-[2px] left-[2px] w-3.5 h-3.5 max-md:w-[18px] max-md:h-[18px] rounded-full bg-white transition-transform duration-200 ${spellCheck ? "translate-x-3.5 max-md:translate-x-[18px]" : ""}`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Dedicated Tab: Privacy & Data */}
              {settingsTab === "privacy" && !settingsSearchQuery && (
                <div className="flex flex-col max-w-[680px] w-full mx-auto">
                  <h2 className="hidden md:block text-[24px] font-semibold text-[var(--c-text-primary)] tracking-tight leading-[1.3]">
                    Privacy & Data
                  </h2>
                  <p className="hidden md:block text-[13px] text-[var(--c-text-secondary)] mt-1 mb-6">
                    Manage cookies, storage quotas, and local data persistence
                  </p>

                  <div className="flex flex-col gap-6">
                    <div>
                      <h3 className="text-[14px] font-semibold text-[var(--c-text-primary)] mb-1 max-md:text-[15px]">
                        Cookies & Storage
                      </h3>
                      <div>
                        <div className="py-2.5 max-md:py-3 border-b border-[var(--c-border-hairline)]">
                          <div
                            className="flex items-center justify-between cursor-pointer group"
                            onClick={() => setShowCookiePanel(!showCookiePanel)}
                          >
                            <div className="flex flex-1 flex-col pr-4 max-md:pr-2">
                              <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                                Cookie preferences
                              </span>
                              <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                                Manage optional analytics and tracking cookies
                              </span>
                            </div>
                            <ChevronRightIcon
                              size={15}
                              className={`select-none text-[var(--c-icon-secondary)] shrink-0 transition-transform duration-100 ${showCookiePanel ? "rotate-90" : ""}`}
                            />
                          </div>

                          {showCookiePanel && (
                            <div className="mt-3 flex flex-col gap-2.5 bg-[var(--c-surface-input)] p-3.5 rounded-[6px] border border-[var(--c-border-hairline)]">
                              {[
                                {
                                  key: "essential",
                                  label: "Essential Cookies",
                                  desc: "Required for the app to function. Cannot be disabled.",
                                  locked: true,
                                },
                                {
                                  key: "analytics",
                                  label: "Analytics Cookies",
                                  desc: "Help us understand how you use KagZ.",
                                  locked: false,
                                },
                                {
                                  key: "marketing",
                                  label: "Marketing Cookies",
                                  desc: "Used to personalize suggestions.",
                                  locked: false,
                                },
                              ].map((cookie) => (
                                <div
                                  key={cookie.key}
                                  className="flex items-center justify-between py-1"
                                >
                                  <div className="flex flex-col mr-4">
                                    <span className="text-[12.5px] font-medium text-[var(--c-text-primary)]">
                                      {cookie.label}
                                    </span>
                                    <span className="text-[11px] text-[var(--c-text-secondary)]">
                                      {cookie.desc}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCookieToggle(cookie.key)
                                    }
                                    disabled={cookie.locked}
                                    className={`w-8 h-[18px] max-md:w-11 max-md:h-[26px] rounded-full relative transition-colors duration-200 shrink-0 cursor-pointer ${cookie.locked ? "opacity-60 cursor-not-allowed" : ""} ${cookiePrefs[cookie.key] ? "bg-[var(--c-brand)]" : "bg-black/15 dark:bg-white/15"}`}
                                  >
                                    <div
                                      className={`absolute top-[2px] left-[2px] max-md:top-[3px] max-md:left-[3px] w-3.5 h-3.5 max-md:w-5 max-md:h-5 rounded-full bg-white transition-transform duration-200 ${cookiePrefs[cookie.key] ? "translate-x-3.5 max-md:translate-x-[18px]" : ""}`}
                                    />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-3 py-2.5 max-md:py-3 border-b border-[var(--c-border-hairline)]">
                          <div className="flex flex-1 flex-col pr-4 max-md:pr-2">
                            <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                              Local storage cache
                            </span>
                            <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                              {storageUsage} used of local device quota
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowClearDataModal(true)}
                            className="text-[12px] text-red-500 hover:text-red-600 font-medium px-3 py-1 rounded-[6px] border border-red-200 dark:border-red-900/40 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors duration-100 shrink-0 cursor-pointer"
                          >
                            Clear local data
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Dedicated Tab: KagZ AI */}
              {settingsTab === "ai" && !settingsSearchQuery && (
                <div className="flex flex-col max-w-[680px] w-full mx-auto select-none">
                  {/* 1. KagZ AI Brand Header */}
                  <div className="hidden md:flex items-center justify-between pb-5 border-b border-[var(--c-border-hairline)]">
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-20 rounded-[16px] bg-black/[0.03] dark:bg-white/[0.05] p-2 flex items-center justify-center shrink-0">
                        <img
                          src="/kagz.svg"
                          alt="KagZ AI"
                          className="w-full h-full object-contain select-none"
                        />
                      </div>
                      <div>
                        <h2 className="text-[20px] font-semibold text-[var(--c-text-primary)] tracking-tight">
                          KagZ AI
                        </h2>
                        <p className="text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                          Persona tuning, custom instructions, memory, and
                          connectors
                        </p>
                      </div>
                    </div>

                    {/* Top Right: Save Preferences Button */}
                    {aiSubTab === "general" && (
                      <button
                        type="button"
                        onClick={handleSaveAiPrefs}
                        disabled={
                          isSavingAiPrefs ||
                          !hasAiPrefsChanged ||
                          countWords(aiCustomInstructions) > 100
                        }
                        className="flex items-center justify-center gap-1.5 px-3.5 h-8 text-[12.5px] font-medium text-white bg-[var(--c-brand)] hover:bg-[var(--c-brand-hover)] disabled:opacity-35 disabled:cursor-not-allowed rounded-[6px] transition-colors duration-100 cursor-pointer shadow-sm shrink-0"
                      >
                        {isSavingAiPrefs ? (
                          <>
                            <span className="material-symbols-outlined text-[14px] animate-spin">
                              progress_activity
                            </span>
                            <span>Saving...</span>
                          </>
                        ) : (
                          <>
                            <span className="material-symbols-outlined text-[14px]">
                              check
                            </span>
                            <span>Save preferences</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Switchable Pills (matching Sidebar Home/Chat/Tasks pill behavior): KagZ AI | Connectors */}
                  <div
                    role="tablist"
                    aria-label="KagZ AI sections"
                    className="hidden md:flex pt-4 pb-2 items-center gap-1.5"
                  >
                    {[
                      { id: "general", label: "KagZ AI", type: "kagz" },
                      {
                        id: "connectors",
                        label: "Connectors",
                        type: "connectors",
                      },
                    ].map((seg) => {
                      const active = aiSubTab === seg.id;
                      return (
                        <button
                          key={seg.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          aria-label={seg.label}
                          title={seg.label}
                          onClick={() =>
                            startTransition(() => setAiSubTab(seg.id))
                          }
                          className="block cursor-pointer outline-none"
                        >
                          <div
                            style={{ width: active ? 128 : 46 }}
                            className={`flex items-center h-[30px] rounded-full overflow-hidden transition-[width,background-color,color] duration-200 ease-out will-change-[width] ${
                              active
                                ? "bg-[rgb(53,132,224)] text-white font-medium"
                                : "bg-black/[0.035] dark:bg-white/[0.05] text-[#605d57] hover:text-[#181817] dark:text-[#a09d96] dark:hover:text-[#f7f6f4] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                            }`}
                          >
                            <div className="w-[46px] h-[30px] shrink-0 flex items-center justify-center">
                              {seg.type === "kagz" ? (
                                <img
                                  src="/kagz.svg"
                                  alt=""
                                  className="w-4 h-4 object-contain shrink-0 rounded-[3px] select-none"
                                />
                              ) : (
                                <ConnectorsIcon
                                  size={16}
                                  className="shrink-0 text-current select-none"
                                />
                              )}
                            </div>
                            <span
                              className={`text-[13.5px] font-medium whitespace-nowrap leading-none select-none pr-3 -ml-1.5 transition-opacity duration-150 ease-out ${
                                active
                                  ? "opacity-100 pointer-events-auto"
                                  : "opacity-0 pointer-events-none"
                              }`}
                            >
                              {seg.label}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {aiSubTab === "connectors" ? (
                    <div className="pt-2">
                      <ConnectorsPanel />
                    </div>
                  ) : (
                    <>
                      {/* 1. KagZ Mascot (Top section with live V1/V2 preview) */}
                      <div className="py-4 max-md:pt-2 max-md:pb-3.5 border-b border-[var(--c-border-hairline)]">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex flex-col pr-3">
                            <h3 className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                              Mascot
                            </h3>
                            <p className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                              Animated KagZ companion that reacts in chat
                            </p>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={mascotEnabled}
                            onClick={handleToggleMascot}
                            className={`w-9 h-5 max-md:w-10 max-md:h-[22px] rounded-full p-0.5 relative transition-colors duration-200 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-brand)] ${
                              mascotEnabled
                                ? "bg-[var(--c-brand)]"
                                : "bg-black/15 dark:bg-white/15"
                            }`}
                          >
                            <div
                              className={`w-4 h-4 max-md:w-[18px] max-md:h-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ${mascotEnabled ? "translate-x-4 max-md:translate-x-[18px]" : "translate-x-0"}`}
                            />
                          </button>
                        </div>

                        {mascotEnabled && (
                          <div className="grid grid-cols-2 gap-2.5 mt-3">
                            {[
                              {
                                id: "v1",
                                label: "V1",
                                desc: "Classic",
                                src: "/mascot/kagz-idle.svg",
                              },
                              {
                                id: "v2",
                                label: "V2",
                                desc: "Happy & Hmm?",
                                src: "/mascot/v2/kagz-idle.svg",
                              },
                            ].map((opt) => {
                              const isSelected = mascotVariant === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    handleMascotVariantChange(opt.id)
                                  }
                                  className={`group flex flex-col items-center p-2.5 rounded-[14px] border transition-all duration-150 cursor-pointer active:scale-[0.98] ${
                                    isSelected
                                      ? "border-[var(--c-brand)] bg-[var(--c-brand)]/[0.06]"
                                      : "border-[var(--c-border-hairline)] bg-black/[0.02] dark:bg-white/[0.03] hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                                  }`}
                                >
                                  <div className="w-[72px] h-[72px] rounded-[12px] bg-[#181817] dark:bg-black/40 flex items-center justify-center overflow-hidden">
                                    <img
                                      src={opt.src}
                                      alt={`KagZ Mascot ${opt.label}`}
                                      draggable={false}
                                      className="w-[92%] h-[92%] object-contain pointer-events-none"
                                    />
                                  </div>
                                  <div className="mt-2 flex items-center gap-1.5">
                                    <span className="text-[13px] font-semibold text-[var(--c-text-primary)] leading-none">
                                      {opt.label}
                                    </span>
                                    <span className="text-[11.5px] text-[var(--c-text-secondary)] leading-none">
                                      {opt.desc}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* 2. Personality & Tone */}
                      <div className="flex items-center justify-between py-4 max-md:py-3 max-md:flex-col max-md:items-start max-md:gap-1 border-b border-[var(--c-border-hairline)]">
                        <div>
                          <h3 className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Personality & Tone
                          </h3>
                          <p className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            {AI_PERSONA_OPTIONS.find(
                              (opt) => opt.id === aiPersona,
                            )?.desc ||
                              "Set how conversational or direct the AI responds"}
                          </p>
                        </div>

                        <div className="relative shrink-0 max-md:mt-0.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowPersonaDropdown(!showPersonaDropdown);
                              setShowThemeDropdown(false);
                              setShowStartupDropdown(false);
                              setShowFontDropdown(false);
                            }}
                            className="flex items-center justify-between gap-2 min-w-[150px] h-8 px-2.5 text-[12.5px] rounded-[6px] border border-[var(--c-border)] bg-transparent hover:bg-[var(--ca-hover)] text-[var(--c-text-primary)] transition-colors duration-100 cursor-pointer select-none font-medium max-md:min-w-0 max-md:h-8 max-md:px-0 max-md:border-0 max-md:bg-transparent max-md:hover:bg-transparent max-md:text-[14px] max-md:text-[var(--c-text-secondary)] max-md:font-normal max-md:gap-1.5"
                          >
                            <span className="truncate">
                              {AI_PERSONA_OPTIONS.find(
                                (opt) => opt.id === aiPersona,
                              )?.label || "Professional"}
                            </span>
                            <span
                              className={`material-symbols-outlined text-[15px] max-md:text-[19px] text-[var(--c-icon-secondary)] select-none transition-transform duration-100 ${showPersonaDropdown ? "rotate-180" : ""}`}
                            >
                              expand_more
                            </span>
                          </button>

                          {renderSettingsDropdownMenu({
                            isOpen: showPersonaDropdown,
                            options: AI_PERSONA_OPTIONS,
                            selectedValue: aiPersona,
                            onSelect: setAiPersona,
                            widthClass: "w-64",
                            renderOption: (opt) => (
                              <div className="flex flex-col">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-medium text-[var(--c-text-primary)]">
                                    {opt.label}
                                  </span>
                                  <span className="text-[10px] text-[var(--c-text-tertiary)] bg-[var(--ca-hover)] px-1 py-0.2 rounded-[3px] max-md:rounded-[5px] max-md:px-1.5 max-md:py-0.5 max-md:text-[11px]">
                                    {opt.badge}
                                  </span>
                                </div>
                                <span className="text-[11px] text-[var(--c-text-tertiary)] mt-0.5 leading-snug max-md:mt-1 max-md:text-[12px]">
                                  {opt.desc}
                                </span>
                              </div>
                            ),
                          })}
                        </div>
                      </div>

                      {/* 3. Custom Instructions */}
                      <div className="py-4 max-md:py-3 flex flex-col border-b border-[var(--c-border-hairline)]">
                        <div className="flex items-center justify-between mb-1">
                          <h3 className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Custom instructions
                          </h3>
                          <span
                            className={`text-[11px] font-mono font-medium px-2 py-0.5 rounded-[3px] max-md:bg-transparent max-md:px-0 max-md:text-[12px] max-md:font-sans max-md:text-[var(--c-text-secondary)] ${
                              countWords(aiCustomInstructions) > 100
                                ? "bg-red-500/10 text-red-500 font-semibold"
                                : countWords(aiCustomInstructions) > 85
                                  ? "bg-amber-500/10 text-amber-500"
                                  : "bg-[var(--ca-hover)] text-[var(--c-text-tertiary)]"
                            }`}
                          >
                            {countWords(aiCustomInstructions)} / 100
                            <span className="max-md:hidden"> words</span>
                          </span>
                        </div>
                        <p className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mb-3">
                          Tell KagZ AI how you want it to behave, format code,
                          or structure answers.
                        </p>

                        <div className="rounded-[8px] max-md:rounded-[10px] bg-white dark:bg-[var(--c-surface-input)] border border-[var(--c-border)] p-3 flex flex-col focus-within:border-[var(--c-border-strong)] transition-colors duration-100 max-md:border-[var(--c-border-hairline)]">
                          <textarea
                            value={aiCustomInstructions}
                            onChange={(e) =>
                              setAiCustomInstructions(e.target.value)
                            }
                            placeholder="e.g. Always format summaries with bullet points. Call me Dave. Never use conversational filler."
                            rows={3}
                            className="w-full bg-transparent border-0 outline-none text-[13px] max-md:text-[16px] text-[var(--c-text-primary)] placeholder:text-[var(--c-text-tertiary)] leading-normal resize-none custom-scrollbar min-h-[62px]"
                          />
                          {countWords(aiCustomInstructions) > 100 && (
                            <p className="text-[11.5px] text-red-500 flex items-center gap-1 mt-2 shrink-0">
                              <span className="material-symbols-outlined text-[14px]">
                                warning
                              </span>
                              Instructions exceed 100 words limit. Excess words
                              will be trimmed.
                            </p>
                          )}
                        </div>
                      </div>

                      {/* 4. Session Continuity (Resume last vs Fresh start) */}
                      <div className="flex items-center justify-between py-4 max-md:py-3 max-md:flex-col max-md:items-stretch border-b border-[var(--c-border-hairline)]">
                        <div>
                          <h3 className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Session Continuity
                          </h3>
                          <p className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            {chatStartupMode === "resume"
                              ? "Resumes your previous conversation state on reload"
                              : "Starts with a clean empty chat on reload"}
                          </p>
                        </div>

                        <div className="inline-flex p-0.5 rounded-[8px] bg-[var(--c-surface-input)] border border-[var(--c-border-hairline)] shrink-0 max-md:mt-2.5 max-md:w-full">
                          <button
                            type="button"
                            onClick={() => setChatStartupMode("resume")}
                            className={`px-3 py-1 rounded-[4px] max-md:rounded-[10px] text-[12px] max-md:text-[13.5px] font-medium transition-colors duration-100 cursor-pointer max-md:flex-1 max-md:h-9 ${
                              chatStartupMode === "resume"
                                ? "bg-[var(--c-surface)] text-[var(--c-text-primary)] shadow-sm max-md:bg-white dark:max-md:bg-[var(--c-surface-well)]"
                                : "text-[var(--c-text-secondary)] hover:text-[var(--c-text-primary)]"
                            }`}
                          >
                            Resume last
                          </button>
                          <button
                            type="button"
                            onClick={() => setChatStartupMode("fresh")}
                            className={`px-3 py-1 rounded-[4px] max-md:rounded-[10px] text-[12px] max-md:text-[13.5px] font-medium transition-colors duration-100 cursor-pointer max-md:flex-1 max-md:h-9 ${
                              chatStartupMode === "fresh"
                                ? "bg-[var(--c-surface)] text-[var(--c-text-primary)] shadow-sm max-md:bg-white dark:max-md:bg-[var(--c-surface-well)]"
                                : "text-[var(--c-text-secondary)] hover:text-[var(--c-text-primary)]"
                            }`}
                          >
                            Start fresh
                          </button>
                        </div>
                      </div>

                      {/* 5. AI Memory Card */}
                      {memoryStatus &&
                        (() => {
                          const usedWords = Number(memoryStatus.usedWords);
                          const maxWords = Number(memoryStatus.maxWords);
                          const hasWordData =
                            Number.isFinite(usedWords) &&
                            Number.isFinite(maxWords) &&
                            maxWords > 0;

                          const usagePercent =
                            memoryStatus.usagePercent != null
                              ? Number(memoryStatus.usagePercent)
                              : hasWordData
                                ? Math.round((usedWords / maxWords) * 100)
                                : memoryStatus.remainingPercent != null
                                  ? 100 - Number(memoryStatus.remainingPercent)
                                  : null;

                          if (!Number.isFinite(usagePercent)) return null;

                          const clampedUsage = Math.max(
                            0,
                            Math.min(100, usagePercent),
                          );
                          const barWidth = clampedUsage;
                          const resetSubtitle = memoryStatus.resetDate
                            ? `Resets ${new Date(memoryStatus.resetDate).getDate()} ${new Date(memoryStatus.resetDate).toLocaleString("en-US", { month: "long" })}`
                            : null;
                          const isMemoryFull = clampedUsage >= 100;
                          const isMemoryEmpty = clampedUsage <= 0;

                          return (
                            <div className="mt-5 max-md:mt-6 mb-2 select-none">
                              {/* Memory pill — identical design on mobile & desktop, scaled to screen */}
                              <div className="rounded-[20px] md:rounded-[22px] bg-[var(--c-surface-input)] dark:bg-[#2f2f32] px-4 py-4 md:py-3.5">
                                <div className="flex items-baseline justify-between gap-3">
                                  <h3 className="text-[15px] md:text-[14px] font-medium text-[var(--c-text-primary)] dark:text-white">
                                    Memory
                                  </h3>
                                  <span className="text-[13px] md:text-[12.5px] text-[var(--c-text-secondary)] dark:text-[#b4b4ba] tabular-nums">
                                    {clampedUsage}% used
                                  </span>
                                </div>

                                <div
                                  role="progressbar"
                                  aria-label="Memory usage"
                                  aria-valuemin="0"
                                  aria-valuemax="100"
                                  aria-valuenow={clampedUsage}
                                  className="relative w-full h-[5px] md:h-[4px] mt-3"
                                >
                                  {!isMemoryEmpty && (
                                    <div
                                      className="absolute inset-y-0 left-0 rounded-full bg-[#2383e2] dark:bg-[#7c9cf8] transition-all duration-300"
                                      style={{
                                        width: isMemoryFull
                                          ? "100%"
                                          : `max(0px, calc(${barWidth}% - 2px))`,
                                      }}
                                    />
                                  )}
                                  {!isMemoryFull && (
                                    <div
                                      className="absolute inset-y-0 right-0 rounded-full bg-[#dcdbd8] dark:bg-[#48484d] transition-all duration-300"
                                      style={{
                                        left: isMemoryEmpty
                                          ? "0px"
                                          : `calc(${barWidth}% + 2px)`,
                                      }}
                                    />
                                  )}
                                </div>
                              </div>

                              {resetSubtitle && (
                                <div className="mt-1.5 px-1 text-[12px] text-[var(--c-text-secondary)]">
                                  {resetSubtitle}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                    </>
                  )}
                </div>
              )}

              {/* Real-time Search Results View */}
              {settingsSearchQuery && (
                <div className="flex flex-col max-w-[680px] w-full mx-auto">
                  <h2 className="hidden md:block text-[24px] font-semibold text-[var(--c-text-primary)] tracking-tight leading-[1.3]">
                    Search Results
                  </h2>
                  <p className="hidden md:block text-[13px] text-[var(--c-text-secondary)] mt-1 mb-6">
                    Settings matching &ldquo;{settingsSearchQuery}&rdquo;
                  </p>

                  <div className="flex flex-col">
                    {matchesQuery(
                      "Theme",
                      "appearance dark light system color mode",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Theme
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            System, Light, or Dark theme
                          </span>
                        </div>
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowThemeDropdown(!showThemeDropdown);
                              setShowStartupDropdown(false);
                              setShowFontDropdown(false);
                              setShowPersonaDropdown(false);
                            }}
                            className="flex items-center justify-between gap-1.5 min-w-[150px] h-8 px-2.5 text-[13px] rounded-[6px] border border-[var(--c-border)] bg-transparent hover:bg-[var(--ca-hover)] text-[var(--c-text-primary)] transition-colors duration-100 cursor-pointer max-md:min-w-0 max-md:px-0 max-md:border-0 max-md:bg-transparent max-md:hover:bg-transparent max-md:text-[14px] max-md:text-[var(--c-text-secondary)]"
                          >
                            <span>
                              {theme === "system"
                                ? "Use system setting"
                                : theme === "light"
                                  ? "Light"
                                  : "Dark"}
                            </span>
                            <span className="material-symbols-outlined text-[15px] max-md:text-[17px] text-[var(--c-icon-secondary)] select-none">
                              expand_more
                            </span>
                          </button>
                          {renderSettingsDropdownMenu({
                            isOpen: showThemeDropdown,
                            options: [
                              { id: "system", label: "Use system setting" },
                              { id: "light", label: "Light" },
                              { id: "dark", label: "Dark" },
                            ],
                            selectedValue: theme,
                            onSelect: handleThemeChange,
                          })}
                        </div>
                      </div>
                    )}

                    {matchesQuery(
                      "High contrast",
                      "contrast accessibility visibility borders",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)] leading-snug">
                            High contrast
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Increase interface contrast and borders for improved
                            visibility
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={extraContrast}
                          onClick={() => setExtraContrast(!extraContrast)}
                          className={`w-9 h-5 max-md:w-10 max-md:h-[22px] rounded-full p-0.5 relative transition-colors duration-200 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--c-brand)] ${
                            extraContrast
                              ? "bg-[var(--c-brand)]"
                              : "bg-black/15 dark:bg-white/15"
                          }`}
                        >
                          <div
                            className={`w-4 h-4 max-md:w-[18px] max-md:h-[18px] rounded-full bg-white shadow-sm transition-transform duration-200 ${extraContrast ? "translate-x-4 max-md:translate-x-[18px]" : "translate-x-0"}`}
                          />
                        </button>
                      </div>
                    )}

                    {matchesQuery(
                      "On startup & reload",
                      "startup resume last chat fresh new reload",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            On startup & reload
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Resume last chat or start fresh on reload
                          </span>
                        </div>
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowStartupDropdown(!showStartupDropdown);
                              setShowThemeDropdown(false);
                              setShowFontDropdown(false);
                              setShowPersonaDropdown(false);
                            }}
                            className="flex items-center justify-between gap-1.5 min-w-[150px] h-8 px-2.5 text-[13px] rounded-[6px] border border-[var(--c-border)] bg-transparent hover:bg-[var(--ca-hover)] text-[var(--c-text-primary)] transition-colors duration-100 cursor-pointer max-md:min-w-0 max-md:px-0 max-md:border-0 max-md:bg-transparent max-md:hover:bg-transparent max-md:text-[14px] max-md:text-[var(--c-text-secondary)]"
                          >
                            <span>
                              {chatStartupMode === "resume"
                                ? "Resume last chat"
                                : "Fresh new chat"}
                            </span>
                            <span className="material-symbols-outlined text-[15px] max-md:text-[17px] text-[var(--c-icon-secondary)] select-none">
                              expand_more
                            </span>
                          </button>
                          {renderSettingsDropdownMenu({
                            isOpen: showStartupDropdown,
                            options: [
                              { id: "resume", label: "Resume last chat" },
                              { id: "fresh", label: "Fresh new chat" },
                            ],
                            selectedValue: chatStartupMode,
                            onSelect: setChatStartupMode,
                          })}
                        </div>
                      </div>
                    )}

                    {matchesQuery(
                      "Font family",
                      "typography typeface kagz inter serif system font",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Font family
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Choose the default typeface
                          </span>
                        </div>
                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowFontDropdown(!showFontDropdown);
                              setShowThemeDropdown(false);
                              setShowStartupDropdown(false);
                              setShowPersonaDropdown(false);
                            }}
                            className="flex items-center justify-between gap-1.5 min-w-[150px] h-8 px-2.5 text-[13px] rounded-[6px] border border-[var(--c-border)] bg-transparent hover:bg-[var(--ca-hover)] text-[var(--c-text-primary)] transition-colors duration-100 cursor-pointer max-md:min-w-0 max-md:px-0 max-md:border-0 max-md:bg-transparent max-md:hover:bg-transparent max-md:text-[14px] max-md:text-[var(--c-text-secondary)]"
                          >
                            <span>
                              {fontFamily === "inter"
                                ? "Inter"
                                : fontFamily === "source-serif"
                                  ? "Source Serif 4"
                                  : fontFamily === "system"
                                    ? "System Default"
                                    : "KagZ"}
                            </span>
                            <span className="material-symbols-outlined text-[15px] max-md:text-[17px] text-[var(--c-icon-secondary)] select-none">
                              expand_more
                            </span>
                          </button>
                          {renderSettingsDropdownMenu({
                            isOpen: showFontDropdown,
                            options: [
                              {
                                id: "kagz",
                                label: "KagZ",
                                isSelected:
                                  fontFamily === "kagz" ||
                                  fontFamily === "sans" ||
                                  fontFamily === "serif" ||
                                  fontFamily === "mono",
                              },
                              { id: "inter", label: "Inter" },
                              { id: "source-serif", label: "Source Serif 4" },
                              { id: "system", label: "System Default" },
                            ],
                            selectedValue: fontFamily,
                            onSelect: setFontFamily,
                          })}
                        </div>
                      </div>
                    )}

                    {matchesQuery(
                      "Font size",
                      "typography text size interface zoom px",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Font size
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Interface text size ({fontSize}px)
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[var(--c-text-secondary)] bg-transparent rounded-[6px] border border-[var(--c-border)] px-1 h-8 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleFontSizeChange(-1)}
                            disabled={fontSize <= 12}
                            className="w-6 h-6 flex items-center justify-center hover:bg-[var(--ca-hover)] rounded-[4px] disabled:opacity-30 cursor-pointer text-sm transition-colors duration-100"
                          >
                            -
                          </button>
                          <span className="text-[12px] w-7 text-center font-mono font-medium text-[var(--c-text-primary)]">
                            {fontSize}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleFontSizeChange(1)}
                            disabled={fontSize >= 24}
                            className="w-6 h-6 flex items-center justify-center hover:bg-[var(--ca-hover)] rounded-[4px] disabled:opacity-30 cursor-pointer text-sm transition-colors duration-100"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    )}

                    {matchesQuery(
                      "Spell check",
                      "writing assistance spellcheck browser notes",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Spell check
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Browser spell checker
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={spellCheck}
                          onClick={() => setSpellCheck(!spellCheck)}
                          className={`w-8 h-[18px] max-md:w-10 max-md:h-[22px] rounded-full relative transition-colors duration-200 shrink-0 cursor-pointer ${spellCheck ? "bg-[var(--c-brand)]" : "bg-black/15 dark:bg-white/15"}`}
                        >
                          <div
                            className={`absolute top-[2px] left-[2px] w-3.5 h-3.5 max-md:w-[18px] max-md:h-[18px] rounded-full bg-white transition-transform duration-200 ${spellCheck ? "translate-x-3.5 max-md:translate-x-[18px]" : ""}`}
                          />
                        </button>
                      </div>
                    )}

                    {matchesQuery(
                      "Cookie preferences",
                      "privacy cookies analytics tracking",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Cookie preferences
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Manage optional analytics and tracking cookies
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsSearchQuery("");
                            setSettingsTab("privacy");
                            setShowCookiePanel(true);
                          }}
                          className="px-3 h-7 flex items-center text-[12px] font-medium text-[var(--c-brand)] bg-[var(--c-brand-subtle)] hover:bg-[var(--c-brand)]/20 rounded-[6px] transition-colors duration-100 cursor-pointer shrink-0"
                        >
                          Manage
                        </button>
                      </div>
                    )}

                    {matchesQuery(
                      "Local storage",
                      "privacy data cache clear quota",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Local storage
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            {storageUsage} used
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowClearDataModal(true)}
                          className="text-[12px] text-red-500 hover:text-red-600 font-medium px-3 py-1 rounded-[6px] border border-red-200 dark:border-red-900/40 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors duration-100 shrink-0 cursor-pointer"
                        >
                          Clear local data
                        </button>
                      </div>
                    )}

                    {matchesQuery(
                      "KagZ AI",
                      "ai personality tone persona custom instructions prompt memory",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            KagZ AI Settings
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            Customize AI personality (
                            {aiPersona.replace("_", " ")}), instructions, and
                            memory limits
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsSearchQuery("");
                            setSettingsTab("ai");
                          }}
                          className="px-3 h-7 flex items-center text-[12px] font-medium text-[var(--c-brand)] bg-[var(--c-brand-subtle)] hover:bg-[var(--c-brand)]/20 rounded-[6px] transition-colors duration-100 cursor-pointer shrink-0"
                        >
                          Configure
                        </button>
                      </div>
                    )}

                    {matchesQuery(
                      "Account",
                      "profile email sign in member log out logout",
                    ) && (
                      <div className="flex items-center justify-between py-3 border-b border-[var(--c-border-hairline)]">
                        <div className="flex flex-col pr-4">
                          <span className="text-[13.5px] max-md:text-[14.5px] font-medium text-[var(--c-text-primary)]">
                            Account & Profile
                          </span>
                          <span className="text-[12px] max-md:text-[12.5px] text-[var(--c-text-secondary)] mt-0.5">
                            {displayName} ({user?.email || "Personal account"})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSettingsSearchQuery("");
                            setSettingsTab("preferences");
                          }}
                          className="px-3 h-7 flex items-center text-[12px] font-medium text-[var(--c-brand)] bg-[var(--c-brand-subtle)] hover:bg-[var(--c-brand)]/20 rounded-[6px] transition-colors duration-100 cursor-pointer shrink-0"
                        >
                          Open
                        </button>
                      </div>
                    )}

                    {!hasAnySearchMatch && (
                      <div className="py-10 text-center">
                        <p className="text-[13.5px] text-[var(--c-text-secondary)]">
                          No settings found for &ldquo;{settingsSearchQuery}
                          &rdquo;.
                        </p>
                        <button
                          type="button"
                          onClick={() => setSettingsSearchQuery("")}
                          className="mt-2 text-[13px] font-medium text-[var(--c-brand)] hover:underline cursor-pointer"
                        >
                          Clear search
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div onClick={(e) => e.stopPropagation()}>
          <ActionModal
            isOpen={showLogoutConfirm}
            onClose={() => setShowLogoutConfirm(false)}
            title="Log out?"
            type="confirm"
            description="You'll need to sign in again to access your workspaces, pages, and chats."
            onConfirm={logout}
            confirmText="Log out"
            cancelText="Cancel"
            isDanger
          />
        </div>
      </div>,
      document.body,
    );
  };

  return (
    <>
      {renderSettingsCard()}
      <ActionModal
        isOpen={showClearDataModal}
        onClose={() => setShowClearDataModal(false)}
        title="Clear local data?"
        type="confirm"
        description="Unsaved note drafts and temporary browser data will be deleted. Saved pages, chats, workspaces, and your preferences will not be affected."
        onConfirm={handleClearStorage}
        confirmText="Clear local data"
        cancelText="Keep my data"
        isDanger
      />
    </>
  );
};

export default SettingsModal;
