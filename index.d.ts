import type { App, Plugin } from 'vue'

export const ToolBar: Plugin & {
  name: 'KToolBar'
}

export const install: (app: App) => void

declare const KBox: Plugin

export default KBox
