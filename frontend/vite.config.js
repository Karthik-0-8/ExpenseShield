import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api/expenses':       { target: 'http://localhost:8081', changeOrigin: true },
      '/api/policies':       { target: 'http://localhost:8082', changeOrigin: true },
      '/api/approvals':      { target: 'http://localhost:8083', changeOrigin: true },
      '/api/reimbursements': { target: 'http://localhost:8084', changeOrigin: true },
    },
  },
})
