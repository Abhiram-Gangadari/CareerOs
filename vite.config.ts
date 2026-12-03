import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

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
})
