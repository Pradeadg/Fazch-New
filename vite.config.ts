import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react/') || id.includes('react-dom/')) {
                return 'react-vendor';
              }
              if (id.includes('lucide-react')) {
                return 'lucide';
              }
              if (id.includes('motion')) {
                return 'motion';
              }
              // Charts are admin-only: keep Recharts + d3 out of the admin page chunk (R22.6)
              if (
                id.includes('recharts') ||
                id.includes('/d3-') ||
                id.includes('/victory-vendor/') ||
                id.includes('internmap')
              ) {
                return 'charts';
              }
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
