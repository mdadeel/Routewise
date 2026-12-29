import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vite's host check protects the dev and preview servers against DNS rebinding.
// localhost and IP addresses (for example a phone on the LAN) are always allowed.
// To reach the server through another hostname, such as a tunnel, list it:
//   VITE_DEV_ALLOWED_HOSTS=my-tunnel.example.com npm run dev
const allowedHosts = (process.env.VITE_DEV_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean)

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          maplibre: ['maplibre-gl'],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    allowedHosts,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    allowedHosts,
  },
})
