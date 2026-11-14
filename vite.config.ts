import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// The UI shell lives in src/app/ui-shell; module screens are lazily imported chunks (src/modules/*/ui).
export default defineConfig({
  root: resolve(import.meta.dirname, 'src/app/ui-shell'),
  base: '/',
  plugins: [react()],
  build: {
    outDir: resolve(import.meta.dirname, 'dist/ui'),
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 300,
  },
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:4173' } },
});
