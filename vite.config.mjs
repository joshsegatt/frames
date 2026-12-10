import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  root: 'src/renderer',
  base: './', // o Electron abre o build por file://
  plugins: [react()],
  build: { outDir: '../../dist', emptyOutDir: true },
})
