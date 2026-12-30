import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: ['**/android/**', '**/ios/**'],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        // Split heavy libraries so mobile WebView parses only what the first screen needs
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          // Keep Rollup's CJS interop helper inside react-vendor so no vendor chunk cycles back into charts
          if (normalized.includes('commonjsHelpers')) {
            return 'react-vendor';
          }
          if (!normalized.includes('/node_modules/')) return undefined;
          if (
            normalized.includes('/node_modules/recharts/') ||
            normalized.includes('/node_modules/d3-') ||
            normalized.includes('/node_modules/victory-vendor/')
          ) {
            return 'charts';
          }
          if (
            normalized.includes('/node_modules/framer-motion/') ||
            normalized.includes('/node_modules/motion-dom/') ||
            normalized.includes('/node_modules/motion-utils/')
          ) {
            return 'motion';
          }
          if (normalized.includes('/node_modules/lucide-react/')) {
            return 'icons';
          }
          if (
            normalized.includes('/node_modules/@tanstack/') ||
            normalized.includes('/node_modules/axios/') ||
            normalized.includes('/node_modules/idb/')
          ) {
            return 'data';
          }
          if (
            normalized.includes('/node_modules/papaparse/') ||
            normalized.includes('/node_modules/canvas-confetti/')
          ) {
            return 'utils-vendor';
          }
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/') ||
            normalized.includes('/node_modules/react-router/') ||
            normalized.includes('/node_modules/react-router-dom/') ||
            normalized.includes('/node_modules/react-is/') ||
            normalized.includes('/node_modules/react-hot-toast/')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
});
