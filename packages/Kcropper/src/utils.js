/**
 * 在已有 canvas 上对图片进行二值化处理（白纸背景→透明、文字→纯黑）。
 * 同步执行，用于实时预览：阈值变化时频繁调用不会卡 UI。
 *
 * @param {HTMLCanvasElement} canvas  目标 canvas（会重置为 img 原始尺寸并写入像素）
 * @param {HTMLImageElement}  img     已经加载完成的 Image 对象
 * @param {Number}            threshold  黑白分界阈值 (0-255)，默认 180
 */
export function applyCutout(canvas, img, threshold = 180) {
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0)

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data

  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
    if (gray > threshold) {
      data[i + 3] = 0              // 背景透明
    } else {
      data[i] = 0; data[i + 1] = 0; data[i + 2] = 0  // 纯黑
      data[i + 3] = 255
    }
  }

  ctx.putImageData(imageData, 0, 0)
}

/**
 * 从 canvas 上按区域裁出新 canvas。
 *
 * @param {HTMLCanvasElement} source  源 canvas
 * @param {{x:Number, y:Number, width:Number, height:Number}} region  像素坐标，会被夹到源边界内
 * @returns {HTMLCanvasElement} 新 canvas，尺寸 = 裁剪后区域的像素宽高
 */
export function cropRegion(source, region) {
  const { x, y, width, height } = region
  const sx = Math.max(0, Math.floor(x))
  const sy = Math.max(0, Math.floor(y))
  const sw = Math.max(1, Math.min(Math.floor(width),  source.width  - sx))
  const sh = Math.max(1, Math.min(Math.floor(height), source.height - sy))

  const out = document.createElement('canvas')
  out.width = sw; out.height = sh
  out.getContext('2d').drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh)
  return out
}
