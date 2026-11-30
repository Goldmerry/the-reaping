import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Single-file build: one self-contained HTML file to send to people. No service worker.
export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [viteSingleFile()],
  resolve: {
    alias: [{ find: 'virtual:pwa-register', replacement: fileURLToPath(new URL('./src/pwaStub.ts', import.meta.url)) }],
  },
  build: { outDir: 'dist-single', emptyOutDir: true },
});
