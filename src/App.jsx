import { lazy, Suspense, useEffect } from 'react';
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './context/AuthContext';
import { ChatProvider } from './context/ChatContext';
import { EditorProvider } from './context/EditorContext';
import { ToastProvider } from './context/ToastContext';

import { ProtectedRoute } from './components/ProtectedRoute';
import MobileOverlay from './components/UI/MobileOverlay';
import ConnectingScreen from './components/UI/ConnectingScreen';

import { ThemeProvider, useTheme } from 'next-themes';

const loadLogin = () => import('./pages/Login/Login');
const loadDashboard = () => import('./pages/Dashboard/Dashboard');
const loadWorkspace = () => import('./pages/Workspace/Workspace');
const loadTasks = () => import('./pages/Tasks/Tasks');
const loadNoteEditor = () => import('./components/Editor/NoteEditor');
const loadAIChat = () => import('./components/Chat/AIChat');

const Login = lazy(loadLogin);
const Dashboard = lazy(loadDashboard);
const Workspace = lazy(loadWorkspace);
const Tasks = lazy(loadTasks);
const NoteEditor = lazy(loadNoteEditor);
const AIChat = lazy(loadAIChat);

// Preload dashboard and the user's likely first route in parallel with /auth/me
if (typeof window !== 'undefined' && localStorage.getItem('noema-token')) {
  loadDashboard();
  const mode = localStorage.getItem('noema-chat-startup-mode') || 'resume';
  const savedRoute = mode === 'resume' ? localStorage.getItem('noema-last-route') : '';
  if (savedRoute === '/dashboard/chat') {
    loadAIChat();
  } else if (savedRoute === '/dashboard/tasks') {
    loadTasks();
  } else {
    loadNoteEditor();
  }
}

const RouteLoader = () => <ConnectingScreen />;

const ContentLoader = () => (
  <div className="flex-1 w-full h-full flex items-center justify-center bg-[var(--c-surface)] text-neutral-400">
    <div className="w-5 h-5 border-2 border-black/10 dark:border-white/10 border-t-black/60 dark:border-t-white/60 rounded-full animate-spin" />
  </div>
);

const DashboardIndex = () => {
  const mode = localStorage.getItem('noema-chat-startup-mode') || 'resume';
  if (mode === 'resume') {
    const savedRoute = localStorage.getItem('noema-last-route');
    if (savedRoute && savedRoute.startsWith('/dashboard/') && savedRoute !== '/dashboard') {
      return <Navigate to={savedRoute} replace />;
    }
  }
  return <Navigate to="/dashboard/page/new" replace />;
};

const router = createBrowserRouter([
  {
    path: "/login",
    element: (
      <Suspense fallback={<RouteLoader />}>
        <Login />
      </Suspense>
    ),
  },
  {
    path: "/dashboard",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<RouteLoader />}>
          <Dashboard />
        </Suspense>
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <DashboardIndex />,
      },
      {
        path: "chat",
        element: (
          <Suspense fallback={<ContentLoader />}>
            <AIChat />
          </Suspense>
        ),
      },
      {
        path: "page/:pageId",
        element: (
          <Suspense fallback={<ContentLoader />}>
            <NoteEditor />
          </Suspense>
        ),
      },
      {
        path: "workspace/:workspaceId",
        element: <Navigate to="/dashboard/page/new" replace />,
      },
      {
        path: "tasks",
        element: (
          <Suspense fallback={<ContentLoader />}>
            <Tasks />
          </Suspense>
        ),
      },
    ],
  },
  { path: "/", element: <Navigate to="/dashboard/page/new" replace /> },
  { path: "*", element: <Navigate to="/dashboard/page/new" replace /> },
]);

function ThemeColorSync() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const color = resolvedTheme === 'light' ? '#ffffff' : '#191919';
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', color);
  }, [resolvedTheme]);

  return null;
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange={false}>
      <ThemeColorSync />
      <GoogleOAuthProvider clientId={import.meta.env.Config_GOOGLE_CLIENT_ID}>
        <ToastProvider>
          <AuthProvider>
            <ChatProvider>
              <EditorProvider>
                <MobileOverlay />
                <RouterProvider router={router} />
              </EditorProvider>
            </ChatProvider>
          </AuthProvider>
        </ToastProvider>
      </GoogleOAuthProvider>
    </ThemeProvider>
  )
}

export default App;
