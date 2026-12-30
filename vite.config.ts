import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  const appMode = env.VITE_APP_MODE || process.env.VITE_APP_MODE || 'web';
  const isDeliveryApp = appMode === 'delivery';
  const isShopApp = appMode === 'shop';

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png', 'zypto-logo.png', 'zypto-logo-dark.png'],
        devOptions: {
          enabled: false,
          type: 'module',
        },
        workbox: {
          cleanupOutdatedCaches: true,
          skipWaiting: true,
          clientsClaim: true,
          maximumFileSizeToCacheInBytes: 5000000,
          navigateFallbackDenylist: [/^\/api\//, /^\/sitemap\.xml$/, /^\/robots\.txt$/],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        manifest: {
          id: isDeliveryApp ? '/delivery-dashboard' : isShopApp ? '/shop-dashboard' : '/',
          name: isDeliveryApp ? 'Zypto Rider' : isShopApp ? 'Zypto Shop' : 'Zypto Sherghati',
          short_name: isDeliveryApp ? 'Zypto Rider' : isShopApp ? 'Zypto Shop' : 'Zypto',
          description: isDeliveryApp
            ? 'Delivery partner app for Zypto Sherghati local shops.'
            : isShopApp
              ? 'Shop partner app to manage orders and inventory on Zypto.'
              : 'Order groceries and daily essentials from nearby shops in Sherghati.',
          theme_color: '#131313',
          background_color: '#131313',
          start_url: isDeliveryApp ? '/delivery-dashboard' : isShopApp ? '/shop-dashboard' : '/',
          display: 'standalone',
          orientation: 'portrait',
          scope: '/',
          dir: 'ltr',
          categories: ['shopping', 'delivery', 'food'],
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
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: isDeliveryApp
            ? [
                {
                  name: 'Active Deliveries',
                  url: '/delivery-dashboard',
                  icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
                },
              ]
            : isShopApp
              ? [
                  {
                    name: 'Shop Orders',
                    url: '/shop-dashboard',
                    icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
                  },
                ]
              : [
                  {
                    name: 'Home',
                    url: '/',
                    icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
                  },
                  {
                    name: 'Search',
                    url: '/search',
                    icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
                  },
                  {
                    name: 'Cart',
                    url: '/cart',
                    icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }],
                  },
                ],
        },
      }),
    ],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      sourcemap: false,
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});
