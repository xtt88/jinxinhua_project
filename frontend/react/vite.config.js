import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        // 本地联调：直连本机后端（默认 3000），避免 hosts 把域名指到 127.0.0.1:443
        target: 'http://localhost:3000',
        changeOrigin: true,
        // 管理后台走 B 端路由（Host 为 localhost 时需显式声明）
        headers: {
          'X-Admin-Host': '1',
        },
      },
    },
  },
})
