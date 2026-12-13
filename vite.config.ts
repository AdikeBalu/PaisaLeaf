import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon-180.png'],
      manifest: {
        name: 'PaisaLeaf — Personal Finance',
        short_name: 'PaisaLeaf',
        description:
          'A calm, local-first personal finance tracker for India. Know where it goes.',
        lang: 'en-IN',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#F5F6F1',
        theme_color: '#123B2B',
        categories: ['finance', 'productivity'],
        icons: [
          {
            src: '/icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Add transaction',
            short_name: 'Add',
            url: '/#/transactions',
            description: 'Open the ledger and add a transaction',
          },
          {
            name: 'Budgets',
            short_name: 'Budgets',
            url: '/#/budgets',
            description: 'Review this month’s budgets',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Never cache API-like responses or static legal/landing HTML pages as app shell.
        navigateFallbackDenylist: [/^\/api\//, /^\/(?:privacy|terms|landing)\.html$/],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    port: 5173,
  },
})
