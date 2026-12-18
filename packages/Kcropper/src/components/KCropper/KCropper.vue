<template>
  <dialog
    ref="dialogEl"
    class="kcropper-dialog"
    @close="handleDialogClose"
  >
    <div class="kcropper">
      <!-- 左侧：canvas + overlay 裁剪框 -->
      <div class="kcropper__canvas" ref="canvasWrap">
        <!-- 铺满容器的 canvas：contain 居中绘制图片 -->
        <canvas
          v-if="state.img"
          ref="previewCanvas"
          class="kcropper__preview"
          @pointerdown="handleCanvasPointerDown"
        />
        <div v-else class="kcropper__empty">请先加载图片</div>

        <!-- overlay 遮罩（仅当有选区时渲染） -->
        <div v-if="crop.active" class="kcropper__overlay" aria-hidden="true">
          <div class="kcropper__overlay-hole" :style="selectionStyle">
            <span
              v-for="dir in ['nw', 'ne', 'sw', 'se']"
              :key="dir"
              class="kcropper__handle"
              :class="`kcropper__handle--${dir}`"
              @pointerdown.stop.prevent="handleCornerDown($event, dir)"
            />
          </div>
        </div>
      </div>

      <!-- 右侧：控件 -->
      <div class="kcropper__panel">
        <h3 class="kcropper__title">图片去底</h3>

        <label class="kcropper__field">
          <span class="kcropper__field-label">
            <span>阈值</span>
            <span class="kcropper__field-value">{{ localThreshold }}</span>
          </span>
          <input
            v-model.number="localThreshold"
            class="kcropper__range"
            type="range"
            min="0"
            max="255"
            step="1"
          />
        </label>

        <div v-if="crop.active" class="kcropper__crop-info">
          <div class="kcropper__crop-row">
            <span>选区</span>
            <b>{{ Math.round(crop.pixel.width) }} × {{ Math.round(crop.pixel.height) }}px</b>
          </div>
        </div>

        <p v-if="!crop.active && state.img" class="kcropper__hint">
          在图像上拖动即可框选裁剪区域
        </p>

        <div class="kcropper__actions">
          <button class="kcropper__btn" type="button" @click="handleCancel">取消</button>
          <button
            class="kcropper__btn kcropper__btn--primary"
            type="button"
            :disabled="!state.img"
            @click="handleConfirm"
          >确认</button>
        </div>
      </div>
    </div>
  </dialog>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { applyCutout, cropRegion } from '../../utils.js'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  /** 图片来源：URL 字符串 / base64 字符串 / File 对象 */
  source:     { type: [String, File], default: '' },
  threshold:  { type: Number, default: 180 }
})

const emit = defineEmits(['update:modelValue', 'confirm'])

const dialogEl = ref(null)
const canvasWrap = ref(null)
const previewCanvas = ref(null)
const localThreshold = ref(props.threshold)

const state = ref({
  img:       null, // 原始 Image
  imgCanvas: null  // 隐藏的、原始像素尺寸的 canvas（在上面做像素级处理）
})

/* crop.display = preview canvas 坐标；crop.pixel = 原始图片像素坐标 */
const crop = ref({
  active:   false,
  display:  { x: 0, y: 0, width: 0, height: 0 },
  pixel:    { x: 0, y: 0, width: 0, height: 0 },
  dragging: null
})

const CORNER_AXIS = {
  nw: { x: -1, y: -1 }, ne: { x: +1, y: -1 },
  sw: { x: -1, y: +1 }, se: { x: +1, y: +1 }
}

/* ========== 布局几何（图片 contain 居中绘制） ========== */

const getImageLayout = () => {
  const wrap = canvasWrap.value
  const img = state.value.img
  if (!wrap || !img) return { x: 0, y: 0, width: 0, height: 0, scale: 0 }
  const W = previewCanvas.value?.width ?? wrap.clientWidth
  const H = previewCanvas.value?.height ?? wrap.clientHeight
  const scale = Math.min(W / img.width, H / img.height)
  const sw = img.width * scale
  const sh = img.height * scale
  return { scale, x: (W - sw) / 2, y: (H - sh) / 2, width: sw, height: sh }
}

const toCanvasLocal = (clientX, clientY) => {
  const r = previewCanvas.value.getBoundingClientRect()
  const W = previewCanvas.value.width
  const H = previewCanvas.value.height
  return {
    x: (clientX - r.left) * (W / r.width),
    y: (clientY - r.top)  * (H / r.height)
  }
}

const canvasToImageRect = (rect) => {
  const L = getImageLayout()
  if (!L.scale) return { x: 0, y: 0, width: 0, height: 0 }
  const sx = Math.max(0, Math.min(rect.x - L.x,        L.width))
  const sy = Math.max(0, Math.min(rect.y - L.y,        L.height))
  const ex = Math.max(0, Math.min(rect.x + rect.width  - L.x, L.width))
  const ey = Math.max(0, Math.min(rect.y + rect.height - L.y, L.height))
  return {
    x:      sx / L.scale, y: sy / L.scale,
    width:  (ex - sx) / L.scale, height: (ey - sy) / L.scale
  }
}

const selectionStyle = computed(() => {
  const r = previewCanvas.value?.getBoundingClientRect()
  const W = previewCanvas.value?.width ?? 1
  const toCSS = (v) => v * (r?.width ?? W) / W
  return {
    left:   `${toCSS(crop.value.display.x)}px`,
    top:    `${toCSS(crop.value.display.y)}px`,
    width:  `${toCSS(crop.value.display.width)}px`,
    height: `${toCSS(crop.value.display.height)}px`
  }
})

/* ========== 加载 & 绘制 ========== */

/* File → objectURL；String → 直接用；返回的 url 用完要 revoke */
let currentObjectURL = null
const resolveSource = (source) => {
  if (source instanceof File) {
    if (currentObjectURL) URL.revokeObjectURL(currentObjectURL)
    currentObjectURL = URL.createObjectURL(source)
    return currentObjectURL
  }
  if (typeof source === 'string' && source.trim()) return source
  throw new Error('无效的 source')
}

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image()
  // base64 / data: URL 不需要 crossOrigin，否则浏览器会拒绝读 canvas
  if (!/^data:/i.test(src)) img.crossOrigin = 'anonymous'
  img.onload = () => resolve(img)
  img.onerror = () => reject(new Error('图片加载失败'))
  img.src = src
})

const fitPreviewSize = () => {
  if (!canvasWrap.value || !previewCanvas.value) return
  const rect = canvasWrap.value.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  previewCanvas.value.width  = Math.round(rect.width  * dpr)
  previewCanvas.value.height = Math.round(rect.height * dpr)
}

const drawPreview = () => {
  const img = state.value.img
  const imgCanvas = state.value.imgCanvas
  const preview = previewCanvas.value
  if (!img || !imgCanvas || !preview) return false

  // 1. 原始尺寸 imgCanvas：applyCutout 处理像素
  applyCutout(imgCanvas, img, localThreshold.value)

  // 2. preview canvas：contain 居中绘制处理后的结果
  const ctx = preview.getContext('2d')
  ctx.clearRect(0, 0, preview.width, preview.height)
  const L = getImageLayout()
  if (L.width > 0 && L.height > 0) ctx.drawImage(imgCanvas, L.x, L.y, L.width, L.height)
  return true
}

let debounceTimer = null
const schedulePreview = () => {
  if (!state.value.img || !previewCanvas.value) return
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(drawPreview, 120)
}
watch(localThreshold, schedulePreview)

/* ========== 裁剪框交互 ========== */

const clearCrop = () => {
  crop.value.active = false
  crop.value.display = { x: 0, y: 0, width: 0, height: 0 }
  crop.value.pixel   = { x: 0, y: 0, width: 0, height: 0 }
}

const hitTest = (px, py) => {
  const d = crop.value.display
  for (const dir of ['nw', 'ne', 'sw', 'se']) {
    let cx = d.x, cy = d.y
    if (dir === 'ne' || dir === 'se') cx += d.width
    if (dir === 'sw' || dir === 'se') cy += d.height
    if (Math.hypot(px - cx, py - cy) <= 14) return { type: 'corner', dir }
  }
  if (px >= d.x && px <= d.x + d.width && py >= d.y && py <= d.y + d.height) return { type: 'inside' }
  return null
}

const startNewDrag = (x, y) => {
  crop.value.active = true
  crop.value.display = { x, y, width: 1, height: 1 }
  crop.value.pixel   = canvasToImageRect(crop.value.display)
  crop.value.dragging = {
    type: 'new', startX: x, startY: y,
    orig: { x, y, width: 0, height: 0 }
  }
  window.addEventListener('pointermove', handlePointerMove)
  window.addEventListener('pointerup', handlePointerUp)
}

const handleCornerDown = (e, dir) => {
  const { x, y } = toCanvasLocal(e.clientX, e.clientY)
  crop.value.dragging = {
    type: 'resize', handleDir: dir,
    startX: x, startY: y,
    orig: { ...crop.value.display }
  }
  window.addEventListener('pointermove', handlePointerMove)
  window.addEventListener('pointerup', handlePointerUp)
}

const handleCanvasPointerDown = (e) => {
  const { x, y } = toCanvasLocal(e.clientX, e.clientY)

  if (!crop.value.active) return startNewDrag(x, y)

  const hit = hitTest(x, y)
  if (!hit) return startNewDrag(x, y)

  if (hit.type === 'inside') {
    crop.value.dragging = {
      type: 'move', startX: x, startY: y,
      orig: { ...crop.value.display }
    }
    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
  }
}

const handlePointerMove = (e) => {
  const d = crop.value.dragging
  if (!d) return
  const local = toCanvasLocal(e.clientX, e.clientY)
  const maxW = previewCanvas.value.width
  const maxH = previewCanvas.value.height
  const cx = Math.max(0, Math.min(local.x, maxW))
  const cy = Math.max(0, Math.min(local.y, maxH))
  const dx = cx - d.startX
  const dy = cy - d.startY

  let next = { ...d.orig }

  if (d.type === 'new') {
    next = {
      x: Math.min(d.startX, cx),
      y: Math.min(d.startY, cy),
      width: Math.abs(cx - d.startX),
      height: Math.abs(cy - d.startY)
    }
  } else if (d.type === 'move') {
    next.x += dx; next.y += dy
  } else if (d.type === 'resize') {
    const o = d.orig, axis = CORNER_AXIS[d.handleDir]
    if (axis.x === -1) next.x = o.x + dx, next.width  = o.width  - dx
    else               next.width  = o.width  + dx
    if (axis.y === -1) next.y = o.y + dy, next.height = o.height - dy
    else               next.height = o.height + dy
  }

  const MIN = 4
  next.width  = Math.max(MIN, next.width)
  next.height = Math.max(MIN, next.height)
  if (next.x < 0)                   { next.width += next.x; next.x = 0 }
  if (next.y < 0)                   { next.height += next.y; next.y = 0 }
  if (next.x + next.width  > maxW)  next.width  = Math.max(MIN, maxW - next.x)
  if (next.y + next.height > maxH)  next.height = Math.max(MIN, maxH - next.y)

  crop.value.display = next
  crop.value.pixel   = canvasToImageRect(next)
}

const handlePointerUp = () => {
  const d = crop.value.dragging
  crop.value.dragging = null
  window.removeEventListener('pointermove', handlePointerMove)
  window.removeEventListener('pointerup', handlePointerUp)
  if (d?.type === 'new') {
    const e = crop.value.display
    if (e.width < 4 || e.height < 4) clearCrop()
  }
}

/* ========== dialog 生命周期 ========== */

watch(
  () => props.modelValue,
  async (open) => {
    if (open) {
      if (!dialogEl.value?.open) {
        try { dialogEl.value?.showModal() } catch (_) {}
      }
      localThreshold.value = props.threshold
      clearCrop()
      try {
        state.value.img = await loadImage(resolveSource(props.source))
        state.value.imgCanvas = document.createElement('canvas')
        state.value.imgCanvas.width  = state.value.img.width
        state.value.imgCanvas.height = state.value.img.height
        await nextTick()
        fitPreviewSize()
        drawPreview()
      } catch (e) {
        state.value.img = null
        state.value.imgCanvas = null
        console.warn('[KCropper]', e.message)
      }
    } else {
      if (dialogEl.value?.open) dialogEl.value.close()
    }
  },
  { immediate: true }
)

const handleDialogClose = () => emit('update:modelValue', false)

/* ========== 导出 ========== */

const handleConfirm = () => {
  if (!state.value.imgCanvas) return
  clearTimeout(debounceTimer)
  drawPreview()

  let out = state.value.imgCanvas
  if (crop.value.active) {
    const p = crop.value.pixel
    if (p.width > 0 && p.height > 0) out = cropRegion(out, p)
  }

  out.toBlob((blob) => {
    if (!blob) return console.error('[KCropper] Canvas 转换 Blob 失败')
    const file = new File([blob], `signature_${Date.now()}.png`, { type: 'image/png' })
    emit('confirm', file)
    dialogEl.value?.close()
  }, 'image/png')
}

const handleCancel = () => { dialogEl.value.returnValue = 'cancel'; dialogEl.value?.close() }

onBeforeUnmount(() => {
  clearTimeout(debounceTimer)
  handlePointerUp()
  if (currentObjectURL) URL.revokeObjectURL(currentObjectURL)
})
</script>
