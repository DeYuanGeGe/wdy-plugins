import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

const dir = import.meta.dirname

export default defineConfig(({ command }) => ({
  // 开发时以 playground 为根目录，构建时沿用项目根目录
  root: 'playground',
  publicDir: command === 'serve' ? resolve(dir, 'public') : false,
  plugins: [vue()],
  build: {
    outDir: resolve(dir, 'dist'),
    emptyOutDir: true,
    lib: {
      entry: resolve(dir, 'src/index.js'),
      name: 'KBox',
      cssFileName: 'style',
      fileName: (format) => `kbox.${format === 'es' ? 'es.js' : format === 'cjs' ? 'cjs' : 'umd.js'}`,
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
  server:{
    host:true
  }
}))
