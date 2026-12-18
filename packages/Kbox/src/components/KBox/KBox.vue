<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, shallowRef, watch } from 'vue'
import ToolBar from '../ToolBar/index.js'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'
import {
  buildGrid,
  collectIds,
  computeRects,
  createLeaf,
  findPath,
  insertLeaf,
  insertLeafAuto,
  nodeAt,
  removeLeaf,
  specToTree,
  treeToSpec
} from '../../utils/layoutTree.js'

defineOptions({ name: 'KBox' })

// 同时支持 v-model:layout 和 :layout 两种方式；内部写回走 layout.value = newSpec
const layout = defineModel('layout', { type: Object, default: undefined })


// 自引用保护：我们自己 emit 的 layout 变更不触发重建，避免无限循环
let selfEmitGuard = false
const watchLayout = () => {
  watch(
    () => layout.value,
    () => {
      if (selfEmitGuard) return
      if (!gridReady) return

      // 先把所有已挂载面板还原为可见，再按新 layout 的 minimized 重新灌
      items.value.forEach((item) => item.setMinIs(false, false))

      const idsByKey = {}
      items.value.forEach((item) => {
        if (item.name) idsByKey[item.name] = item.id
        idsByKey[item.id] = item.id
      })

      const minimizedKeys = layout.value ? collectMinimized(layout.value) : new Set()
      items.value.forEach((item) => {
        const shouldHide = (item.name && minimizedKeys.has(item.name)) || minimizedKeys.has(item.id)
        if (shouldHide) item.setMinIs(true, false)
      })

      const declared = layout.value ? specToTree(layout.value, idsByKey) : null
      const columns = columnsFor(items.value.length)
      let nextTree = declared
        ? items.value.reduce((tree, item) => (
            new Set(collectIds(tree)).has(item.id)
              ? tree
              : insertLeafAuto(tree, item.id, columns)
          ), declared)
        : buildGrid(items.value.map((item) => item.id), columns)

      tree.value = nextTree
      computeLayout()
      selfEmitGuard = true
      const spec = getLayout()
      layout.value = spec
      nextTick(() => (selfEmitGuard = false))
    },
    { deep: true }
  )
}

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

// 首次建树：优先采用 layout 声明的分割树，未被声明的面板再自动落位；
// 同时根据 layout 里的 minimized: true 还原 item 的最小化状态。
const createInitialTree = () => {
  const idsByKey = {}
  items.value.forEach((item) => {
    if (item.name) idsByKey[item.name] = item.id
    idsByKey[item.id] = item.id
  })

  const minimizedKeys = layout.value ? collectMinimized(layout.value) : new Set()
  items.value.forEach((item) => {
    const shouldHide = (item.name && minimizedKeys.has(item.name)) || minimizedKeys.has(item.id)
    if (shouldHide) item.setMinIs(true, false)
    else item.setMinIs(false, false)
  })

  const declared = layout.value ? specToTree(layout.value, idsByKey) : null
  if (!declared) {
    return buildGrid(items.value.map((item) => item.id), columnsFor(items.value.length))
  }

  const placed = new Set(collectIds(declared))
  return items.value.reduce((tree, item) => (
    placed.has(item.id) ? tree : insertLeafAuto(tree, item.id, columnsFor(items.value.length))
  ), declared)
}

// 递归从 layout 声明中抽出最小化的 name / id 集合，用于恢复时灌回 item.minIs
const collectMinimized = (node, out = new Set()) => {
  if (!node) return out
  if (!node.axis) {
    if (node.minimized) {
      if (node.name) out.add(node.name)
      if (node.id) out.add(node.id)
    }
    return out
  }
  ;(node.children || []).forEach((child) => collectMinimized(child, out))
  return out
}

// 导出当前分割树：结构、轴与权重都和 layout 属性一致，可直接回填实现持久化；
// 最小化的面板会在叶子节点上附带 minimized: true，恢复时 KBox 会还原。
const getLayout = () => {
  const nameById = {}
  const isMinimized = (id) => !!itemById(id)?.minimized
  items.value.forEach((item) => {
    if (item.name) nameById[item.id] = item.name
  })
  return treeToSpec(tree.value, nameById, isMinimized)
}

const computeLayout = () => {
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
    tree.value = createInitialTree()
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
    computeLayout()
  })
}

// 空间不足时从后加入的面板开始自动收进工具栏
const checkMinSize = () => {
  if (minCheckPending) return
  const visible = items.value
    .filter((item) => !item.minimized && !item.maximized && !item.pinned && rects.value[item.id])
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
  selfEmitGuard = true
  const spec = getLayout()
  layout.value = spec
  nextTick(() => (selfEmitGuard = false))
}

// 显式还原时若分到的尺寸不足最小值，就从同级按比例借空间；
// 否则它会在下一轮 checkMinSize 里被立刻重新最小化，表现为"点了没反应"。
const ensureMinSize = (id) => {
  const rect = rects.value[id]
  const path = findPath(tree.value, id)
  if (!rect || !path) return

  for (let level = path.length; level > 0; level -= 1) {
    const parent = nodeAt(tree.value, path.slice(0, level - 1))
    if (!parent || parent.kind !== 'split') continue

    const index = path[level - 1]
    const current = parent.axis === 'x' ? rect.w : rect.h
    const min = parent.axis === 'x' ? MIN_WIDTH : MIN_HEIGHT
    if (current >= min) continue

    const weight = parent.sizes[index] || 0
    const total = parent.sizes.reduce((sum, value) => sum + value, 0) || 1
    const span = weight ? (current * total) / weight : 0
    const target = span ? Math.min(total, (min / span) * total) : weight
    const others = total - weight
    if (!span || others <= 0 || target <= weight) continue

    const scale = Math.max(0, (others - (target - weight)) / others)
    parent.sizes = parent.sizes.map((value, at) => (at === index ? target : value * scale))
    return
  }
}

const restoreItem = (id) => {
  const item = itemById(id)
  if (!item) return
  if (item.restore) item.restore()
  else item.minimized = false
  activateItem(id)
  computeLayout()
  ensureMinSize(id)
  scheduleLayout()
  selfEmitGuard = true
  const spec = getLayout()
  layout.value = spec
  nextTick(() => (selfEmitGuard = false))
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
  selfEmitGuard = true
  const spec = getLayout()
  layout.value = spec
  nextTick(() => (selfEmitGuard = false))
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
    computeLayout()
  }

  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
    document.body.classList.remove('kbox-resizing')
    selfEmitGuard = true
    const spec = getLayout()
    layout.value = spec
   
    nextTick(() => (selfEmitGuard = false))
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
  finishDock,
  notifyLayoutChange: () => { selfEmitGuard = true; const spec = getLayout(); layout.value = spec;; nextTick(() => (selfEmitGuard = false)) },
})

defineExpose({ getLayout })

watchLayout()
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
    <ToolBar />
  </div>
</template>
