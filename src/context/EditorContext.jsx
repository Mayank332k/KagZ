import { createContext, useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { workspacesAPI, foldersAPI, pagesAPI, invalidateCache } from '../services/api';
import { isAgentWorkspace } from '../utils/workspace';

export const EditorContext = createContext();

export const EditorProvider = ({ children }) => {
  const [isPageOpen, setIsPageOpen] = useState(false);
  const [activePage, setActivePage] = useState(null); // { id, title, content }
  const appendContentRef = useRef(null);

  // Workspace tree (set by background fetch or Sidebar)
  const [workspaceTree, setWorkspaceTree] = useState([]);
  const [isWorkspacesLoading, setIsWorkspacesLoading] = useState(false);
  const [recentPages, setRecentPages] = useState([]);
  const [favoriteItems, setFavoriteItems] = useState([]);
  const inFlightWorkspacePromiseRef = useRef(null);

  // Currently selected save location
  const [selectedLocation, setSelectedLocation] = useState(null);
  // Full path to selected location e.g. ["DSA", "Trees", "Binary Tree"]
  const [selectedPath, setSelectedPath] = useState([]);
  
  // Mobile drawer sidebar state
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  // Desktop sidebar collapsed state
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  // Desktop hover-peek state: sidebar slides in on hover and hides on mouse leave
  const [isSidebarPeeking, setIsSidebarPeeking] = useState(false);
  const sidebarPeekSuppressedUntilRef = useRef(0);

  // Open the hover-peek sidebar. Suppressed briefly after an explicit close so
  // the "Open sidebar" icon that appears under the cursor doesn't instantly
  // re-open it.
  const peekSidebar = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    if (Date.now() < sidebarPeekSuppressedUntilRef.current) return;
    setIsSidebarPeeking(true);
  }, []);

  const suppressSidebarPeek = useCallback((duration = 700) => {
    sidebarPeekSuppressedUntilRef.current = Date.now() + duration;
    setIsSidebarPeeking(false);
  }, []);

  const toggleSidebar = useCallback(() => {
    setIsSidebarPeeking(false);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsMobileSidebarOpen((prev) => !prev);
    } else {
      setIsSidebarCollapsed((prev) => !prev);
    }
  }, []);

  // Trigger to refresh sidebar data
  const [refreshSidebarTrigger, setRefreshSidebarTrigger] = useState(0);
  const triggerSidebarRefresh = useCallback(() => {
    setRefreshSidebarTrigger(prev => prev + 1);
  }, []);

  // Background workspace loader - populates Workspace, Favorites, Recent, and Location Selector
  const loadWorkspaceData = useCallback(async (force = false) => {
    if (!force && workspaceTree.length > 0) {
      return { workspaceTree, recentPages, favoriteItems };
    }
    if (inFlightWorkspacePromiseRef.current) {
      return inFlightWorkspacePromiseRef.current;
    }

    setIsWorkspacesLoading(true);

    const promise = (async () => {
      try {
        const wsRes = await workspacesAPI.getAll();
        const workspaces = wsRes.data.workspaces || [];

        const treeNodes = await Promise.all(
          workspaces.map(async (ws) => {
            const systemWs = isAgentWorkspace(ws);
            const folderRes = await foldersAPI.getByWorkspace(ws._id, null);
            const folders = folderRes.data.folders || [];
            const pageRes = await pagesAPI.getByWorkspace(ws._id, null);
            const rootPages = pageRes.data.pages || [];

            const folderNodes = await Promise.all(
              folders.map(async (folder) => {
                const fpRes = await pagesAPI.getByWorkspace(ws._id, folder._id);
                const folderPages = fpRes.data.pages || [];
                return {
                  id: folder._id,
                  type: "folder",
                  name: folder.name,
                  path: `/dashboard/workspace/${ws._id}`,
                  isFavorite: folder.isFavorite,
                  workspaceId: ws._id,
                  isSystemWorkspace: systemWs,
                  children: folderPages.map((p) => ({
                    id: p._id,
                    type: "page",
                    name: p.title,
                    path: `/dashboard/page/${p._id}`,
                    isFavorite: p.isFavorite,
                    updatedAt: p.updatedAt,
                    isGlobal: false,
                    workspaceId: ws._id,
                    folderId: folder._id,
                    isSystemWorkspace: systemWs,
                  })),
                };
              }),
            );

            const allFolderPageIds = new Set();
            folderNodes.forEach((folder) => {
              folder.children.forEach((page) => allFolderPageIds.add(page.id));
            });
            const filteredRootPages = rootPages.filter(
              (p) => !allFolderPageIds.has(p._id),
            );

            const pageNodes = filteredRootPages.map((p) => ({
              id: p._id,
              type: "page",
              name: p.title,
              path: `/dashboard/page/${p._id}`,
              isFavorite: p.isFavorite,
              updatedAt: p.updatedAt,
              isGlobal: true,
              workspaceId: ws._id,
              folderId: null,
              isSystemWorkspace: systemWs,
            }));

            return {
              id: ws._id,
              type: "workspace",
              name: ws.name,
              isFavorite: ws.isFavorite,
              isSystem: Boolean(ws.isSystem),
              systemKey: ws.systemKey || null,
              isSystemWorkspace: systemWs,
              path: `/dashboard/workspace/${ws._id}`,
              children: [...folderNodes, ...pageNodes],
            };
          }),
        );

        // Derive Recent Pages and Favorites from Workspace tree without separate API calls
        const allPages = [];
        const favs = [];
        const traverse = (nodes) => {
          nodes.forEach((node) => {
            if (node.type === "page") {
              allPages.push(node);
            }
            if (node.isFavorite) {
              if (node.type === "workspace") {
                favs.push({ ...node, path: `/dashboard/workspace/${node.id}` });
              } else if (node.type === "folder") {
                favs.push({ ...node, path: `/dashboard/workspace/${node.workspaceId}` });
              } else {
                favs.push(node);
              }
            }
            if (node.children) traverse(node.children);
          });
        };
        traverse(treeNodes);

        allPages.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
        const recents = allPages.slice(0, 6);

        setWorkspaceTree(treeNodes);
        setRecentPages(recents);
        setFavoriteItems(favs);
        return { workspaceTree: treeNodes, recentPages: recents, favoriteItems: favs };
      } catch (err) {
        console.error("Background workspace fetch failed:", err);
        throw err;
      } finally {
        setIsWorkspacesLoading(false);
        inFlightWorkspacePromiseRef.current = null;
      }
    })();

    inFlightWorkspacePromiseRef.current = promise;
    return promise;
  }, [workspaceTree, recentPages, favoriteItems]);

  useEffect(() => {
    const handleWorkspacesRefresh = () => {
      invalidateCache('workspaces', 'folders', 'pages', 'sidebar');
      loadWorkspaceData(true).catch(() => {});
      triggerSidebarRefresh();
    };
    window.addEventListener('workspaces:refresh', handleWorkspacesRefresh);
    return () => window.removeEventListener('workspaces:refresh', handleWorkspacesRefresh);
  }, [loadWorkspaceData, triggerSidebarRefresh]);

  // Register a callback from the NoteEditor so chat can push content
  const registerAppendContent = useCallback((fn) => {
    appendContentRef.current = fn;
  }, []);

  const unregisterAppendContent = useCallback(() => {
    appendContentRef.current = null;
  }, []);

  const appendContent = useCallback((text) => {
    if (appendContentRef.current) {
      appendContentRef.current(text);
    }
  }, []);

  const contextValue = useMemo(
    () => ({
      isPageOpen,
      setIsPageOpen,
      activePage,
      setActivePage,
      appendContent,
      registerAppendContent,
      unregisterAppendContent,
      workspaceTree,
      setWorkspaceTree,
      isWorkspacesLoading,
      recentPages,
      favoriteItems,
      loadWorkspaceData,
      selectedLocation,
      setSelectedLocation,
      selectedPath,
      setSelectedPath,
      isMobileSidebarOpen,
      setIsMobileSidebarOpen,
      isSidebarCollapsed,
      setIsSidebarCollapsed,
      isSidebarPeeking,
      setIsSidebarPeeking,
      peekSidebar,
      suppressSidebarPeek,
      toggleSidebar,
      refreshSidebarTrigger,
      triggerSidebarRefresh,
    }),
    [
      isPageOpen,
      activePage,
      appendContent,
      registerAppendContent,
      unregisterAppendContent,
      workspaceTree,
      isWorkspacesLoading,
      recentPages,
      favoriteItems,
      loadWorkspaceData,
      selectedLocation,
      selectedPath,
      isMobileSidebarOpen,
      isSidebarCollapsed,
      isSidebarPeeking,
      peekSidebar,
      suppressSidebarPeek,
      toggleSidebar,
      refreshSidebarTrigger,
      triggerSidebarRefresh,
    ],
  );

  return (
    <EditorContext.Provider value={contextValue}>
      {children}
    </EditorContext.Provider>
  );
};
