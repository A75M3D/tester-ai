import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // GitHub Pages is deployed below /tester-ai/, while Vercel serves at the domain root.
  // VITE_BASE_PATH can override this for any other deployment target.
  base: process.env.VITE_BASE_PATH || (process.env.GITHUB_ACTIONS === 'true' && !process.env.VERCEL ? '/tester-ai/' : '/'),
  plugins: [react()],
  define: {
    __APP_RELEASE_ID__: JSON.stringify(process.env.VERCEL_GIT_COMMIT_SHA || process.env.VITE_RELEASE_ID || 'local-development'),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@sentry/')) return 'sentry';
          if (id.includes('/node_modules/firebase/') || id.includes('/node_modules/@firebase/')) return 'firebase';
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react-vendor';
        },
      },
    },
  },
  server: {
    port: 3000,
    host: true,
  },
});
