import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

const frontendRoot = fileURLToPath(new URL('.', import.meta.url))
const buildOutput = fileURLToPath(new URL('../dist', import.meta.url))

export default defineConfig({
  root: frontendRoot,
  plugins: [react(), tailwindcss()],

  server: {
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: 'https://caresynapse.onrender.com',
        changeOrigin: true,
        secure: true,
      },
      '/socket.io': {
        target: 'https://caresynapse.onrender.com',
        changeOrigin: true,
        ws: true,
        secure: true,
      },
    },
  },

  build: {
    outDir: buildOutput,
    emptyOutDir: true,
  },
})
