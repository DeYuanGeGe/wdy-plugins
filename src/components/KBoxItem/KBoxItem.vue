<script setup>
import interact from 'interactjs'
import { computed, defineComponent, inject, markRaw, nextTick, onBeforeUnmount, onMounted, reactive, ref, useId, useSlots, watch } from 'vue'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'

defineOptions({ name: 'KBoxItem' })

const props = defineProps({
  title: { type: String, default: 'Untitled window' },
  icon: { type: String, default: '' },
  minIs: { type: Boolean, default: false },
  position: {
    type: Object,
    default: undefined
  },
  size: {
    type: Object,
    default: undefined
  }
})
const emit = defineEmits(['update:minIs'])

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
  element: null,
  position,
  title: props.title,
  icon: props.icon,
  iconRenderer,
  minimized: props.minIs,
  maximized: false,
  zIndex: 1,
  setMinIs: null,
  restore: null
})

watch(() => props.title, (value) => { item.title = value })
watch(() => props.icon, (value) => { item.icon = value })

let hasMoved = false
let hasResized = false
let autoMinimized = false
let hasInitialLayout = false
let resizeObserver

const setMinIs = (value, notify = true) => {
  if (item.minimized === value) return
  item.minimized = value
  if (notify) emit('update:minIs', value)
}

const restore = async () => {
  const wasAutoMinimized = autoMinimized
  setMinIs(false)

  if (wasAutoMinimized) {
    await nextTick()
    const workspace = element.value?.parentElement
    const bounds = workspace?.getBoundingClientRect()
    const measuredSize = element.value?.getBoundingClientRect()
    if (bounds && measuredSize) {
      const width = typeof size.width === 'number' ? size.width : measuredSize.width
      const height = typeof size.height === 'number' ? size.height : measuredSize.height
      position.x = Math.min(position.x, Math.max(0, bounds.width - width))
      position.y = Math.min(24, Math.max(0, bounds.height - height))
    }
    autoMinimized = false
    hasMoved = true
  }
}

item.setMinIs = setMinIs
item.restore = restore

watch(() => props.minIs, (value) => {
  if (!value && autoMinimized) {
    autoMinimized = false
    hasMoved = false
  }
  setMinIs(value, false)
  if (!value) nextTick(updateAutomaticLayout)
})

const updateAutomaticLayout = () => {
  if (hasInitialLayout) return

  const workspace = element.value?.parentElement
  if (!workspace || item.minimized) return

  const bounds = workspace.getBoundingClientRect()
  if (!bounds.width || !bounds.height) return
  hasInitialLayout = true

  const inset = 24
  const gap = 24
  const availableWidth = Math.max(0, bounds.width - inset * 2)
  const availableHeight = Math.max(0, bounds.height - inset * 2)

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
    const maxX = Math.max(0, bounds.width - layoutWidth)
    const automaticPosition = {
      x: layoutWidth >= bounds.width - 1 ? 0 : inset,
      y: layoutHeight >= bounds.height - 1 ? 0 : inset
    }
    const itemIndex = context.items.value.findIndex((candidate) => candidate.id === item.id)
    const previousItems = itemIndex < 0
      ? []
      : context.items.value.slice(0, itemIndex).filter((candidate) => !candidate.minimized)
    const previousItem = previousItems.at(-1)

    if (previousItem?.element) {
      const previousBounds = previousItem.element.getBoundingClientRect()
      const nextX = previousItem.position.x + previousBounds.width + gap
      const previousRowItems = previousItems.filter(
        (candidate) => Math.abs(candidate.position.y - previousItem.position.y) < 1 && candidate.element
      )

      if (nextX + layoutWidth <= bounds.width - inset) {
        automaticPosition.x = nextX
        automaticPosition.y = previousItem.position.y
      } else {
        const rowBottom = Math.max(...previousRowItems.map((candidate) => {
          return candidate.position.y + candidate.element.getBoundingClientRect().height
        }))
        automaticPosition.y = rowBottom + gap
      }
    }

    if (props.position?.x == null) {
      position.x = Math.min(automaticPosition.x, maxX)
    }
    if (props.position?.y == null) {
      position.y = automaticPosition.y
    }
  }

  const measuredSize = element.value.getBoundingClientRect()
  const layoutWidth = typeof size.width === 'number' ? size.width : measuredSize.width
  const layoutHeight = typeof size.height === 'number' ? size.height : measuredSize.height
  if (position.x + layoutWidth > bounds.width + 1 || position.y + layoutHeight > bounds.height + 1) {
    autoMinimized = true
    setMinIs(true)
  }
}

const itemStyle = computed(() => ({
  left: item.maximized ? '0px' : `${position.x}px`,
  top: item.maximized ? '0px' : `${position.y}px`,
  width: item.maximized ? '100%' : typeof size.width === 'number' ? `${size.width}px` : size.width,
  height: item.maximized ? '100%' : typeof size.height === 'number' ? `${size.height}px` : size.height,
  zIndex: item.zIndex
}))

const setDockTransform = (element) => {
  const dockIcon = document.getElementById(`${item.id}-toolbar`)
  if (!dockIcon) return

  const itemBounds = element.getBoundingClientRect()
  const dockBounds = dockIcon.getBoundingClientRect()
  element.style.setProperty('--kbox-dock-x', `${dockBounds.left + dockBounds.width / 2 - itemBounds.left - itemBounds.width / 2}px`)
  element.style.setProperty('--kbox-dock-y', `${dockBounds.top + dockBounds.height / 2 - itemBounds.top - itemBounds.height / 2}px`)
}

const activate = () => context.activateItem(item.id)
const minimize = () => setMinIs(true)
const toggleMaximize = () => { item.maximized = !item.maximized }

onMounted(() => {
  item.element = markRaw(element.value)
  context.registerItem(item)
  updateAutomaticLayout()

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
  <Transition name="kbox-window" @before-leave="setDockTransform">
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
        <slot name="head-ope"></slot>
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
  </Transition>
</template>