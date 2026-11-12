import type { App, DefineComponent, Plugin } from 'vue'

export interface KBoxItemSize {
  width: number | string
  height: number | string
}

export interface KBoxLayoutNode {
  name?: string
  axis?: 'x' | 'y'
  sizes?: number[]
  children?: KBoxLayoutNode[]
}

export interface KBoxExposed {
  getLayout: () => KBoxLayoutNode | null
}

export interface KBoxItemProps {
  name?: string
  title?: string
  icon?: string
  minIs?: boolean
  size?: KBoxItemSize
}

export const KBox: DefineComponent<{ layout?: KBoxLayoutNode }> & Plugin & { name: 'KBox' }
export const KBoxItem: DefineComponent<KBoxItemProps> & Plugin & { name: 'KBoxItem' }
export const ToolBar: DefineComponent & Plugin & { name: 'KToolBar' }
export const install: (app: App) => void

declare const KBoxPlugin: Plugin

export default KBoxPlugin
