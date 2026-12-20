import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // GitHub Pages is deployed below /tester-ai/, while Vercel serves at the domain root.
  // VITE_BASE_PATH can override this for any other deployment target.
  base: process.env.VITE_BASE_PATH || (process.env.GITHUB_ACTIONS === 'true' && !process.env.VERCEL ? '/tester-ai/' : '/'),
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
  },
});
