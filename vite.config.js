import { defineConfig } from 'vite';

export default defineConfig({
  base: '/Muonium-Stack-Demo/',
  optimizeDeps: { include: ['mediabunny'] },
  build: {
    rollupOptions: { input: ['index.html', 'chess-3d/index.html'] },
  },
  server: {
    port: 5173,
    headers: {
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin',
    },
  },
  preview: {
    headers: {
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin',
    },
  },
});
