import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// When running inside Tauri, TAURI_ENV_PLATFORM is set by the CLI.
const isTauri = !!process.env.TAURI_ENV_PLATFORM;

/** Dev server only: the iPhone 17 device frame at /dev/iphone-17 (never part of a build). */
function deviceFrame(): Plugin {
  return {
    name: 'iphone-17-frame',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/dev/iphone-17', (_req, res) => {
        res.setHeader('content-type', 'text/html; charset=utf-8');
        res.setHeader('cache-control', 'no-store');
        res.end(readFileSync(new URL('./dev/iphone-17.html', import.meta.url), 'utf8'));
      });
      // Mockup of the KakiBudget game layer (static sample data). View framed: /dev/iphone-17?src=/dev/budget-game
      server.middlewares.use('/dev/budget-game', (_req, res) => {
        res.setHeader('content-type', 'text/html; charset=utf-8');
        res.setHeader('cache-control', 'no-store');
        res.end(readFileSync(new URL('./dev/budget-game.html', import.meta.url), 'utf8'));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), deviceFrame()],
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: process.env.TAURI_DEV_HOST || false,
    // During `npm run dev`, forward API calls to the Rust server.
    proxy: { '/api': 'http://localhost:8080' },
  },
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  build: {
    target: isTauri ? 'safari15' : 'es2020',
    outDir: 'dist',
    sourcemap: false,
  },
});
