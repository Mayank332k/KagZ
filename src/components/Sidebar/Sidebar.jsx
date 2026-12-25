import {
  useState,
  useEffect,
  useRef,
  useContext,
  useCallback,
  Suspense,
  startTransition,
} from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChatContext } from "../../context/ChatContextDefinition";
import { EditorContext } from "../../context/EditorContext";
import { useAuth } from "../../hooks/useAuth";
import { HugeiconsIcon } from "@hugeicons/react";
import ChatBubbleIcon from "../UI/ChatBubbleIcon";
import NewChatIcon from "../UI/NewChatIcon";
import PlusIcon from "../UI/PlusIcon";
import ChevronRightIcon from "../UI/ChevronRightIcon";
import SidebarToggleIcon from "../UI/SidebarToggleIcon";
import PageIcon from "../UI/PageIcon";
import HomeIcon from "../UI/HomeIcon";
import WorkspaceIcon from "../UI/WorkspaceIcon";
import KagzIcon from "../UI/KagzIcon";
import {
  Loading03Icon,
  Delete02Icon,
  ListTodo as ListTodoIcon,
  Edit03Icon,
  StarIcon,
} from "@hugeicons/core-free-icons";

import ActionModal from "../UI/ActionModal";
import LocationDropdown from "../UI/LocationDropdown";
import SearchPalette from "../UI/SearchPalette";
import {
  workspacesAPI,
  foldersAPI,
  pagesAPI,
  chatAPI,
} from "../../services/api";
import { isAgentWorkspace } from "../../utils/workspace";
import { useToast } from "../../context/ToastContext";
import useSectionLoader from "../../hooks/useSectionLoader";
import SectionErrorState from "../UI/SectionErrorState";
import { lazyWithRetry } from "../../utils/lazyWithRetry";

const SettingsModal = lazyWithRetry(() => import("./SettingsModal"));

const SidebarSkeletonItem = () => (
  <div className="flex items-center w-full py-1.5 px-3 mb-0.5 animate-pulse">
    <div className="w-[18px] h-[18px] rounded bg-gray-200/60 dark:bg-white/10 mr-2.5 shrink-0" />
    <div className="h-[14px] bg-gray-200/60 dark:bg-white/10 rounded w-3/5" />
  </div>
);

const Sidebar = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const {
    isRightChatOpen,
    setIsRightChatOpen,
    loadSession,
    sessionId,
    clearChat,
    chatStartupMode,
  } = useContext(ChatContext);
  const {
    workspaceTree,
    setWorkspaceTree,
    recentPages,
    favoriteItems,
    loadWorkspaceData,
    refreshSidebarTrigger,
    triggerSidebarRefresh,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    isSidebarPeeking,
    setIsSidebarPeeking,
    peekSidebar,
    suppressSidebarPeek,
  } = useContext(EditorContext);
  const isCollapsed = isSidebarCollapsed;
  const setIsCollapsed = setIsSidebarCollapsed;

  // Desktop hover-peek: sidebar slides in on hover, hides shortly after the
  // pointer leaves. A click inside pins it open like before.
  const peekCloseTimerRef = useRef(null);
  const clearPeekCloseTimer = useCallback(() => {
    if (peekCloseTimerRef.current) {
      clearTimeout(peekCloseTimerRef.current);
      peekCloseTimerRef.current = null;
    }
  }, []);
  useEffect(() => () => clearPeekCloseTimer(), [clearPeekCloseTimer]);

  const openSidebarPeek = useCallback(() => {
    if (!isCollapsed) return;
    clearPeekCloseTimer();
    peekSidebar();
  }, [isCollapsed, clearPeekCloseTimer, peekSidebar]);

  const scheduleSidebarPeekClose = useCallback(() => {
    if (!isCollapsed) return;
    clearPeekCloseTimer();
    peekCloseTimerRef.current = setTimeout(() => {
      setIsSidebarPeeking(false);
      peekCloseTimerRef.current = null;
    }, 140);
  }, [isCollapsed, clearPeekCloseTimer, setIsSidebarPeeking]);

  const pinSidebarFromPeek = useCallback(() => {
    if (!isSidebarPeeking || !isCollapsed) return;
    clearPeekCloseTimer();
    setIsSidebarPeeking(false);
    setIsSidebarCollapsed(false);
  }, [
    isSidebarPeeking,
    isCollapsed,
    clearPeekCloseTimer,
    setIsSidebarPeeking,
    setIsSidebarCollapsed,
  ]);

  // Auto-close mobile drawer and hover-peek on route changes
  useEffect(() => {
    if (setIsMobileSidebarOpen) {
      setIsMobileSidebarOpen(false);
    }
    if (setIsSidebarPeeking) {
      setIsSidebarPeeking(false);
    }
  }, [location.pathname, setIsMobileSidebarOpen, setIsSidebarPeeking]);
  const [activeMenu, setActiveMenu] = useState(null);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const [expandedFolders, setExpandedFolders] = useState({
    "favorites-section": false,
    "workspaces-section": true,
    "recent-section": true,
    "chat-history-section": false,
  });
  const [expandedFavoriteFolders, setExpandedFavoriteFolders] = useState({});
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);

  const { sectionStates, loadSection, updateSectionData } = useSectionLoader();

  const searchInputRef = useRef(null);
  const [isSearchActive, setIsSearchActive] = useState(false);

  useEffect(() => {
    let lastTriggerTime = 0;
    const handleGlobalKeyDown = (e) => {
      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      const isKeyK =
        e.code === "KeyK" ||
        e.key === "k" ||
        e.key === "K" ||
        e.keyCode === 75 ||
        e.which === 75;

      // Cmd/Ctrl + K or Option + S to toggle search
      if (isCmdOrCtrl && isKeyK) {
        e.preventDefault();
        e.stopPropagation();
        const now = Date.now();
        if (now - lastTriggerTime > 150) {
          lastTriggerTime = now;
          setIsSearchActive((prev) => !prev);
        }
        return;
      }
      if (
        e.altKey &&
        (e.code === "KeyS" ||
          e.key === "s" ||
          e.key === "S" ||
          e.keyCode === 83)
      ) {
        e.preventDefault();
        e.stopPropagation();
        const now = Date.now();
        if (now - lastTriggerTime > 150) {
          lastTriggerTime = now;
          setIsSearchActive((prev) => !prev);
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown, true);
    document.addEventListener("keydown", handleGlobalKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown, true);
      document.removeEventListener("keydown", handleGlobalKeyDown, true);
    };
  }, []);
  const debouncedSearchQuery = "";

  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const savedWidth = Number(localStorage.getItem("noema-sidebar-width"));
    return Number.isFinite(savedWidth)
      ? Math.min(600, Math.max(200, savedWidth))
      : 270;
  });
  const isResizing = useRef(false);
  const resizeCleanupRef = useRef(null);

  useEffect(() => () => resizeCleanupRef.current?.(), []);

  const [showNewWorkspaceModal, setShowNewWorkspaceModal] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [newWorkspacePos, setNewWorkspacePos] = useState({ top: 0, left: 0 });
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);
  const isCreatingWorkspaceRef = useRef(false);
  const isModalSubmittingRef = useRef(false);

  const [showSettingsCard, setShowSettingsCard] = useState(false);
  const [isSettingsMobile, setIsSettingsMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 768,
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const onChange = () => {
      setIsSettingsMobile(mq.matches);
      if (mq.matches) setIsSidebarPeeking?.(false);
    };
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [setIsSidebarPeeking]);

  const [extraContrast, setExtraContrast] = useState(
    () => localStorage.getItem("noema-high-contrast") === "true",
  );
  const [fontSize, setFontSize] = useState(() =>
    parseInt(localStorage.getItem("noema-font-size") || "16", 10),
  );
  const [fontFamily, setFontFamily] = useState(
    () => localStorage.getItem("noema-font-family") || "sans",
  );
  const [spellCheck, setSpellCheck] = useState(
    () => localStorage.getItem("noema-spellcheck") === "true",
  );

  // Apply font size to document
  useEffect(() => {
    document.documentElement.style.setProperty(
      "--noema-font-size",
      `${fontSize}px`,
    );
    const currentStored = Number(localStorage.getItem("noema-font-size"));
    if (currentStored !== fontSize) {
      localStorage.setItem("noema-font-size", String(fontSize));
      window.dispatchEvent(new Event("noema-font-size-changed"));
    }
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem("noema-sidebar-width", String(sidebarWidth));
  }, [sidebarWidth]);

  // Apply font family to document
  useEffect(() => {
    localStorage.setItem("noema-font-family", fontFamily);
    if (fontFamily === "inter") {
      document.documentElement.setAttribute("data-font-system", "inter");
      document.documentElement.style.setProperty(
        "--font-sans",
        '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      );
      document.documentElement.style.setProperty(
        "--ui-font",
        '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      );
      document.documentElement.style.setProperty(
        "--font-serif",
        '"Source Serif 4", Georgia, serif',
      );
      document.documentElement.style.setProperty(
        "--font-mono",
        '"JetBrains Mono", monospace',
      );
    } else if (fontFamily === "source-serif") {
      document.documentElement.setAttribute("data-font-system", "source-serif");
      document.documentElement.style.setProperty(
        "--font-sans",
        '"Source Serif 4", Georgia, serif',
      );
      document.documentElement.style.setProperty(
        "--ui-font",
        '"Source Serif 4", Georgia, serif',
      );
      document.documentElement.style.setProperty(
        "--font-serif",
        '"Source Serif 4", Georgia, serif',
      );
      document.documentElement.style.setProperty(
        "--font-mono",
        '"JetBrains Mono", monospace',
      );
    } else if (fontFamily === "system") {
      document.documentElement.setAttribute("data-font-system", "system");
      document.documentElement.style.setProperty(
        "--font-sans",
        'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      );
      document.documentElement.style.setProperty(
        "--ui-font",
        'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      );
      document.documentElement.style.setProperty(
        "--font-serif",
        "Georgia, serif",
      );
      document.documentElement.style.setProperty(
        "--font-mono",
        "ui-monospace, monospace",
      );
    } else {
      // KagZ Font System (default)
      document.documentElement.setAttribute("data-font-system", "kagz");
      document.documentElement.style.setProperty(
        "--font-sans",
        '"Kag_Z Sans", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      );
      document.documentElement.style.setProperty(
        "--ui-font",
        '"Kag_Z Sans", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      );
      document.documentElement.style.setProperty(
        "--font-serif",
        '"Kag_Z Serif", "Times New Roman", Georgia, serif',
      );
      document.documentElement.style.setProperty(
        "--font-mono",
        '"Kag_Z Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
      );
      document.documentElement.style.setProperty(
        "--font-quote",
        '"Kag_Z Sans", sans-serif',
      );
    }
  }, [fontFamily]);

  // Handle spellcheck global change
  useEffect(() => {
    localStorage.setItem("noema-spellcheck", String(spellCheck));
    window.dispatchEvent(new Event("noema-spellcheck-changed"));
  }, [spellCheck]);

  // Apply high contrast to document
  useEffect(() => {
    if (extraContrast) {
      document.documentElement.classList.add("noema-high-contrast");
    } else {
      document.documentElement.classList.remove("noema-high-contrast");
    }
    localStorage.setItem("noema-high-contrast", String(extraContrast));
  }, [extraContrast]);

  const [modalState, setModalState] = useState({
    isOpen: false,
    action: null, // 'ADD_PAGE', 'ADD_FOLDER', 'RENAME', 'DELETE'
    nodeId: null,
    initialValue: "",
  });
  const [createPageLocation, setCreatePageLocation] = useState(null);
  const [createPagePath, setCreatePagePath] = useState([]);

  const [activeAddMenu, setActiveAddMenu] = useState(null);
  const [addMenuPos, setAddMenuPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    const handleClickOutside = () => {
      setActiveMenu(null);
      setActiveAddMenu(null);
      setShowNewWorkspaceModal(false);
      setShowSettingsCard(false);
      setIsNewMenuOpen(false);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isSearchActive && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchActive]);

  const topNavItems = [
    {
      id: "home",
      label: "Home",
      path: "/dashboard/page/new",
      icon: () => <HomeIcon size={18} className="leading-none select-none" />,
    },
    {
      id: "chat",
      label: "Chat",
      path: "/dashboard/chat",
      icon: () => (
        <ChatBubbleIcon className="w-[18px] h-[18px] leading-none select-none" />
      ),
    },
    {
      id: "tasks",
      label: "Tasks",
      path: "/dashboard/tasks",
      icon: () => (
        <HugeiconsIcon
          icon={ListTodoIcon}
          size={17}
          strokeWidth={1.8}
          className="leading-none select-none"
        />
      ),
    },
  ];

  const isHomeActive = () => {
    return location.pathname === "/dashboard/page/new";
  };

  // Real API-backed tree state
  const [mockTree, setMockTree] = useState([]);
  const [mockRecent, setMockRecent] = useState([]);
  const [mockFavorites, setMockFavorites] = useState([]);
  const [chatSessions, setChatSessions] = useState([]);

  // Sync background-loaded workspace, recent, and favorites from EditorContext
  useEffect(() => {
    if (workspaceTree && workspaceTree.length > 0) {
      setMockTree(workspaceTree);
      updateSectionData("workspaces-section", workspaceTree);
    }
  }, [workspaceTree, updateSectionData]);

  useEffect(() => {
    if (recentPages && recentPages.length > 0) {
      setMockRecent(recentPages);
      updateSectionData("recent-section", recentPages);
    }
  }, [recentPages, updateSectionData]);

  useEffect(() => {
    if (favoriteItems && favoriteItems.length > 0) {
      setMockFavorites(favoriteItems);
      setExpandedFavoriteFolders(
        favoriteItems.reduce((expanded, node) => {
          if (node.type === "workspace" || node.type === "folder") {
            expanded[node.id] = true;
          }
          return expanded;
        }, {}),
      );
      updateSectionData("favorites-section", favoriteItems);
    }
  }, [favoriteItems, updateSectionData]);

  // Modular event-based section loaders reusing background workspace response
  const loadWorkspacesSection = useCallback(
    async (force = false) => {
      return loadSection(
        "workspaces-section",
        async () => {
          const data = await loadWorkspaceData(force);
          return data.workspaceTree;
        },
        { force },
      );
    },
    [loadSection, loadWorkspaceData],
  );

  const loadRecentSection = useCallback(
    async (force = false) => {
      return loadSection(
        "recent-section",
        async () => {
          if (!force && recentPages && recentPages.length > 0) {
            setMockRecent(recentPages);
            return recentPages;
          }
          const data = await loadWorkspaceData(force);
          return data.recentPages;
        },
        { force },
      );
    },
    [loadSection, recentPages, loadWorkspaceData],
  );

  const loadFavoritesSection = useCallback(
    async (force = false) => {
      return loadSection(
        "favorites-section",
        async () => {
          if (!force && favoriteItems && favoriteItems.length > 0) {
            setMockFavorites(favoriteItems);
            return favoriteItems;
          }
          const data = await loadWorkspaceData(force);
          return data.favoriteItems;
        },
        { force },
      );
    },
    [loadSection, favoriteItems, loadWorkspaceData],
  );

  const loadChatHistorySection = useCallback(
    async (force = false) => {
      return loadSection(
        "chat-history-section",
        async () => {
          const res = await chatAPI.getSessions();
          const sessions = res.data.sessions || [];
          setChatSessions(sessions);
          return sessions;
        },
        { force },
      );
    },
    [loadSection],
  );

  // Refetch only active/open sections when refreshSidebarTrigger occurs
  useEffect(() => {
    if (!refreshSidebarTrigger) return;
    if (expandedFolders["recent-section"]) loadRecentSection(true);
    if (expandedFolders["workspaces-section"]) loadWorkspacesSection(true);
    if (expandedFolders["favorites-section"]) loadFavoritesSection(true);
    if (expandedFolders["chat-history-section"]) loadChatHistorySection(true);
  }, [refreshSidebarTrigger]);

  // Load sections if user types in search so results are populated
  useEffect(() => {
    if (debouncedSearchQuery) {
      loadRecentSection();
      loadWorkspacesSection();
      loadFavoritesSection();
      loadChatHistorySection();
    }
  }, [debouncedSearchQuery]);

  // Load recent & workspaces sections on initial load since they are open by default
  useEffect(() => {
    loadRecentSection();
    loadWorkspacesSection();
  }, [loadRecentSection, loadWorkspacesSection]);

  useEffect(() => {
    const handleOptimisticDelete = (e) => {
      const pageId = e.detail;
      setMockTree((prev) => {
        const removeNode = (nodes) => {
          return nodes
            .map((node) => {
              if (node.children) {
                return {
                  ...node,
                  children: removeNode(node.children).filter(
                    (c) => c.id !== pageId,
                  ),
                };
              }
              return node;
            })
            .filter((node) => node.id !== pageId);
        };
        const next = removeNode(prev);
        setWorkspaceTree(next);
        return next;
      });
      setMockRecent((prev) => prev.filter((p) => p.id !== pageId));
      setMockFavorites((prev) => prev.filter((p) => p.id !== pageId));
    };

    const handleOptimisticAdd = (e) => {
      const newPage = e.detail;
      setMockRecent((prev) => [newPage, ...prev].slice(0, 6));
      setMockTree((prev) => {
        const workspaceId = newPage.workspaceId;
        if (!workspaceId) {
          setWorkspaceTree(prev);
          return prev;
        }

        const hasWorkspace = prev.some((ws) => ws.id === workspaceId);
        if (!hasWorkspace) {
          setWorkspaceTree(prev);
          return prev;
        }

        const next = prev.map((ws) => {
          if (ws.id !== workspaceId) return ws;

          if (newPage.folderId) {
            return {
              ...ws,
              children: ws.children.map((child) => {
                if (child.id === newPage.folderId && child.type === "folder") {
                  return {
                    ...child,
                    children: [...(child.children || []), newPage],
                  };
                }
                return child;
              }),
            };
          } else {
            return { ...ws, children: [...(ws.children || []), newPage] };
          }
        });
        setWorkspaceTree(next);
        return next;
      });
    };

    window.addEventListener("optimistic-delete-page", handleOptimisticDelete);
    window.addEventListener("optimistic-add-page", handleOptimisticAdd);
    return () => {
      window.removeEventListener(
        "optimistic-delete-page",
        handleOptimisticDelete,
      );
      window.removeEventListener("optimistic-add-page", handleOptimisticAdd);
    };
  }, [setWorkspaceTree]);

  const findNode = (id) => {
    const search = (nodes) => {
      for (const node of nodes) {
        if (node.id === id) return node;
        if (node.children) {
          const found = search(node.children);
          if (found) return found;
        }
      }
      return null;
    };

    const foundInRecent = search(mockRecent);
    if (foundInRecent) return foundInRecent;

    const foundInFavs = search(mockFavorites);
    if (foundInFavs) return foundInFavs;

    const foundInChat = chatSessions.find((s) => s.sessionId === id);
    if (foundInChat)
      return {
        id: foundInChat.sessionId,
        type: "chat",
        name: foundInChat.title,
      };

    return search(mockTree);
  };

  const findWorkspaceIdForNode = (id) => {
    for (const workspace of mockTree) {
      if (workspace.id === id) return workspace.id;

      const searchChildren = (nodes = []) => {
        for (const node of nodes) {
          if (node.id === id) return workspace.id;
          const found = searchChildren(node.children);
          if (found) return found;
        }
        return null;
      };

      const found = searchChildren(workspace.children);
      if (found) return found;
    }
    return null;
  };

  const toggleFolder = (id) => {
    const willOpen = !expandedFolders[id];
    setExpandedFolders((prev) => ({ ...prev, [id]: willOpen }));

    if (willOpen) {
      if (id === "recent-section") {
        loadRecentSection();
      } else if (id === "workspaces-section") {
        loadWorkspacesSection();
      } else if (id === "favorites-section") {
        loadFavoritesSection();
      } else if (id === "chat-history-section") {
        loadChatHistorySection();
      }
    }
  };

  const toggleFavoriteFolder = (id) => {
    setExpandedFavoriteFolders((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const clampMenuPosition = (top, left, width, height) => {
    if (typeof window === "undefined") return { top, left };
    const maxLeft = Math.max(12, window.innerWidth - width - 12);
    const maxTop = Math.max(12, window.innerHeight - height - 12);
    return {
      top: Math.max(12, Math.min(top, maxTop)),
      left: Math.max(12, Math.min(left, maxLeft)),
    };
  };

  const handleMenuClick = (e, id) => {
    e.stopPropagation();
    e.preventDefault();
    if (activeMenu === id) {
      setActiveMenu(null);
    } else {
      const rect = e.currentTarget.getBoundingClientRect();
      const menuWidth = 220;
      const menuHeight = 190;
      const fitsRight =
        typeof window === "undefined" ||
        rect.right + 8 + menuWidth <= window.innerWidth - 12;
      const preferredLeft = fitsRight ? rect.right + 8 : rect.right - menuWidth;
      setMenuPos(
        clampMenuPosition(rect.top, preferredLeft, menuWidth, menuHeight),
      );
      setActiveMenu(id);
    }
  };

  const handleCreateWorkspace = async (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (isCreatingWorkspaceRef.current || isCreatingWorkspace) return;
    const trimmed = newWorkspaceName.trim();
    if (!trimmed) return;

    isCreatingWorkspaceRef.current = true;
    setIsCreatingWorkspace(true);

    try {
      const res = await workspacesAPI.create(trimmed);
      if (res.data?.success) {
        const ws = res.data.workspace;
        const newNode = {
          id: ws._id,
          type: "workspace",
          name: ws.name,
          children: [],
        };
        setMockTree((prev) => {
          const next = [...prev, newNode];
          setWorkspaceTree(next);
          return next;
        });
        setExpandedFolders((prev) => ({
          ...prev,
          [ws._id]: true,
          "workspaces-section": true,
        }));
        showToast(`Workspace "${ws.name}" created`, "success");
        setNewWorkspaceName("");
        setShowNewWorkspaceModal(false);
      } else {
        showToast("Failed to create workspace", "error");
      }
    } catch (err) {
      console.error("Create workspace failed:", err);
      showToast(
        err?.response?.data?.message || "Failed to create workspace",
        "error",
      );
    } finally {
      isCreatingWorkspaceRef.current = false;
      setIsCreatingWorkspace(false);
    }
  };

  const handleModalConfirm = async (inputValue, selectedPageType) => {
    if (isModalSubmittingRef.current) return false;
    isModalSubmittingRef.current = true;
    const { action, nodeId } = modalState;
    const targetNodeId =
      nodeId || (action === "ADD_PAGE" ? createPageLocation?.id : null);
    if (!targetNodeId) {
      isModalSubmittingRef.current = false;
      return false;
    }

    try {
      if (action === "DELETE") {
        // Determine type by finding the node
        const node = findNode(targetNodeId);
        if (node?.type === "workspace")
          await workspacesAPI.delete(targetNodeId);
        else if (node?.type === "folder") await foldersAPI.delete(targetNodeId);
        else if (node?.type === "page") await pagesAPI.delete(targetNodeId);
        else if (node?.type === "chat") {
          const res = await chatAPI.clearHistory(targetNodeId);
          if (res.data.success) {
            setChatSessions((prev) =>
              prev.filter((s) => s.sessionId !== targetNodeId),
            );
            if (sessionId === targetNodeId) clearChat();
          }
          showToast("Chat cleared", "success");
          return true;
        }

        const deleteRecursive = (nodes) =>
          nodes
            .filter((n) => n.id !== targetNodeId)
            .map((n) => ({
              ...n,
              children: n.children ? deleteRecursive(n.children) : undefined,
            }));
        setMockTree((prev) => {
          const next = deleteRecursive(prev);
          setWorkspaceTree(next);
          return next;
        });
        setMockRecent((prev) => prev.filter((n) => n.id !== targetNodeId));
        setMockFavorites((prev) => prev.filter((n) => n.id !== targetNodeId));
        showToast("Deleted successfully", "success");
        return true;
      } else if (action === "RENAME") {
        if (!inputValue) return false;
        const node = findNode(targetNodeId);
        if (node?.type === "workspace")
          await workspacesAPI.update(targetNodeId, { name: inputValue });
        else if (node?.type === "folder")
          await foldersAPI.update(targetNodeId, { name: inputValue });
        else if (node?.type === "page")
          await pagesAPI.update(targetNodeId, { title: inputValue });

        const renameRecursive = (nodes) =>
          nodes.map((n) => {
            if (n.id === targetNodeId) return { ...n, name: inputValue };
            if (n.children)
              return { ...n, children: renameRecursive(n.children) };
            return n;
          });
        setMockTree((prev) => {
          const next = renameRecursive(prev);
          setWorkspaceTree(next);
          return next;
        });
        setMockRecent((prev) =>
          prev.map((n) =>
            n.id === targetNodeId ? { ...n, name: inputValue } : n,
          ),
        );
        setMockFavorites((prev) =>
          prev.map((n) =>
            n.id === targetNodeId ? { ...n, name: inputValue } : n,
          ),
        );
        showToast("Renamed successfully", "success");
        return true;
      } else if (action === "ADD_FOLDER" || action === "ADD_PAGE") {
        if (!inputValue) return false;
        const parentNode = findNode(targetNodeId);
        const workspaceId =
          parentNode?.type === "workspace"
            ? targetNodeId
            : parentNode?.workspaceId || findWorkspaceIdForNode(targetNodeId);

        if (!workspaceId) return false;

        if (action === "ADD_FOLDER") {
          const parentId = parentNode?.type === "folder" ? targetNodeId : null;
          const res = await foldersAPI.create(
            inputValue,
            workspaceId,
            parentId,
          );
          const folder = res.data.folder;
          const newNode = {
            id: folder._id,
            type: "folder",
            name: folder.name,
            children: [],
          };
          const addRecursive = (nodes) =>
            nodes.map((n) => {
              if (n.id === targetNodeId)
                return { ...n, children: [...(n.children || []), newNode] };
              if (n.children)
                return { ...n, children: addRecursive(n.children) };
              return n;
            });
          setMockTree((prev) => {
            const next = addRecursive(prev);
            setWorkspaceTree(next);
            return next;
          });
          showToast(`Folder "${folder.name}" created`, "success");
        } else {
          const folderId = parentNode?.type === "folder" ? targetNodeId : null;
          const res = await pagesAPI.create({
            title: inputValue,
            workspaceId,
            folderId,
            type: selectedPageType || "document",
          });
          const page = res.data.page;
          const newNode = {
            id: page._id,
            type: "page",
            name: page.title,
            path: `/dashboard/page/${page._id}`,
            isFavorite: page.isFavorite,
            updatedAt: page.updatedAt,
            isGlobal: folderId === null,
          };
          const addRecursive = (nodes) =>
            nodes.map((n) => {
              if (n.id === targetNodeId)
                return { ...n, children: [...(n.children || []), newNode] };
              if (n.children)
                return { ...n, children: addRecursive(n.children) };
              return n;
            });
          setMockTree((prev) => {
            const next = addRecursive(prev);
            setWorkspaceTree(next);
            return next;
          });
          setMockRecent((prev) =>
            [newNode, ...prev.filter((node) => node.id !== newNode.id)]
              .sort(
                (a, b) =>
                  new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0),
              )
              .slice(0, 6),
          );
          showToast(`Page "${page.title}" created`, "success");
          navigate(newNode.path);
        }
        setExpandedFolders((prev) => ({
          ...prev,
          [targetNodeId]: true,
          [workspaceId]: true,
          "workspaces-section": true,
        }));
        setCreatePageLocation(null);
        setCreatePagePath([]);
        return true;
      }
    } catch (err) {
      console.error("Modal action failed:", err);
      showToast(
        err?.response?.data?.message ||
          "The sidebar action failed. Please try again.",
        "error",
      );
      return false;
    } finally {
      isModalSubmittingRef.current = false;
    }
    return false;
  };

  if (
    isCollapsed &&
    !isMobileSidebarOpen &&
    !isSidebarPeeking &&
    (typeof window === "undefined" || window.innerWidth >= 768)
  ) {
    return (
      <>
        <SearchPalette
          isOpen={isSearchActive}
          onClose={() => setIsSearchActive(false)}
          recentPages={mockRecent}
        />
        {/* Thin left-edge hover target: reveals the collapsed sidebar on desktop */}
        <div
          data-sidebar-peek-trigger
          aria-hidden="true"
          className="fixed left-0 top-0 bottom-0 w-2.5 z-[80] hidden md:block"
          onMouseEnter={openSidebarPeek}
        />
      </>
    );
  }

  const renderMenuDropdown = () => {
    if (!activeMenu) return null;
    const node = findNode(activeMenu);
    if (!node) return null;

    if (node.type === "chat") {
      return (
        <div
          role="listbox"
          className="menu-card-surface fixed bg-white dark:bg-[#202020] border border-[#f0efed] dark:border-[#2c2c2b] shadow-[0_4px_16px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)] z-[200] select-none transition-all duration-160 ease-out"
          style={{ top: menuPos.top, left: menuPos.left }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            role="option"
            className="menu-card-item w-full hover:bg-black/[0.031] dark:hover:bg-white/[0.055] text-[#d93838] dark:text-[#ff6b61] flex items-center text-[15px] leading-[18px] font-normal transition-colors cursor-pointer"
            onClick={() => {
              setActiveMenu(null);
              setModalState({
                isOpen: true,
                action: "DELETE",
                nodeId: node.id,
                initialValue: "",
              });
            }}
          >
            <div className="w-5 h-5 flex items-center justify-center mr-2 text-current shrink-0">
              <HugeiconsIcon
                icon={Delete02Icon}
                size={16}
                className="select-none"
              />
            </div>
            <span>Delete Chat</span>
          </button>
        </div>
      );
    }

    const isSystemNode = isAgentWorkspace(node);

    return (
      <div
        role="listbox"
        className="menu-card-surface fixed bg-white dark:bg-[#202020] border border-[#f0efed] dark:border-[#2c2c2b] shadow-[0_4px_16px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)] z-[200] select-none transition-all duration-160 ease-out"
        style={{ top: menuPos.top, left: menuPos.left }}
        onClick={(e) => e.stopPropagation()}
      >
        {isSystemNode && (
          <div className="px-3 py-2 text-[12px] text-[#7d7a75] dark:text-[#a19e99] flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[14px] leading-none select-none">
              lock
            </span>
            <span>Managed by AI agent (read-only)</span>
          </div>
        )}

        {!(isSystemNode && node.type !== "workspace") && (
          <button
            type="button"
            role="option"
            className="menu-card-item w-full hover:bg-black/[0.031] dark:hover:bg-white/[0.055] flex items-center text-[#181817] dark:text-[#f7f6f4] text-[15px] leading-[18px] font-normal transition-colors cursor-pointer"
            onClick={async () => {
              setActiveMenu(null);
              try {
                const newFavStatus = !node.isFavorite;
                if (node.type === "workspace") {
                  await workspacesAPI.update(node.id, {
                    isFavorite: newFavStatus,
                  });
                } else if (node.type === "folder") {
                  await foldersAPI.update(node.id, {
                    isFavorite: newFavStatus,
                  });
                } else if (node.type === "page") {
                  await pagesAPI.update(node.id, { isFavorite: newFavStatus });
                }
                triggerSidebarRefresh();
              } catch (error) {
                console.error("Failed to toggle favorite:", error);
              }
            }}
          >
            <div className="w-5 h-5 flex items-center justify-center mr-2 text-current shrink-0">
              <HugeiconsIcon
                icon={StarIcon}
                size={16}
                className={`select-none ${node.isFavorite ? "text-yellow-400 fill-yellow-400" : "text-[#7d7a75] dark:text-[#a19e99]"}`}
              />
            </div>
            <span className="truncate">
              {node.isFavorite ? "Remove from Favorites" : "Add to Favorites"}
            </span>
          </button>
        )}

        {!isSystemNode && (
          <div
            className="h-px bg-[#f0efed] dark:bg-[#2c2c2b] my-1"
            role="separator"
          />
        )}

        {!isSystemNode &&
          (node.type === "workspace" || node.type === "folder") && (
            <>
              <button
                type="button"
                role="option"
                className="menu-card-item w-full hover:bg-black/[0.031] dark:hover:bg-white/[0.055] flex items-center text-[#181817] dark:text-[#f7f6f4] text-[15px] leading-[18px] font-normal transition-colors cursor-pointer"
                onClick={() => {
                  setActiveMenu(null);
                  setModalState({
                    isOpen: true,
                    action: "ADD_PAGE",
                    nodeId: node.id,
                    initialValue: "",
                  });
                }}
              >
                <div className="w-5 h-5 flex items-center justify-center mr-2 text-[#7d7a75] dark:text-[#a19e99] shrink-0">
                  <span className="material-symbols-outlined text-[16px] leading-none select-none">
                    note_add
                  </span>
                </div>
                <span>New Page</span>
              </button>
              <button
                type="button"
                role="option"
                className="menu-card-item w-full hover:bg-black/[0.031] dark:hover:bg-white/[0.055] flex items-center text-[#181817] dark:text-[#f7f6f4] text-[15px] leading-[18px] font-normal transition-colors cursor-pointer"
                onClick={() => {
                  setActiveMenu(null);
                  setModalState({
                    isOpen: true,
                    action: "ADD_FOLDER",
                    nodeId: node.id,
                    initialValue: "",
                  });
                }}
              >
                <div className="w-5 h-5 flex items-center justify-center mr-2 text-[#7d7a75] dark:text-[#a19e99] shrink-0">
                  <span className="material-symbols-outlined text-[16px] leading-none select-none">
                    folder
                  </span>
                </div>
                <span>New Folder</span>
              </button>
              <div
                className="h-px bg-[#f0efed] dark:bg-[#2c2c2b] my-1"
                role="separator"
              />
            </>
          )}

        {!isSystemNode && (
          <>
            <button
              type="button"
              role="option"
              className="menu-card-item w-full hover:bg-black/[0.031] dark:hover:bg-white/[0.055] flex items-center text-[#181817] dark:text-[#f7f6f4] text-[15px] leading-[18px] font-normal transition-colors cursor-pointer"
              onClick={() => {
                setActiveMenu(null);
                setModalState({
                  isOpen: true,
                  action: "RENAME",
                  nodeId: node.id,
                  initialValue: node.name,
                });
              }}
            >
              <div className="w-5 h-5 flex items-center justify-center mr-2 text-[#7d7a75] dark:text-[#a19e99] shrink-0">
                <HugeiconsIcon
                  icon={Edit03Icon}
                  size={16}
                  className="select-none"
                />
              </div>
              <span>Rename</span>
            </button>

            <button
              type="button"
              role="option"
              className="menu-card-item w-full hover:bg-black/[0.031] dark:hover:bg-white/[0.055] text-[#d93838] dark:text-[#ff6b61] flex items-center text-[15px] leading-[18px] font-normal transition-colors cursor-pointer"
              onClick={() => {
                setActiveMenu(null);
                setModalState({
                  isOpen: true,
                  action: "DELETE",
                  nodeId: node.id,
                  initialValue: "",
                });
              }}
            >
              <div className="w-5 h-5 flex items-center justify-center mr-2 text-current shrink-0">
                <HugeiconsIcon
                  icon={Delete02Icon}
                  size={16}
                  className="select-none"
                />
              </div>
              <span>Delete</span>
            </button>
          </>
        )}
      </div>
    );
  };

  const renderAddMenuDropdown = () => {
    if (!activeAddMenu) return null;

    return (
      <div
        role="listbox"
        className="menu-card-surface fixed bg-white dark:bg-[#202020] border border-[#f0efed] dark:border-[#2c2c2b] shadow-[0_4px_16px_rgba(0,0,0,0.08)] dark:shadow-[0_4px_16px_rgba(0,0,0,0.35)] z-[200] select-none transition-all duration-160 ease-out"
        style={{ top: addMenuPos.top, left: addMenuPos.left }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          role="option"
          className="menu-card-item w-full hover:bg-black/[0.031] dark:hover:bg-white/[0.055] flex items-center text-[#181817] dark:text-[#f7f6f4] text-[15px] leading-[18px] font-normal transition-colors cursor-pointer"
          onClick={() => {
            setActiveAddMenu(null);
            setModalState({
              isOpen: true,
              action: "ADD_PAGE",
              nodeId: activeAddMenu,
              initialValue: "",
            });
          }}
        >
          <div className="w-5 h-5 flex items-center justify-center mr-2 text-[#7d7a75] dark:text-[#a19e99] shrink-0">
            <span className="material-symbols-outlined text-[16px] leading-none select-none">
              note_add
            </span>
          </div>
          <span>New Page</span>
        </button>
        <button
          type="button"
          role="option"
          className="menu-card-item w-full hover:bg-black/[0.031] dark:hover:bg-white/[0.055] flex items-center text-[#181817] dark:text-[#f7f6f4] text-[15px] leading-[18px] font-normal transition-colors cursor-pointer"
          onClick={() => {
            setActiveAddMenu(null);
            setModalState({
              isOpen: true,
              action: "ADD_FOLDER",
              nodeId: activeAddMenu,
              initialValue: "",
            });
          }}
        >
          <div className="w-5 h-5 flex items-center justify-center mr-2 text-[#7d7a75] dark:text-[#a19e99] shrink-0">
            <span className="material-symbols-outlined text-[16px] leading-none select-none">
              folder
            </span>
          </div>
          <span>New Folder</span>
        </button>
      </div>
    );
  };

  const renderNewWorkspacePopover = () => {
    if (!showNewWorkspaceModal) return null;

    return (
      <div
        className="fixed bg-[#ffffff] dark:bg-[var(--color-dark-sidebar)] rounded-lg shadow-xl border border-gray-200 dark:border-[var(--color-dark-border)] p-4 z-[200] font-sans"
        style={{
          top: newWorkspacePos.top,
          left: newWorkspacePos.left,
          width: "18rem",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-2">
          <label className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
            New Workspace
          </label>
        </div>
        <input
          type="text"
          placeholder="Workspace Name"
          value={newWorkspaceName}
          disabled={isCreatingWorkspace}
          onChange={(e) => setNewWorkspaceName(e.target.value)}
          className="w-full bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-md px-3 py-2 text-sm outline-none focus:border-blue-500 dark:focus:border-blue-500 focus:bg-white dark:focus:bg-[#2A2A2A] transition-colors mb-4 text-black dark:text-white placeholder:text-gray-400 dark:placeholder:text-gray-500 disabled:opacity-50 disabled:cursor-not-allowed"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.stopPropagation();
              handleCreateWorkspace(e);
            }
          }}
        />
        <div className="flex justify-end gap-2">
          <button
            onClick={() => setShowNewWorkspaceModal(false)}
            disabled={isCreatingWorkspace}
            className="px-3 py-1.5 text-sm text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 dark:hover:text-gray-200 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleCreateWorkspace}
            disabled={!newWorkspaceName.trim() || isCreatingWorkspace}
            className="px-3 py-1.5 text-sm bg-black dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 min-w-[75px] cursor-pointer"
          >
            {isCreatingWorkspace ? (
              <>
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={14}
                  className="animate-spin shrink-0"
                />
                <span>Creating...</span>
              </>
            ) : (
              "Create"
            )}
          </button>
        </div>
      </div>
    );
  };

  const filterTree = (nodes, query) => {
    if (!query) return nodes;
    const lowerQuery = query.toLowerCase();

    return nodes
      .map((node) => {
        let matchedChildren = [];
        if (node.children) {
          matchedChildren = filterTree(node.children, query);
        }

        const isMatch = node.name.toLowerCase().includes(lowerQuery);

        if (isMatch || matchedChildren.length > 0) {
          return {
            ...node,
            children:
              matchedChildren.length > 0
                ? matchedChildren
                : isMatch
                  ? node.children
                  : [],
          };
        }
        return null;
      })
      .filter(Boolean);
  };

  const renderTree = (
    nodes,
    level = 0,
    expansionState = expandedFolders,
    onToggle = toggleFolder,
  ) => {
    return nodes.map((node) => {
      // Clear visual indentation hierarchy per level
      const paddingLeft = `${10 + level * 14}px`;
      const isExpanded = debouncedSearchQuery ? true : expansionState[node.id];
      const isAgentNode = isAgentWorkspace(node);

      if (node.type === "page") {
        return (
          <div
            key={node.id}
            className={`group w-full relative ${activeMenu === node.id ? "z-50" : "z-auto"}`}
          >
            <NavLink
              to={node.path}
              className={({ isActive }) =>
                isAgentNode
                  ? `group/row relative flex items-center w-full h-[30px] pr-8 text-[15px] leading-[18px] rounded-[6px] mb-[1px] transition-all duration-150 text-[#a3a09b] dark:text-[#77746f] hover:text-[#a3a09b] dark:hover:text-[#77746f] ${
                      isActive
                        ? "bg-black/[0.02] dark:bg-white/[0.03]"
                        : "hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                    }`
                  : `group/row relative flex items-center w-full h-[30px] pr-8 text-[15px] leading-[18px] rounded-[6px] mb-[1px] transition-all duration-150 ${
                      isActive
                        ? "bg-black/[0.031] dark:bg-white/[0.055] text-[#181817] dark:text-[#f7f6f4] font-medium"
                        : "text-[#383734] dark:text-[#c7c5c0] hover:text-[#181817] dark:hover:text-[#f7f6f4] hover:bg-black/[0.031] dark:hover:bg-white/[0.055]"
                    }`
              }
              style={{ paddingLeft }}
            >
              <div className="flex items-center gap-2 overflow-hidden w-full">
                <div
                  className={`w-[18px] h-[18px] flex items-center justify-center shrink-0 ${isAgentNode ? "text-current" : "text-[#6e6b66] dark:text-[#9A958E]"}`}
                >
                  <PageIcon
                    size={18}
                    className="shrink-0 text-current select-none"
                  />
                </div>
                <span className="truncate leading-[18px]">{node.name}</span>
              </div>
            </NavLink>
            <button
              onClick={(e) => handleMenuClick(e, node.id)}
              className={`absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/20 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 ${activeMenu === node.id ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100"} transition-opacity`}
              aria-label={`More options for ${node.name}`}
            >
              <span className="material-symbols-rounded text-[20px] leading-none select-none">
                more_horiz
              </span>
            </button>
          </div>
        );
      }

      return (
        <div
          key={node.id}
          className={`w-full relative ${activeMenu === node.id ? "z-50" : "z-auto"}`}
        >
          {(() => {
            return (
              <div
                className={`group flex items-center justify-between w-full h-[30px] pr-1.5 text-[15px] leading-[18px] font-normal rounded-[6px] mb-[1px] transition-all duration-150 cursor-pointer ${
                  isAgentNode
                    ? "text-[#a3a09b] dark:text-[#77746f] hover:text-[#a3a09b] dark:hover:text-[#77746f] hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                    : "text-[#383734] dark:text-[#c7c5c0] hover:text-[#181817] dark:hover:text-[#f7f6f4] hover:bg-black/[0.031] dark:hover:bg-white/[0.055]"
                }`}
                style={{ paddingLeft }}
                onClick={() => onToggle(node.id)}
              >
                <div className="flex items-center gap-2 overflow-hidden min-w-0 flex-1">
                  <div
                    className={`w-[18px] h-[18px] flex items-center justify-center shrink-0 ${isAgentNode ? "text-current" : "text-gray-500 dark:text-[#9e9b95]"}`}
                  >
                    {node.type === "workspace" ? (
                      isAgentWorkspace(node) ? (
                        <KagzIcon
                          size={17}
                          className="shrink-0 text-current select-none"
                        />
                      ) : (
                        <WorkspaceIcon
                          size={17}
                          className="shrink-0 text-current select-none"
                        />
                      )
                    ) : isExpanded ? (
                      <span
                        className={`material-symbols-outlined text-[15px] leading-none select-none ${isAgentNode ? "text-current" : "text-gray-600 dark:text-gray-300"}`}
                      >
                        folder_open
                      </span>
                    ) : (
                      <span
                        className={`material-symbols-outlined text-[15px] leading-none select-none ${isAgentNode ? "text-current" : "text-gray-500 dark:text-gray-400"}`}
                      >
                        folder
                      </span>
                    )}
                  </div>
                  <span className="truncate select-none leading-[18px]">
                    {node.name}
                  </span>
                  <ChevronRightIcon
                    size={13}
                    className={`select-none transition-transform duration-200 opacity-70 md:opacity-0 md:group-hover:opacity-70 ${isAgentNode ? "text-current" : "text-gray-500"} ${isExpanded ? "rotate-90 !opacity-70" : ""} shrink-0`}
                  />
                </div>
                <div className="flex items-center gap-0.5">
                  {!isAgentWorkspace(node) && (
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        setAddMenuPos(
                          clampMenuPosition(
                            rect.bottom + 5,
                            rect.left - 50,
                            180,
                            96,
                          ),
                        );
                        setActiveAddMenu(
                          activeAddMenu === node.id ? null : node.id,
                        );
                        setActiveMenu(null);
                      }}
                      className={`w-6 h-6 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/20 text-[#77736d] dark:text-[#b8b5af] hover:text-[#2c2a27] dark:hover:text-white shrink-0 ${activeAddMenu === node.id ? "opacity-100" : "opacity-0 group-hover:opacity-100"} transition-opacity`}
                      title="Add..."
                    >
                      <PlusIcon size={12.5} className="select-none" />
                    </button>
                  )}
                  <button
                    onClick={(e) => handleMenuClick(e, node.id)}
                    className={`w-6 h-6 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/20 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 shrink-0 ${activeMenu === node.id ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100"} transition-opacity`}
                    title="More Options"
                  >
                    <span className="material-symbols-rounded text-[20px] leading-none select-none">
                      more_horiz
                    </span>
                  </button>
                </div>
              </div>
            );
          })()}

          {node.children && (
            <div
              className={`grid transition-all duration-300 ease-in-out ${isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <div className="overflow-hidden w-full flex flex-col">
                {renderTree(node.children, level + 1, expansionState, onToggle)}
              </div>
            </div>
          )}
        </div>
      );
    });
  };

  const handleMouseDown = (e) => {
    e.preventDefault();
    isResizing.current = true;
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
    document.body.classList.add("cursor-col-resize", "select-none");
    resizeCleanupRef.current = () => {
      isResizing.current = false;
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.classList.remove("cursor-col-resize", "select-none");
      resizeCleanupRef.current = null;
    };
  };

  const handleMouseMove = (e) => {
    if (!isResizing.current) return;
    const newWidth = e.clientX;
    if (newWidth > 200 && newWidth < 600) {
      setSidebarWidth(newWidth);
    }
  };

  const handleMouseUp = () => {
    resizeCleanupRef.current?.();
  };

  const handleCreateRootPage = () => {
    navigate("/dashboard/page/new");
  };

  const handleStartNewChat = () => {
    if (setIsMobileSidebarOpen) setIsMobileSidebarOpen(false);
    startTransition(() => {
      clearChat();
      navigate("/dashboard/chat");
    });
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        aria-hidden={!isMobileSidebarOpen}
        className={`fixed inset-0 bg-black/45 z-[99] md:hidden transition-opacity duration-[260ms] ease-out ${
          isMobileSidebarOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        onClick={() => setIsMobileSidebarOpen(false)}
      />

      <div
        onMouseEnter={openSidebarPeek}
        onMouseLeave={scheduleSidebarPeekClose}
        onClick={pinSidebarFromPeek}
        className={`h-[100dvh] flex flex-col border-r border-black/[0.06] dark:border-white/[0.07] font-sans shrink-0 transition-transform duration-[160ms] ease-out will-change-transform bg-[#f9f8f7] dark:bg-[#202020] ${
          isMobileSidebarOpen
            ? "fixed inset-y-0 left-0 z-[100] w-full max-w-none translate-x-0 md:relative md:inset-auto md:z-40 md:w-auto md:max-w-none md:shadow-none"
            : isSidebarPeeking
              ? "fixed inset-y-0 left-0 z-[95] w-full max-w-none -translate-x-full pointer-events-none md:w-auto md:max-w-none md:translate-x-0 md:pointer-events-auto shadow-lg"
              : "fixed inset-y-0 left-0 z-[100] w-full max-w-none -translate-x-full pointer-events-none md:relative md:inset-auto md:z-40 md:w-auto md:max-w-none md:translate-x-0 md:pointer-events-auto"
        }`}
        style={{
          width:
            typeof window !== "undefined" && window.innerWidth < 768
              ? undefined
              : sidebarWidth,
        }}
      >
        {/* Resizer Handle (Desktop only) */}
        <div
          onMouseDown={(e) => {
            pinSidebarFromPeek();
            handleMouseDown(e);
          }}
          className="absolute top-0 right-[-4px] w-[8px] h-full cursor-col-resize z-50 hover:bg-gray-300/50 transition-colors hidden md:block"
        />
        {/* Top Header, Search Bar & Quick Actions */}
        <div className="px-3 pt-[calc(12px+env(safe-area-inset-top))] md:pt-3 flex flex-col gap-2.5 shrink-0">
          {/* Top Controls Row */}
          <div className="flex items-center justify-between">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (isMobileSidebarOpen) {
                  setIsMobileSidebarOpen(false);
                } else {
                  clearPeekCloseTimer();
                  suppressSidebarPeek();
                  setIsCollapsed(true);
                }
              }}
              className="w-7 h-7 flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#555450] hover:text-[#181817] dark:text-[#e5e4e2] dark:hover:text-white transition-colors cursor-pointer"
              title="Close sidebar"
              aria-label="Close sidebar"
            >
              <SidebarToggleIcon
                isOpen={true}
                size={20}
                className="shrink-0 select-none"
              />
            </button>
            <div className="flex items-center gap-0.5 relative">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsNewMenuOpen((prev) => !prev);
                }}
                className={`w-7 h-7 flex items-center justify-center rounded transition-colors cursor-pointer ${
                  isNewMenuOpen
                    ? "bg-black/10 dark:bg-white/15 text-black dark:text-white"
                    : "hover:bg-black/5 dark:hover:bg-white/10 text-gray-500 hover:text-black dark:text-gray-400 dark:hover:text-white"
                }`}
                title="New"
                aria-label="New"
              >
                <NewChatIcon className="w-[17px] h-[17px] select-none leading-none" />
              </button>

              {isNewMenuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-full mt-1.5 w-44 bg-white dark:bg-[#1e1e1e] border border-black/[0.08] dark:border-[#333333] shadow-xl rounded-[12px] p-1.5 z-50 flex flex-col font-sans animate-in fade-in zoom-in-95 duration-100"
                >
                  <button
                    onClick={() => {
                      setIsNewMenuOpen(false);
                      handleCreateRootPage();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-[14.5px] font-medium text-gray-950 dark:text-gray-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer text-left"
                  >
                    <PageIcon
                      size={18}
                      className="text-[#6e6b66] dark:text-[#9A958E] shrink-0 select-none"
                    />
                    <span>Page</span>
                  </button>
                  <button
                    onClick={() => {
                      setIsNewMenuOpen(false);
                      handleStartNewChat();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[8px] text-[14.5px] font-medium text-gray-950 dark:text-gray-100 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer text-left"
                  >
                    <ChatBubbleIcon className="w-[18px] h-[18px] text-[#6e6b66] dark:text-[#9A958E] shrink-0 select-none" />
                    <span>Chat</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Search or Ask Bar */}
          <button
            onClick={() => setIsSearchActive(true)}
            className="w-full h-8 flex items-center justify-between rounded-[8px] border border-[var(--c-border)] bg-transparent hover:bg-[var(--ca-hover)] transition-[background,border] duration-20 ease-in text-left group cursor-pointer"
            style={{ paddingLeft: "8px", paddingRight: "6px" }}
          >
            <span className="text-[15px] leading-[18px] text-[#555450] dark:text-[#aba8a2] group-hover:text-[#181817] dark:group-hover:text-[#f7f6f4] font-normal select-none">
              Search or ask
            </span>
            <kbd className="text-[12px] font-sans font-medium text-[#555450] dark:text-[#aba8a2] bg-transparent border border-[var(--c-border)] rounded px-1.5 py-0.5 leading-none select-none">
              ⌘K
            </kbd>
          </button>

          {/* Animated Quick Actions Bar (3 pills: Home, Chat, Tasks) */}
          <div
            style={{ contain: "layout style" }}
            className="flex items-center justify-start gap-1.5 pb-1"
          >
            {topNavItems.map((item) => {
              const renderPill = (isActive) => (
                <div
                  style={{ width: isActive ? 106 : 46 }}
                  className={`flex items-center h-[30px] rounded-full overflow-hidden transform-gpu transition-[width,background-color,color] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive
                      ? "bg-black/[0.07] dark:bg-white/[0.12] text-[#181817] dark:text-[#f7f6f4] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                      : "bg-black/[0.035] dark:bg-white/[0.05] text-[#605d57] hover:text-[#181817] dark:text-[#a09d96] dark:hover:text-[#f7f6f4] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
                  }`}
                >
                  <div className="w-[46px] h-[30px] shrink-0 flex items-center justify-center">
                    <item.icon />
                  </div>
                  <span
                    className={`text-[13.5px] font-medium whitespace-nowrap leading-none select-none pr-3 -ml-1.5 transition-opacity ease-out ${
                      isActive
                        ? "opacity-100 duration-[320ms] delay-75 pointer-events-auto"
                        : "opacity-0 duration-150 pointer-events-none"
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              );

              if (item.id === "chat") {
                const isChatActive =
                  isRightChatOpen || location.pathname === "/dashboard/chat";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      const isMobileScreen =
                        typeof window !== "undefined" &&
                        window.innerWidth < 768;
                      if (isMobileScreen) {
                        if (setIsMobileSidebarOpen)
                          setIsMobileSidebarOpen(false);
                        navigate("/dashboard/chat");
                      } else {
                        if (!isRightChatOpen && chatStartupMode === "fresh") {
                          clearChat();
                        }
                        setIsRightChatOpen((prev) => !prev);
                      }
                    }}
                    className="block shrink-0 cursor-pointer outline-none"
                  >
                    {renderPill(isChatActive)}
                  </button>
                );
              }

              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  className="block shrink-0 outline-none"
                >
                  {({ isActive: routerIsActive }) => {
                    const isActive =
                      item.id === "home" ? isHomeActive() : routerIsActive;
                    return renderPill(isActive && !isSearchActive);
                  }}
                </NavLink>
              );
            })}
          </div>
        </div>

        {/* Tree Navigation */}
        <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar px-2 py-2 min-h-0">
          {/* Recent Section */}
          <div className="flex flex-col mb-2 shrink-0">
            <div className="group flex items-center justify-between w-full pt-1.5 px-1.5 pb-0.5 shrink-0">
              <div
                onClick={() => toggleFolder("recent-section")}
                className="flex items-center gap-1 select-none cursor-pointer px-1 py-0.5 rounded text-[#787672] dark:text-[#888580] hover:text-[#181817] dark:hover:text-[#f7f6f4] transition-colors"
              >
                <span className="text-[12px] leading-[16px] font-normal select-none">
                  Recents
                </span>
                <ChevronRightIcon
                  size={11}
                  className={`select-none shrink-0 transition-transform duration-200 text-gray-400 opacity-60 md:opacity-0 md:group-hover:opacity-60 ${debouncedSearchQuery || expandedFolders["recent-section"] ? "rotate-90" : ""}`}
                />
              </div>
            </div>
            <div
              className={`grid transition-all duration-300 ease-in-out ${debouncedSearchQuery || expandedFolders["recent-section"] ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <div className="overflow-hidden w-full flex flex-col pt-0.5 pb-0.5">
                <button
                  onClick={handleCreateRootPage}
                  className="group flex items-center gap-2 w-full h-[30px] px-2 mb-[1px] text-[15px] leading-[18px] font-normal text-[#383734] dark:text-[#c7c5c0] hover:text-[#181817] dark:hover:text-[#f7f6f4] hover:bg-black/[0.031] dark:hover:bg-white/[0.055] rounded-[6px] transition-all duration-150 bg-transparent border-none outline-none cursor-pointer shrink-0"
                >
                  <div className="w-[18px] h-[18px] flex items-center justify-center shrink-0 text-[#77736d] dark:text-[#b8b5af] group-hover:text-black dark:group-hover:text-white transition-colors">
                    <PlusIcon size={13} className="select-none" />
                  </div>
                  <span>New Page</span>
                </button>

                <div className="w-full flex flex-col max-h-[124px] overflow-y-auto custom-scrollbar overscroll-contain">
                  {sectionStates["recent-section"]?.isLoading ? (
                    <>
                      <SidebarSkeletonItem />
                      <SidebarSkeletonItem />
                      <SidebarSkeletonItem />
                    </>
                  ) : sectionStates["recent-section"]?.isError ? (
                    <SectionErrorState
                      message="Failed to load recents"
                      onRetry={() => loadRecentSection(true)}
                    />
                  ) : (
                    filterTree(mockRecent, debouncedSearchQuery).map(
                      (recent) => (
                        <div
                          key={recent.id}
                          className={`group w-full relative ${activeMenu === recent.id ? "z-50" : "z-auto"}`}
                        >
                          <NavLink
                            to={recent.path}
                            className={({ isActive }) =>
                              `group/row relative flex items-center w-full h-[30px] px-2 pr-8 text-[15px] leading-[18px] rounded-[6px] mb-[1px] transition-all duration-150 ${
                                isActive
                                  ? "bg-black/[0.031] dark:bg-white/[0.055] text-[#181817] dark:text-[#f7f6f4] font-medium"
                                  : "text-[#383734] dark:text-[#c7c5c0] hover:text-[#181817] dark:hover:text-[#f7f6f4] hover:bg-black/[0.031] dark:hover:bg-white/[0.055]"
                              }`
                            }
                          >
                            <div className="flex items-center gap-2 overflow-hidden w-full">
                              <div className="w-[18px] h-[18px] flex items-center justify-center shrink-0 text-[#6e6b66] dark:text-[#9A958E]">
                                <PageIcon
                                  size={18}
                                  className="shrink-0 text-current select-none"
                                />
                              </div>
                              <span className="truncate leading-[18px]">
                                {recent.name}
                              </span>
                            </div>
                          </NavLink>
                          <button
                            onClick={(e) => handleMenuClick(e, recent.id)}
                            className={`absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/20 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 ${activeMenu === recent.id ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100"} transition-opacity`}
                            aria-label={`More options for ${recent.name}`}
                          >
                            <span className="material-symbols-rounded text-[20px] leading-none select-none">
                              more_horiz
                            </span>
                          </button>
                        </div>
                      ),
                    )
                  )}
                  {sectionStates["recent-section"]?.isSuccess &&
                    mockRecent.length === 0 && (
                      <div className="px-3 py-2 text-[13px] text-gray-500 dark:text-gray-400">
                        No recent pages
                      </div>
                    )}
                </div>
              </div>
            </div>
          </div>

          {/* Workspaces Section */}
          <div className="flex flex-col mb-2 shrink-0">
            <div className="group flex items-center justify-between w-full pt-1.5 px-1.5 pb-0.5 shrink-0">
              <div
                className="flex items-center gap-1 select-none cursor-pointer px-1 py-0.5 rounded text-[#787672] dark:text-[#888580] hover:text-[#181817] dark:hover:text-[#f7f6f4] transition-colors"
                onClick={() => toggleFolder("workspaces-section")}
              >
                <span className="text-[12px] leading-[16px] font-normal select-none">
                  Workspaces
                </span>
                <ChevronRightIcon
                  size={11}
                  className={`select-none shrink-0 transition-transform duration-200 text-gray-400 opacity-60 md:opacity-0 md:group-hover:opacity-60 ${debouncedSearchQuery || expandedFolders["workspaces-section"] ? "rotate-90" : ""}`}
                />
              </div>
              <button
                className="w-5 h-5 flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 transition-colors text-[#77736d] dark:text-[#b8b5af] hover:text-[#2c2a27] dark:hover:text-white opacity-0 group-hover:opacity-100"
                title="Create new workspace"
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  setNewWorkspacePos(
                    clampMenuPosition(rect.bottom + 8, rect.left, 288, 150),
                  );
                  setShowNewWorkspaceModal(true);
                }}
              >
                <PlusIcon size={12.5} className="select-none" />
              </button>
            </div>
            <div
              className={`grid transition-all duration-300 ease-in-out ${
                debouncedSearchQuery || expandedFolders["workspaces-section"]
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden w-full flex flex-col pt-0.5 pb-1">
                {sectionStates["workspaces-section"]?.isLoading ? (
                  <>
                    <SidebarSkeletonItem />
                    <SidebarSkeletonItem />
                    <SidebarSkeletonItem />
                    <SidebarSkeletonItem />
                  </>
                ) : sectionStates["workspaces-section"]?.isError ? (
                  <SectionErrorState
                    message="Failed to load workspaces"
                    onRetry={() => loadWorkspacesSection(true)}
                  />
                ) : (
                  renderTree(filterTree(mockTree, debouncedSearchQuery))
                )}
                {sectionStates["workspaces-section"]?.isSuccess &&
                  mockTree.length === 0 && (
                    <div className="px-3 py-2 text-[13px] text-gray-500 dark:text-gray-400">
                      No workspaces yet
                    </div>
                  )}
              </div>
            </div>
          </div>

          {/* Favorites Section */}
          <div className="flex flex-col mb-2 shrink-0">
            <div className="group flex items-center justify-between w-full pt-1.5 px-1.5 pb-0.5 shrink-0">
              <div
                onClick={() => toggleFolder("favorites-section")}
                className="flex items-center gap-1 select-none cursor-pointer px-1 py-0.5 rounded text-[#787672] dark:text-[#888580] hover:text-[#181817] dark:hover:text-[#f7f6f4] transition-colors"
              >
                <span className="text-[12px] leading-[16px] font-normal select-none">
                  Favorites
                </span>
                <ChevronRightIcon
                  size={11}
                  className={`select-none shrink-0 transition-transform duration-200 text-gray-400 opacity-60 md:opacity-0 md:group-hover:opacity-60 ${debouncedSearchQuery || expandedFolders["favorites-section"] ? "rotate-90" : ""}`}
                />
              </div>
            </div>
            <div
              className={`grid transition-all duration-300 ease-in-out ${debouncedSearchQuery || expandedFolders["favorites-section"] ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
            >
              <div className="overflow-hidden w-full flex flex-col pt-0.5 pb-0.5">
                {sectionStates["favorites-section"]?.isLoading ? (
                  <>
                    <SidebarSkeletonItem />
                    <SidebarSkeletonItem />
                  </>
                ) : sectionStates["favorites-section"]?.isError ? (
                  <SectionErrorState
                    message="Failed to load favorites"
                    onRetry={() => loadFavoritesSection(true)}
                  />
                ) : (
                  renderTree(
                    filterTree(mockFavorites, debouncedSearchQuery),
                    0,
                    expandedFavoriteFolders,
                    toggleFavoriteFolder,
                  )
                )}
                {sectionStates["favorites-section"]?.isSuccess &&
                  mockFavorites.length === 0 && (
                    <div className="px-3 py-2 text-[13px] text-gray-500 dark:text-gray-400">
                      No favorites yet
                    </div>
                  )}
              </div>
            </div>
          </div>

          {/* Chat History Section */}
          <div
            className={`flex flex-col mb-2 transition-all ${
              debouncedSearchQuery || expandedFolders["chat-history-section"]
                ? "flex-1 min-h-[120px]"
                : "shrink-0"
            }`}
          >
            <div className="group flex items-center justify-between w-full pt-1.5 px-1.5 pb-0.5 shrink-0">
              <div
                onClick={() => toggleFolder("chat-history-section")}
                className="flex items-center gap-1 select-none cursor-pointer px-1 py-0.5 rounded text-[#787672] dark:text-[#888580] hover:text-[#181817] dark:hover:text-[#f7f6f4] transition-colors"
              >
                <span className="text-[12px] leading-[16px] font-normal select-none">
                  Chat History
                </span>
                <ChevronRightIcon
                  size={11}
                  className={`select-none shrink-0 transition-transform duration-200 text-gray-400 opacity-60 md:opacity-0 md:group-hover:opacity-60 ${debouncedSearchQuery || expandedFolders["chat-history-section"] ? "rotate-90" : ""}`}
                />
              </div>
              <button
                className="w-5 h-5 flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 transition-colors text-[#787672] dark:text-[#9A958E] hover:text-[#181817] dark:hover:text-[#EDEDED] opacity-0 group-hover:opacity-100"
                title="New Chat"
                onClick={(e) => {
                  e.stopPropagation();
                  handleStartNewChat();
                }}
              >
                <NewChatIcon className="w-[17px] h-[17px] select-none leading-none" />
              </button>
            </div>
            <div
              className={`grid transition-all duration-300 ease-in-out ${
                debouncedSearchQuery || expandedFolders["chat-history-section"]
                  ? "grid-rows-[1fr] opacity-100 flex-1 min-h-0"
                  : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <div className="overflow-hidden w-full h-full flex flex-col pt-0.5 pb-1 min-h-0">
                <button
                  onClick={handleStartNewChat}
                  className="group flex items-center gap-2 w-full h-[30px] px-2 mb-[1px] text-[15px] leading-[18px] font-normal text-[#383734] dark:text-[#c7c5c0] hover:text-[#181817] dark:hover:text-[#f7f6f4] hover:bg-black/[0.031] dark:hover:bg-white/[0.055] rounded-[6px] transition-all duration-150 bg-transparent border-none outline-none cursor-pointer shrink-0"
                >
                  <div className="w-[18px] h-[18px] flex items-center justify-center shrink-0 text-[#6e6b66] dark:text-[#9A958E] group-hover:text-[#181817] dark:group-hover:text-[#EDEDED] transition-colors">
                    <NewChatIcon className="w-[17px] h-[17px] leading-none select-none" />
                  </div>
                  <span>New Chat</span>
                </button>

                <div className="w-full flex flex-col flex-1 min-h-0 overflow-y-auto custom-scrollbar overscroll-contain">
                  {sectionStates["chat-history-section"]?.isLoading ? (
                    <>
                      <SidebarSkeletonItem />
                      <SidebarSkeletonItem />
                      <SidebarSkeletonItem />
                    </>
                  ) : sectionStates["chat-history-section"]?.isError ? (
                    <SectionErrorState
                      message="Failed to load chat history"
                      onRetry={() => loadChatHistorySection(true)}
                    />
                  ) : (
                    chatSessions.map((session) => (
                      <div
                        key={session.sessionId}
                        className={`group w-full relative ${activeMenu === session.sessionId ? "z-50" : "z-auto"}`}
                      >
                        {(() => {
                          const isChatActive = sessionId === session.sessionId;
                          return (
                            <>
                              <div
                                className={`relative flex items-center w-full h-[30px] px-2 pr-8 text-[15px] leading-[18px] rounded-[6px] mb-[1px] transition-all duration-150 cursor-pointer ${
                                  isChatActive
                                    ? "bg-black/[0.031] dark:bg-white/[0.055] text-[#181817] dark:text-[#f7f6f4] font-medium"
                                    : "text-[#383734] dark:text-[#c7c5c0] hover:text-[#181817] dark:hover:text-[#f7f6f4] hover:bg-black/[0.031] dark:hover:bg-white/[0.055]"
                                }`}
                                onClick={() => {
                                  if (setIsMobileSidebarOpen)
                                    setIsMobileSidebarOpen(false);
                                  startTransition(() => {
                                    loadSession(session.sessionId);
                                    navigate("/dashboard/chat");
                                  });
                                }}
                              >
                                <div className="flex items-center gap-2 overflow-hidden w-full">
                                  <div className="w-[18px] h-[18px] flex items-center justify-center shrink-0 text-[#6e6b66] dark:text-[#9A958E]">
                                    <ChatBubbleIcon className="w-[17px] h-[17px] leading-none text-current select-none" />
                                  </div>
                                  <span className="truncate leading-[18px]">
                                    {session.title || "Untitled Chat"}
                                  </span>
                                </div>
                              </div>
                              <button
                                onClick={(e) =>
                                  handleMenuClick(e, session.sessionId)
                                }
                                className={`absolute right-1 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded hover:bg-black/10 dark:hover:bg-white/20 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 shrink-0 ${activeMenu === session.sessionId ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100"} transition-opacity`}
                                aria-label={`More options for ${session.title || "chat"}`}
                              >
                                <span className="material-symbols-rounded text-[20px] leading-none select-none">
                                  more_horiz
                                </span>
                              </button>
                            </>
                          );
                        })()}
                      </div>
                    ))
                  )}
                  {chatSessions.length === 0 && (
                    <div className="px-8 py-2 text-[13px] text-gray-500 dark:text-gray-400">
                      No recent chats
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="h-11 px-2.5 flex items-center border-t border-black/[0.06] dark:border-white/[0.07] justify-between shrink-0">
          <div
            onClick={(e) => {
              e.stopPropagation();
              startTransition(() => {
                setShowSettingsCard(true);
              });
            }}
            className="flex items-center gap-2 overflow-hidden cursor-pointer hover:bg-black/[0.031] dark:hover:bg-white/[0.055] py-1 px-1.5 rounded-[6px] transition-colors min-w-0"
          >
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt="User"
                className="w-[22px] h-[22px] rounded-[5px] object-cover shrink-0"
              />
            ) : (
              <div className="w-[22px] h-[22px] rounded-[5px] bg-[#2e2e2e] dark:bg-[#2b2b2b] flex items-center justify-center text-gray-200 dark:text-gray-100 font-semibold text-[12px] shrink-0 select-none">
                {(user?.username || user?.name || "M").charAt(0).toUpperCase()}
              </div>
            )}
            <span className="text-[14.5px] font-medium text-gray-950 dark:text-[#e8e6e1] truncate max-w-[140px]">
              {user?.username || user?.name || "User"}
            </span>
            <span className="material-symbols-outlined text-[15px] leading-none text-gray-400 dark:text-[#888580] shrink-0 select-none">
              expand_more
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                clearPeekCloseTimer();
                suppressSidebarPeek();
                setIsCollapsed(true);
              }}
              className="w-6 h-6 flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 text-gray-400 hover:text-gray-700 dark:text-[#7d7a75] dark:hover:text-gray-200 transition-colors shrink-0"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <span className="material-symbols-outlined text-[18px] leading-none select-none">
                chevron_left
              </span>
            </button>
          </div>
        </div>

        {/* Global floating menu */}
        {renderMenuDropdown()}

        {/* New Workspace Popover */}
        {renderNewWorkspacePopover()}

        {/* Add Page/Folder Dropdown */}
        {renderAddMenuDropdown()}

        {/* Settings Card Modal (lazy-loaded on click) */}
        {showSettingsCard && (
          <Suspense fallback={null}>
            <SettingsModal
              isOpen={showSettingsCard}
              onClose={() => setShowSettingsCard(false)}
              isSettingsMobile={isSettingsMobile}
              fontSize={fontSize}
              setFontSize={setFontSize}
              fontFamily={fontFamily}
              setFontFamily={setFontFamily}
              extraContrast={extraContrast}
              setExtraContrast={setExtraContrast}
              spellCheck={spellCheck}
              setSpellCheck={setSpellCheck}
            />
          </Suspense>
        )}

        {/* Action Modal (Rename, Delete, Add Folder/Page) */}
        <ActionModal
          isOpen={modalState.isOpen}
          onClose={() => {
            setModalState({ ...modalState, isOpen: false });
            setCreatePageLocation(null);
            setCreatePagePath([]);
          }}
          title={
            modalState.action === "DELETE"
              ? "Delete Item"
              : modalState.action === "RENAME"
                ? "Rename Item"
                : modalState.action === "ADD_FOLDER"
                  ? "New Folder"
                  : "New Page"
          }
          type={modalState.action === "DELETE" ? "confirm" : "input"}
          initialValue={modalState.initialValue}
          onConfirm={handleModalConfirm}
          confirmText={
            modalState.action === "DELETE"
              ? "Delete"
              : modalState.action === "RENAME"
                ? "Rename"
                : "Create"
          }
          cancelText="Cancel"
          isDanger={modalState.action === "DELETE"}
          showPageTypeSelector={modalState.action === "ADD_PAGE"}
          locationSelector={
            modalState.action === "ADD_PAGE" && !modalState.nodeId ? (
              <LocationDropdown
                treeData={mockTree}
                selectedLocation={createPageLocation}
                selectedPath={createPagePath}
                onSelectLocation={(node, path) => {
                  setCreatePageLocation(node);
                  setCreatePagePath(path);
                }}
                selectableTypes={["workspace", "folder"]}
              />
            ) : null
          }
          confirmDisabled={
            modalState.action === "ADD_PAGE" &&
            !modalState.nodeId &&
            !createPageLocation
          }
          placeholder={
            modalState.action === "ADD_FOLDER"
              ? "Folder Name"
              : modalState.action === "ADD_PAGE"
                ? "Page Name"
                : "Name"
          }
          description={
            modalState.action === "DELETE"
              ? "Are you sure you want to delete this item? This action cannot be undone."
              : ""
          }
        />
        <SearchPalette
          isOpen={isSearchActive}
          onClose={() => {
            setIsSearchActive(false);
          }}
          recentPages={mockRecent}
        />
      </div>
    </>
  );
};

export default Sidebar;
