import path from 'path'
import process from 'node:process'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'Config_')
  const backendTarget = (env.Config_BACKEND_URL || 'https://noema-backend-gj6y.onrender.com').replace(/\/$/, '')

  return {
  envPrefix: 'Config_',
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['kagz.svg', 'kagz.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'KagZ',
        short_name: 'KagZ',
        description: 'Make Knowledge Useful. Thought Partner & Second Brain.',
        theme_color: '#191919',
        background_color: '#191919',
        display: 'standalone',
        orientation: 'any',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/kagz.png',
            sizes: '256x256',
            type: 'image/png',
            purpose: 'any',
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: 'module',
        suppressWarnings: true,
      },
      workbox: {
        mode: 'production',
        globPatterns: ['**/*.{js,css,html,ico,svg,woff2}'],
        globIgnores: ['**/KaTeX_*.woff', '**/KaTeX_*.ttf', '**/img-*.png'],
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/assets\//],
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router')) {
            return 'react-vendor';
          }
          if (id.includes('/framer-motion/') || id.includes('/motion-dom/') || id.includes('/motion-utils/')) {
            return 'motion-vendor';
          }
          if (id.includes('/@tiptap/') || id.includes('/prosemirror-')) {
            return 'editor-vendor';
          }
          if (
            id.includes('/react-syntax-highlighter/') ||
            id.includes('/refractor/') ||
            id.includes('/highlight.js/')
          ) {
            return 'syntax-highlighter';
          }
          if (
            id.includes('/katex/') ||
            id.includes('/rehype-katex/') ||
            id.includes('/remark-math/')
          ) {
            return 'katex-vendor';
          }
          if (
            id.includes('/@hugeicons/') ||
            id.includes('/hugeicons-react/') ||
            id.includes('/lucide-react/')
          ) {
            return 'icons-vendor';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    headers: {
      // Required so Google sign-in popup can postMessage its credential back.
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
        // Keep auth cookies first-party on localhost. Strips any Domain
        // attribute the backend sets so the browser binds the cookie to the
        // dev origin instead of rejecting it.
        cookieDomainRewrite: '',
      },
    },
  },
  }
})
