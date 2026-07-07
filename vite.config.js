import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { MENU_IMAGES_CACHE_NAME } from './src/core/constants/cacheNames.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // Venue-theme fonts (fonts.css) are served from the backend public root at
  // /fonts/*. Derive that origin by stripping the /api/v1 suffix off the API
  // base so dev requests to /fonts proxy through to Laravel (avoids CORS).
  const fontsOrigin = (env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1')
    .replace(/\/api\/v1\/?$/, '')

  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        // devOptions.navigateFallbackAllowlist is a SEPARATE setting from
        // workbox.navigateFallback below — vite-plugin-pwa's dev-mode SW
        // generation defaults it to [/^\/$/] (root only) regardless of the
        // production workbox config, so the offline deep-link fallback below
        // would otherwise only work in a production build, never in `npm run
        // dev`. Verified by inspecting node_modules/vite-plugin-pwa/dist/index.js
        // (the `options.devOptions.navigateFallbackAllowlist ?? [/^\/$/]` line)
        // after a real browser test showed a hard reload on /wifi while offline
        // hitting Chrome's native error page instead of the cached app shell.
        devOptions: { enabled: true, navigateFallbackAllowlist: [/^\/.*$/] },
        manifest: false,
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json}'],
          // vite-plugin-pwa's default NavigationRoute only allowlists the exact
          // root path "/" — any other app route (e.g. /wifi, /menu, /cart)
          // falls through to a real network request on a hard reload, so a
          // WebView reload while offline on a deep path hits the browser's own
          // error page instead of the cached app shell. navigateFallback widens
          // that to every route; the denylist keeps actual API calls from ever
          // being served the HTML shell.
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          // Menu item images are venue-uploaded and served at runtime (not part
          // of the build), so they need a runtime rule rather than globPatterns.
          // CacheFirst: once cached, served instantly with no network round-trip —
          // offlineCache.js's primeImageCache() warms this on every menu load.
          runtimeCaching: [
            {
              urlPattern: ({ request }) => request.destination === 'image',
              handler: 'CacheFirst',
              options: {
                cacheName: MENU_IMAGES_CACHE_NAME,
                expiration: { maxEntries: 300, maxAgeSeconds: 30 * 24 * 60 * 60 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // Google Fonts stylesheet (index.html loads Inter + Sora from the CDN).
            // The CSS references the actual font files, so it must be cached too or
            // the browser has no URLs to fetch the (separately cached) fonts from.
            // StaleWhileRevalidate: instant offline, refreshed in the background online.
            {
              urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'google-fonts-stylesheets',
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            // All font files: Google's gstatic CDN AND the same-origin venue fonts
            // served at runtime from /fonts/*.ttf (fonts.css) — neither is part of
            // the build, so they need a runtime rule rather than globPatterns.
            // CacheFirst with a long TTL: fonts are immutable once fetched.
            {
              urlPattern: ({ request, url }) =>
                request.destination === 'font' || url.origin === 'https://fonts.gstatic.com',
              handler: 'CacheFirst',
              options: {
                cacheName: 'fonts-cache',
                expiration: { maxEntries: 60, maxAgeSeconds: 365 * 24 * 60 * 60 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
    server: {
      host: '0.0.0.0',
      allowedHosts: [
        'pwa-aycoff.datagrid.co.in',
        '.up.railway.app', // leading dot = allow every *.up.railway.app subdomain
      ],
      historyApiFallback: true,
      proxy: {
        '/fonts': {
          target: fontsOrigin,
          changeOrigin: true,
        },
      },
    },
    // Production build server (`vite preview`) — this is what should run on Railway
    // so the precached PWA works offline. Railway injects the public port as $PORT.
    // allowedHosts must be set here separately from `server` above (preview has its
    // own host check).
    preview: {
      host: true,
      port: Number(process.env.PORT) || 4173,
      // Bind the exact $PORT Railway assigns, or fail loudly in the deploy logs.
      // Without this, if the port is unavailable Vite silently picks another one
      // that Railway can't reach → "Application failed to respond".
      strictPort: true,
      allowedHosts: [
        'pwa-aycoff.datagrid.co.in',
        '.up.railway.app',
      ],
      proxy: {
        '/fonts': {
          target: fontsOrigin,
          changeOrigin: true,
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/tests/setup.js'],
      globals: true,
      css: false,
      isolate: false,
      reporters: ['verbose', ['json', { outputFile: './testcases_report/_raw.json' }]],
    },
  }
})
