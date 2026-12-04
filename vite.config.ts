import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api/esco': {
        target: 'https://ec.europa.eu/esco/api',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/esco/, ''),
      },
      '/api/devpost': {
        target: 'https://devpost.com/api',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/devpost/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/test/**', 'src/**/*.test.{ts,tsx}', 'src/vite-env.d.ts'],
    },
  },
});
