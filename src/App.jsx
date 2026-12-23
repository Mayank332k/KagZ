import { Suspense, useEffect } from 'react';
import { createBrowserRouter, RouterProvider, Navigate, useRouteError } from 'react-router-dom';
import { lazyWithRetry, isChunkLoadError, reloadOnceOnChunkError } from './utils/lazyWithRetry';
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
const loadTasks = () => import('./pages/Tasks/Tasks');
const loadNoteEditor = () => import('./components/Editor/NoteEditor');
const loadAIChat = () => import('./components/Chat/AIChat');

const Login = lazyWithRetry(loadLogin);
const Dashboard = lazyWithRetry(loadDashboard);
const Tasks = lazyWithRetry(loadTasks);
const NoteEditor = lazyWithRetry(loadNoteEditor);
const AIChat = lazyWithRetry(loadAIChat);

// Preload dashboard and the user's likely first route in parallel with /auth/me
if (typeof window !== 'undefined' && localStorage.getItem('noema-user-cache')) {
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

const RouteErrorFallback = () => {
  const error = useRouteError();
  const chunkErr = isChunkLoadError(error);

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center px-6 text-center bg-[var(--c-surface)] text-[var(--c-text-primary)]">
      <p className="text-[15px] font-medium mb-1.5">
        {chunkErr ? 'A new update is available' : 'Something went wrong'}
      </p>
      <p className="text-[13px] text-[var(--c-text-secondary)] mb-4 max-w-sm">
        {chunkErr
          ? 'Please reload to load the latest version of KagZ.'
          : 'An unexpected error occurred while loading this view.'}
      </p>
      <button
        type="button"
        onClick={() => {
          if (!reloadOnceOnChunkError()) {
            window.location.reload();
          }
        }}
        className="px-4 py-2 rounded-lg text-[13px] font-medium bg-black text-white dark:bg-white dark:text-black hover:opacity-90 transition-opacity cursor-pointer"
      >
        Reload page
      </button>
    </div>
  );
};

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
    errorElement: <RouteErrorFallback />,
    element: (
      <Suspense fallback={<RouteLoader />}>
        <Login />
      </Suspense>
    ),
  },
  {
    path: "/dashboard",
    errorElement: <RouteErrorFallback />,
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
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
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
