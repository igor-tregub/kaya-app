import { cloudflare } from '@cloudflare/vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    // The end-to-end tests bring an empty database.
    cloudflare({ persistState: process.env.KAYA_E2E_STATE ? { path: process.env.KAYA_E2E_STATE } : true }),
    VitePWA({
      // src/pwa decides when a new version takes over.
      registerType: 'prompt',
      injectRegister: false,
      // Without its cookies the browser would get Cloudflare's login page in place of the manifest.
      useCredentials: true,
      manifest: {
        name: 'Kaya',
        short_name: 'Kaya',
        lang: 'en',
        start_url: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#F3F8FC',
        theme_color: '#F3F8FC',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The whole app, every picture included: she plays without internet, also what she has never opened.
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        navigateFallback: '/index.html',
        // The login pages have to come from the server.
        navigateFallbackDenylist: [/^\/api\//, /^\/cdn-cgi\//],
        cleanupOutdatedCaches: true,
        // From the first visit on, so that an update later in the same session is noticed, too.
        clientsClaim: true,
      },
    }),
  ],
});
