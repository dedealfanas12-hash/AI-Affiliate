import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// VITE_BASE diisi otomatis oleh GitHub Actions (mis. /nama-repo/). Di komputer sendiri cukup '/'.
export default defineConfig({ base: process.env.VITE_BASE || '/', plugins: [react()] })
