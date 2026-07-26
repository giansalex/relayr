import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages serves this project from https://<user>.github.io/relayr/,
// so production assets need the repo name as base. Dev keeps '/'.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/relayr/' : '/',
  plugins: [react()],
}))
