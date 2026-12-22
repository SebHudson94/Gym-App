import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// If deploying to https://<USERNAME>.github.io/<REPO_NAME>/, change base to '/<REPO_NAME>/'
export default defineConfig({
  plugins: [react()],
  base: './',
})
