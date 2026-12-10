import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// When running inside Tauri, TAURI_ENV_PLATFORM is set by the CLI.
const isTauri = !!process.env.TAURI_ENV_PLATFORM;

export default defineConfig({
  plugins: [react()],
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
