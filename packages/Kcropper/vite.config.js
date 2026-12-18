import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

const dir = import.meta.dirname

export default defineConfig(({ command }) => ({
  root: 'playground',
  publicDir: command === 'serve' ? resolve(dir, 'public') : false,
  plugins: [vue()],
  build: {
    outDir: resolve(dir, 'dist'),
    emptyOutDir: true,
    lib: {
      entry: resolve(dir, 'src/index.js'),
      name: 'KCropper',
      cssFileName: 'style',
      fileName: (format) => `kcropper.${format === 'es' ? 'es.js' : format === 'cjs' ? 'cjs' : 'umd.js'}`,
      formats: ['es', 'cjs', 'umd']
    },
    rollupOptions: {
      external: ['vue'],
      output: {
        exports: 'named',
        globals: {
          vue: 'Vue'
        }
      }
    }
  },
  server: {
    host: true
  }
}))
