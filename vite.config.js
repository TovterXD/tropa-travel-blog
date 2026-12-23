import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import 'dotenv/config'
const server = 'http://127.0.0.1:' + (process.env.PORT || 3100)
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': server, '/uploads': server } },
})
