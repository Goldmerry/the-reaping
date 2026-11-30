import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Hosted build: an installable, offline-capable web app.
export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      pwaAssets: { config: true },
      manifest: {
        name: 'Hunger Games Simulator',
        short_name: 'HG Sim',
        description: 'Customize your tributes and watch the Games unfold.',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#0e0f12',
        theme_color: '#0e0f12',
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'] },
    }),
  ],
});
