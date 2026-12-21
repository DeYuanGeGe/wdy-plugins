import type { App, DefineComponent, Plugin } from 'vue'

export interface SelectionRect {
  /** 原始图片像素坐标 */
  x: number
  y: number
  width: number
  height: number
}

export interface KCropperProps {
  /** 图片来源：URL 字符串 / base64 字符串 / File 对象 */
  source?: string | File
  /** 黑白分界阈值 0-255，由业务侧控制，默认 180 */
  threshold?: number
}

export interface KCropperEmits {
  /** 选区变化；清除时为 null */
  (e: 'selection-change', rect: SelectionRect | null): void
  /** 图片加载成功 */
  (e: 'loaded', size: { width: number; height: number }): void
  /** 图片加载失败 */
  (e: 'error', err: Error): void
}

export interface KCropperInstance {
  /** 编程式获取处理结果（PNG File，已去底 + 可选裁剪） */
  getResult: () => Promise<File>
  /** 清除当前裁剪选区 */
  clearSelection: () => void
}

export declare const KCropper: DefineComponent<KCropperProps, KCropperEmits> & {
  install: (app: App) => void
}

/** 对图片做二值化：白纸/浅色背景 → 透明，深色文字 → 纯黑（同步执行） */
export declare const applyCutout: (
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  threshold?: number
) => void

/** 从 canvas 上按像素坐标裁出新 canvas */
export declare const cropRegion: (
  source: HTMLCanvasElement,
  region: SelectionRect
) => HTMLCanvasElement

declare const plugin: Plugin
export default plugin
