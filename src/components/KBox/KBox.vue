<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref } from 'vue'
import ToolBar from '../ToolBar/index.js'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'

defineOptions({ name: 'KBox' })

const content = ref(null)
const items = ref([])
let nextZIndex = 1
let resizeObserver
let overflowCheckQueued = false
let minimizeInProgress = false
const dragState = reactive({ sourceId: null, targetId: null, side: null })

// 按行的实际位置分组并统一分配行高：手动调过高度的行保持该高度，
// 其余行均分剩余空间。同一行内面板等高，避免调整高度后出现缝隙。
const applyRowHeights = (bounds) => {
  const rows = []
  items.value.forEach((item) => {
    if (item.minimized || !item.element) return
    const rect = item.element.getBoundingClientRect()
    const row = rows.find((candidate) => Math.abs(candidate.top - rect.top) < 2)
    if (row) row.items.push(item)
    else rows.push({ top: rect.top, items: [item] })
  })
  if (!rows.length) return

  const isLocked = (row) => row.items.some((item) => item.heightLocked)
  const lockedHeight = (row) => Math.max(
    0,
    ...row.items.map((item) => (item.heightLocked ? Number(item.getHeight?.() ?? 0) : 0))
  )

  const lockedTotal = rows.reduce((sum, row) => sum + (isLocked(row) ? lockedHeight(row) : 0), 0)
  const flexibleRows = rows.filter((row) => !isLocked(row))
  const flexibleHeight = flexibleRows.length
    ? Math.max(160, (bounds.height - lockedTotal) / flexibleRows.length)
    : 0

  rows.forEach((row) => {
    const height = isLocked(row) ? lockedHeight(row) : flexibleHeight
    if (height <= 0) return
    row.items.forEach((item) => item.setLayoutHeight?.(Math.floor(height)))
  })
}

const checkOverflow = () => {
  if (overflowCheckQueued || minimizeInProgress) return
  overflowCheckQueued = true

  nextTick(() => {
    overflowCheckQueued = false
    const bounds = content.value?.getBoundingClientRect()
    if (!bounds) return

    applyRowHeights(bounds)

    const overflowingItem = items.value.find((item) => {
      if (item.minimized || item.maximized || !item.element) return false
      const rect = item.element.getBoundingClientRect()
      return rect.left < bounds.left - 1
        || rect.top < bounds.top - 1
        || rect.right > bounds.right + 1
        || rect.bottom > bounds.bottom + 1
    })

    if (overflowingItem) {
      minimizeInProgress = true
      overflowingItem.autoMinimized = true
      overflowingItem.setMinIs(true)
    }
  })
}

const onItemMinimizeComplete = () => {
  minimizeInProgress = false
  checkOverflow()
}

const registerItem = (item) => {
  item.order = items.value.length
  items.value.push(item)
  activateItem(item.id)
  resizeObserver?.observe(item.element)
  checkOverflow()
}

const unregisterItem = (id) => {
  const item = items.value.find((candidate) => candidate.id === id)
  if (item?.element) resizeObserver?.unobserve(item.element)
  items.value = items.value.filter((item) => item.id !== id)
  checkOverflow()
}

const activateItem = (id) => {
  const item = items.value.find((candidate) => candidate.id === id)
  if (item) item.zIndex = nextZIndex++
}

const restoreItem = (id) => {
  const item = items.value.find((candidate) => candidate.id === id)
  if (!item) return
  if (item.restore) item.restore()
  else item.minimized = false
  activateItem(id)
  checkOverflow()
}

const updateDockTarget = (sourceId, x, y) => {
  dragState.sourceId = sourceId
  const target = items.value.find((candidate) => {
    if (candidate.id === sourceId || candidate.minimized || !candidate.element) return false
    const rect = candidate.element.getBoundingClientRect()
    return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
  })

  if (!target) {
    dragState.targetId = null
    dragState.side = null
    return
  }

  const rect = target.element.getBoundingClientRect()
  const relativeX = (x - rect.left) / rect.width
  const relativeY = (y - rect.top) / rect.height
  const edges = [
    { side: 'left', distance: relativeX },
    { side: 'right', distance: 1 - relativeX },
    { side: 'top', distance: relativeY },
    { side: 'bottom', distance: 1 - relativeY }
  ].sort((a, b) => a.distance - b.distance)

  dragState.targetId = target.id
  dragState.side = edges[0].distance < 0.28 ? edges[0].side : 'center'
}

const moveItem = (sourceId, targetId, side) => {
  const sourceIndex = items.value.findIndex((item) => item.id === sourceId)
  const targetIndex = items.value.findIndex((item) => item.id === targetId)
  if (sourceIndex < 0 || targetIndex < 0 || sourceId === targetId) return

  const [source] = items.value.splice(sourceIndex, 1)
  const nextTargetIndex = items.value.findIndex((item) => item.id === targetId)
  const insertAfter = side === 'right' || side === 'bottom' || side === 'center'
  items.value.splice(nextTargetIndex + (insertAfter ? 1 : 0), 0, source)
  const shouldFullRow = side === 'top' || side === 'bottom'
  source.setFullRow?.(shouldFullRow)
  items.value.forEach((item, index) => { item.order = index })
  checkOverflow()
}

const finishDock = (sourceId) => {
  if (dragState.sourceId === sourceId && dragState.targetId) {
    moveItem(sourceId, dragState.targetId, dragState.side)
  }
  dragState.sourceId = null
  dragState.targetId = null
  dragState.side = null
}

const hasMinimizedItems = computed(() => items.value.some((item) => item.minimized))

provide(KBOX_CONTEXT, {
  items,
  dragState,
  registerItem,
  unregisterItem,
  activateItem,
  restoreItem,
  checkOverflow,
  updateDockTarget,
  finishDock,
  onItemMinimizeComplete
})

onMounted(() => {
  if (typeof ResizeObserver === 'undefined') return
  resizeObserver = new ResizeObserver(checkOverflow)
  resizeObserver.observe(content.value)
  items.value.forEach((item) => resizeObserver.observe(item.element))
})

onBeforeUnmount(() => resizeObserver?.disconnect())
</script>

<template>
  <div class="kbox" :class="{ 'kbox--has-minimized': hasMinimizedItems }">
    <div ref="content" class="kbox__content">
      <slot />
    </div>
    <ToolBar v-if="hasMinimizedItems" />
  </div>
</template>