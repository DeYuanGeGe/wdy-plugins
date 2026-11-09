<script setup>
import interact from 'interactjs'
import { computed, defineComponent, inject, markRaw, onBeforeUnmount, onMounted, reactive, ref, useId, useSlots, watch } from 'vue'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'

defineOptions({ name: 'KBoxItem' })

const props = defineProps({
  title: { type: String, default: 'Untitled window' },
  icon: { type: String, default: '' },
  position: {
    type: Object,
    default: undefined
  },
  size: {
    type: Object,
    default: undefined
  }
})

const context = inject(KBOX_CONTEXT)
if (!context) throw new Error('KBoxItem must be used inside KBox.')

const slots = useSlots()
const iconRenderer = slots.icon
  ? markRaw(defineComponent({ setup: () => () => slots.icon() }))
  : null
const element = ref(null)
const position = reactive({ x: props.position?.x ?? 0, y: props.position?.y ?? 0 })
const size = reactive({ width: props.size?.width ?? 320, height: props.size?.height ?? 220 })
const item = reactive({
  id: `kbox-item-${useId()}`,
  title: props.title,
  icon: props.icon,
  iconRenderer,
  minimized: false,
  maximized: false,
  zIndex: 1
})

watch(() => props.title, (value) => { item.title = value })
watch(() => props.icon, (value) => { item.icon = value })

let layoutIndex = 0
let hasMoved = false
let hasResized = false
let resizeObserver

const updateAutomaticLayout = () => {
  const workspace = element.value?.parentElement
  if (!workspace) return

  const bounds = workspace.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return

  const inset = 24
  const gap = 24
  const availableWidth = Math.max(160, bounds.width - inset * 2)
  const availableHeight = Math.max(140, bounds.height - inset * 2)

  if (!hasResized) {
    if (props.size?.width == null) {
      size.width = Math.min(420, Math.max(260, bounds.width * 0.36), availableWidth)
    }
    if (props.size?.height == null) {
      size.height = Math.min(320, Math.max(200, bounds.height * 0.48), availableHeight)
    }
  }

  if (!hasMoved) {
    const measuredSize = element.value.getBoundingClientRect()
    const layoutWidth = typeof size.width === 'number' ? size.width : measuredSize.width
    const layoutHeight = typeof size.height === 'number' ? size.height : measuredSize.height
    const columns = Math.max(1, Math.floor((availableWidth + gap) / (layoutWidth + gap)))
    const column = layoutIndex % columns
    const row = Math.floor(layoutIndex / columns)
    const maxX = Math.max(0, bounds.width - layoutWidth - inset)
    const maxY = Math.max(0, bounds.height - layoutHeight - inset)

    if (props.position?.x == null) {
      position.x = Math.min(inset + column * (layoutWidth + gap), maxX)
    }
    if (props.position?.y == null) {
      position.y = Math.min(inset + row * (layoutHeight + gap), maxY)
    }
  }
}

const itemStyle = computed(() => ({
  left: item.maximized ? '0px' : `${position.x}px`,
  top: item.maximized ? '0px' : `${position.y}px`,
  width: item.maximized ? '100%' : typeof size.width === 'number' ? `${size.width}px` : size.width,
  height: item.maximized ? '100%' : typeof size.height === 'number' ? `${size.height}px` : size.height,
  zIndex: item.zIndex
}))

const activate = () => context.activateItem(item.id)
const minimize = () => { item.minimized = true }
const toggleMaximize = () => { item.maximized = !item.maximized }

onMounted(() => {
  layoutIndex = context.items.value.length
  updateAutomaticLayout()
  context.registerItem(item)

  if (typeof ResizeObserver !== 'undefined' && element.value?.parentElement) {
    resizeObserver = new ResizeObserver(updateAutomaticLayout)
    resizeObserver.observe(element.value.parentElement)
  }

  const interaction = interact(element.value)
  interaction.draggable({
    allowFrom: '.kbox-item__header',
    ignoreFrom: 'button',
    modifiers: [interact.modifiers.restrictRect({ restriction: 'parent' })],
    listeners: {
      move(event) {
        if (item.maximized) return
        hasMoved = true
        position.x += event.dx
        position.y += event.dy
      }
    }
  })
  interaction.resizable({
    edges: {
      right: '.kbox-item__resize-handle',
      bottom: '.kbox-item__resize-handle'
    },
    modifiers: [
      interact.modifiers.restrictEdges({ outer: 'parent' }),
      interact.modifiers.restrictSize({ min: { width: 240, height: 160 } })
    ],
    listeners: {
      move(event) {
        if (item.maximized) return
        hasResized = true
        size.width = event.rect.width
        size.height = event.rect.height
        position.x += event.deltaRect.left
        position.y += event.deltaRect.top
      }
    }
  })
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  context.unregisterItem(item.id)
  if (element.value) interact(element.value).unset()
})
</script>

<template>
  <section
    ref="element"
    class="kbox-item"
    :class="{ 'kbox-item--maximized': item.maximized }"
    :style="itemStyle"
    v-show="!item.minimized"
    @pointerdown="activate"
  >
    <header class="kbox-item__header">
      <span class="kbox-item__mark" aria-hidden="true">
        <component v-if="item.iconRenderer" :is="item.iconRenderer" />
        <template v-else>{{ item.icon || item.title.slice(0, 1) }}</template>
      </span>
      <strong class="kbox-item__title">{{ item.title }}</strong>
      <div class="kbox-item__controls">
        <button type="button" title="最小化" aria-label="最小化" @click.stop="minimize">-</button>
        <button
          type="button"
          :title="item.maximized ? '还原' : '最大化'"
          :aria-label="item.maximized ? '还原' : '最大化'"
          @click.stop="toggleMaximize"
        >{{ item.maximized ? '▣' : '□' }}</button>
      </div>
    </header>
    <div class="kbox-item__body">
      <slot />
    </div>
    <button
      v-if="!item.maximized"
      class="kbox-item__resize-handle"
      type="button"
      title="调整窗口大小"
      aria-label="调整窗口大小"
    />
  </section>
</template>