import type { App, DefineComponent, Plugin } from 'vue'

export interface KBoxItemPosition {
  x: number
  y: number
}

export interface KBoxItemSize {
  width: number | string
  height: number | string
}

export interface KBoxItemProps {
  title?: string
  icon?: string
  minIs?: boolean
  position?: KBoxItemPosition
  size?: KBoxItemSize
}

export const KBox: DefineComponent & Plugin & { name: 'KBox' }
export const KBoxItem: DefineComponent<KBoxItemProps> & Plugin & { name: 'KBoxItem' }
export const ToolBar: DefineComponent & Plugin & { name: 'KToolBar' }
export const install: (app: App) => void

declare const KBoxPlugin: Plugin

export default KBoxPlugin
