import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueRouter from 'vue-router/vite'
import vueDevTools from 'vite-plugin-vue-devtools'

import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // 部署到 Gitee Pages / GitHub Pages 等子路径时，通过环境变量 VITE_BASE 指定 base
  // 例如 .env.production 里写 VITE_BASE=/wdy-plugins/
  // 本地 dev 或没设时用根路径，不影响开发体验
  const env = loadEnv(mode, process.cwd(), '')
  const base = env.VITE_BASE || '/'

  return {
    base,
    plugins: [
      vue(),
      vueRouter({
        routesFolder: 'src/examples',
      }),
      vueDevTools(),
      AutoImport({
        resolvers: [ElementPlusResolver()],
      }),
      Components({
        resolvers: [ElementPlusResolver()],
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
        // '@wdy90/kbox': fileURLToPath(new URL('./packages/Kbox/src/index.js', import.meta.url)),
      },
    },
  }
})
