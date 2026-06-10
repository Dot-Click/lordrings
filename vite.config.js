import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import glsl from 'vite-plugin-glsl'

export default defineConfig({
  plugins: [
    react(),
    glsl()
  ],
  assetsInclude: ['**/*.glsl', '**/*.vert', '**/*.frag'],
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          gsap: ['gsap'],
          howler: ['howler']
        }
      }
    }
  }
})
