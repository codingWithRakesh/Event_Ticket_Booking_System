import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { VITE_API_URL, CLIENT_PORT } = loadEnv(mode, import.meta.dirname, ['VITE_', 'CLIENT_'])
  if (!/^https?:\/\/[^/]+\/api\/?$/.test(VITE_API_URL)) {
    throw new Error('Set VITE_API_URL to the server URL including /api')
  }

  return {
    plugins: [react()],
    server: { port: CLIENT_PORT ? Number(CLIENT_PORT) : undefined, strictPort: true },
  }
})
