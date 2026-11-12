<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, shallowRef } from 'vue'
import ToolBar from '../ToolBar/index.js'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'
import { buildGrid, computeRects, createLeaf, insertLeaf, insertLeafAuto, removeLeaf } from '../../utils/layoutTree.js'

defineOptions({ name: 'KBox' })

const MIN_WIDTH = 240
const MIN_HEIGHT = 160
const SASH_SIZE = 8

const content = ref(null)
const items = ref([])
const tree = shallowRef(null)
const rects = ref({})
const sashes = ref([])
const area = reactive({ width: 0, height: 0 })
const dragState = reactive({ sourceId: null, targetId: null, side: null })

let resizeObserver
let nextZIndex = 1
let layoutQueued = false
let minCheckPending = false
let gridReady = false

const hasMinimizedItems = computed(() => items.value.some((item) => item.minimized))

const itemById = (id) => items.value.find((item) => item.id === id)

const activateItem = (id) => {
  const item = itemById(id)
  if (item) item.zIndex = nextZIndex++
}

// 目标列数：接近正方形，同时受容器实际宽度约束
const columnsFor = (count) => {
  const byWidth = Math.max(1, Math.floor((area.width || 1024) / (MIN_WIDTH * 1.35)))
  return Math.max(1, Math.min(Math.ceil(Math.sqrt(count)), byWidth, count))
}

const layout = () => {
  const el = content.value
  if (!el) return
  const width = el.clientWidth
  const height = el.clientHeight
  area.width = width
  area.height = height
  if (!width || !height) return

  // 首次拿到真实尺寸后按容器宽高规范化网格
  if (!gridReady && items.value.length) {
    gridReady = true
    tree.value = buildGrid(items.value.map((item) => item.id), columnsFor(items.value.length))
  }

  const maximized = items.value.find((item) => item.maximized && !item.minimized)
  if (!tree.value) {
    rects.value = {}
    sashes.value = []
  } else if (maximized) {
    rects.value = { [maximized.id]: { x: 0, y: 0, w: width, h: height } }
    sashes.value = []
  } else {
    const hidden = new Set(items.value.filter((item) => item.minimized).map((item) => item.id))
    const out = {}
    const list = []
    computeRects(tree.value, { x: 0, y: 0, w: width, h: height }, {
      out,
      sashes: list,
      sashSize: SASH_SIZE,
      isHidden: (node) => node.kind === 'leaf' && hidden.has(node.id)
    })
    rects.value = out
    sashes.value = list
  }

  checkMinSize()
}

const scheduleLayout = () => {
  if (layoutQueued) return
  layoutQueued = true
  nextTick(() => {
    layoutQueued = false
    layout()
  })
}

// 空间不足时从后加入的面板开始自动收进工具栏
const checkMinSize = () => {
  if (minCheckPending) return
  const visible = items.value
    .filter((item) => !item.minimized && !item.maximized && rects.value[item.id])
    .sort((first, second) => second.order - first.order)
  if (visible.length <= 1) return

  const tooSmall = visible.find((item) => {
    const rect = rects.value[item.id]
    return rect.w < MIN_WIDTH - 1 || rect.h < MIN_HEIGHT - 1
  })
  if (!tooSmall) return

  minCheckPending = true
  tooSmall.autoMinimized = true
  nextTick(() => {
    minCheckPending = false
    tooSmall.setMinIs(true)
  })
}

const registerItem = (item) => {
  items.value.push(item)
  item.order = items.value.length - 1
  activateItem(item.id)
  tree.value = tree.value
    ? insertLeafAuto(tree.value, item.id, columnsFor(items.value.length))
    : createLeaf(item.id)
  if (item.element) resizeObserver?.observe(item.element)
  scheduleLayout()
}

const unregisterItem = (id) => {
  const item = itemById(id)
  if (item?.element) resizeObserver?.unobserve(item.element)
  items.value = items.value.filter((candidate) => candidate.id !== id)
  tree.value = removeLeaf(tree.value, id)
  scheduleLayout()
}

const restoreItem = (id) => {
  const item = itemById(id)
  if (!item) return
  if (item.restore) item.restore()
  else item.minimized = false
  activateItem(id)
  scheduleLayout()
}

const startDrag = (id) => {
  dragState.sourceId = id
  dragState.targetId = null
  dragState.side = null
}

const updateDockTarget = (sourceId, clientX, clientY) => {
  const el = content.value
  if (!el) return
  const bounds = el.getBoundingClientRect()
  const x = clientX - bounds.left
  const y = clientY - bounds.top

  let target = null
  Object.entries(rects.value).forEach(([id, rect]) => {
    if (target || id === sourceId) return
    if (x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h) {
      target = [id, rect]
    }
  })

  if (!target) {
    dragState.targetId = null
    dragState.side = null
    return
  }

  const [targetId, rect] = target
  const relativeX = (x - rect.x) / rect.w
  const relativeY = (y - rect.y) / rect.h
  const edges = [
    { side: 'left', distance: relativeX },
    { side: 'right', distance: 1 - relativeX },
    { side: 'top', distance: relativeY },
    { side: 'bottom', distance: 1 - relativeY }
  ].sort((first, second) => first.distance - second.distance)

  dragState.targetId = targetId
  dragState.side = edges[0].distance < 0.25 ? edges[0].side : 'center'
}

const finishDock = (sourceId) => {
  const targetId = dragState.targetId
  const side = dragState.side
  dragState.sourceId = null
  dragState.targetId = null
  dragState.side = null
  if (!targetId || !side || !tree.value) return

  const maximized = items.value.find((item) => item.maximized)
  if (maximized) maximized.maximized = false

  tree.value = insertLeaf(tree.value, targetId, sourceId, side)
  scheduleLayout()
}

const startSashDrag = (event, sash) => {
  if (event.button !== 0) return
  event.preventDefault()
  event.stopPropagation()

  const node = sash.node
  const first = sash.index
  const second = sash.nextIndex
  if (first < 0 || second < 0) return

  const startSizes = [...node.sizes]
  const total = startSizes.reduce((sum, value) => sum + value, 0) || 1
  const span = sash.span
  const startPos = sash.axis === 'x' ? event.clientX : event.clientY
  const min = sash.axis === 'x' ? MIN_WIDTH : MIN_HEIGHT

  const move = (moveEvent) => {
    const delta = (sash.axis === 'x' ? moveEvent.clientX : moveEvent.clientY) - startPos
    const firstSize = (startSizes[first] / total) * span + delta
    const secondSize = (startSizes[second] / total) * span - delta
    if (firstSize < min || secondSize < min) return
    const sizes = [...startSizes]
    sizes[first] = (firstSize / span) * total
    sizes[second] = (secondSize / span) * total
    node.sizes = sizes
    layout()
  }

  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
    document.body.classList.remove('kbox-resizing')
  }

  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
  document.body.classList.add('kbox-resizing')
}

provide(KBOX_CONTEXT, {
  items,
  rects,
  dragState,
  registerItem,
  unregisterItem,
  activateItem,
  restoreItem,
  relayout: scheduleLayout,
  startDrag,
  updateDockTarget,
  finishDock
})

onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => scheduleLayout())
    resizeObserver.observe(content.value)
  }
  scheduleLayout()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  document.body.classList.remove('kbox-resizing')
})
</script>

<template>
  <div class="kbox" :class="{ 'kbox--has-minimized': hasMinimizedItems }">
    <div ref="content" class="kbox__content">
      <slot />
      <div
        v-for="sash in sashes"
        :key="sash.key"
        class="kbox-sash"
        :class="`kbox-sash--${sash.axis}`"
        :style="{
          left: `${sash.x}px`,
          top: `${sash.y}px`,
          width: `${sash.w}px`,
          height: `${sash.h}px`
        }"
        @pointerdown="startSashDrag($event, sash)"
      />
    </div>
    <ToolBar v-if="hasMinimizedItems" />
  </div>
</template>
