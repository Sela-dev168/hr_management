import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { apiBaseUrl } from './src/config/apiBaseUrl.ts'

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('.', import.meta.url))
  const env = loadEnv(mode, root, ['VITE_', 'API_PROXY_TARGET', 'DEV_PORT'])
  const base = apiBaseUrl(env.VITE_API_BASE_URL)
  const target = env.API_PROXY_TARGET || 'http://127.0.0.1:8000'
  const port = Number(env.DEV_PORT || 5173)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DEV_PORT must be a port number between 1 and 65535.')
  }

  return {
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port,
      proxy: base.startsWith('/') ? { [base + '/']: target } : undefined,
    },
  }
})
