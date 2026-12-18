import type { App, DefineComponent, Plugin } from 'vue'

export interface KCropperProps {
  /** v-model 控制弹框显隐 */
  modelValue?: boolean
  /** 图片地址 */
  imgSrc?: string
  /** 初始阈值 0-255，默认 180 */
  threshold?: number
}

export interface KCropperEmits {
  (e: 'update:modelValue', value: boolean): void
  (e: 'confirm', file: File): void
}

export const KCropper: DefineComponent<KCropperProps, KCropperEmits> & {
  install: (app: App) => void
}

export const imgToBlack: (img: HTMLImageElement, threshold?: number) => Promise<File>

declare const plugin: Plugin
export default plugin
