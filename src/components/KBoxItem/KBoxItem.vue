<script setup>
import interact from 'interactjs'
import { computed, defineComponent, inject, markRaw, onBeforeUnmount, onMounted, reactive, ref, useId, useSlots, watch } from 'vue'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'

defineOptions({ name: 'KBoxItem' })

const props = defineProps({
  title: { type: String, default: 'Untitled window' },
  icon: { type: String, default: '' },
  minIs: { type: Boolean, default: false },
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
const size = reactive({ width: props.size?.width ?? 320, height: props.size?.height ?? 220 })
const resizedWidth = ref(false)
const ignoreSizeProps = ref(false)
const widthIsSet = computed(() =>
  !ignoreSizeProps.value && (props.size?.width != null || resizedWidth.value)
)
const item = reactive({
  id: `kbox-item-${useId()}`,
  element: null,
  order: 0,
  title: props.title,
  icon: props.icon,
  iconRenderer,
  minimized: props.minIs,
  maximized: false,
  fullRow: false,
  zIndex: 1,
  autoMinimized: false,
  heightLocked: props.size?.height != null,
  layoutHeight: null,
  setMinIs: null,
  restore: null,
  setFullRow: null,
  setLayoutHeight: null,
  getHeight: null
})

watch(() => props.title, (value) => { item.title = value })
watch(() => props.icon, (value) => { item.icon = value })
watch(() => props.size, (value) => {
  ignoreSizeProps.value = false
  if (value?.height != null && value.height !== size.height) {
    size.height = value.height
    item.heightLocked = true
  }
}, { deep: true })

const setMinIs = (value, notify = true) => {
  if (item.minimized === value) return
  item.minimized = value
  if (notify) emit('update:minIs', value)
}

const restore = () => {
  item.autoMinimized = false
  setMinIs(false)
  context.checkOverflow()
}

item.setMinIs = setMinIs
item.restore = restore
item.setFullRow = (value) => {
  item.fullRow = value
  ignoreSizeProps.value = !value
  if (!value) resizedWidth.value = false
}
item.setLayoutHeight = (value) => {
  if (item.layoutHeight === value) return
  item.layoutHeight = value
}
item.getHeight = () => Number(size.height) || 0

watch(() => props.minIs, (value) => {
  if (!value) item.autoMinimized = false
  setMinIs(value, false)
  if (!value) context.checkOverflow()
})

const cssSize = (value) => typeof value === 'number' ? `${value}px` : value
const itemStyle = computed(() => ({
  order: item.order,
  width: widthIsSet.value ? cssSize(size.width) : undefined,
  height: item.layoutHeight != null
    ? cssSize(item.layoutHeight)
    : item.heightLocked ? cssSize(size.height) : undefined,
  flex: item.fullRow ? '0 0 100%' : widthIsSet.value ? `0 0 ${cssSize(size.width)}` : '1 1 0',
  zIndex: item.zIndex
}))

const activate = () => context.activateItem(item.id)
const minimize = () => setMinIs(true)
const toggleMaximize = () => {
  item.maximized = !item.maximized
  item.fullRow = item.maximized
  context.checkOverflow()
}

onMounted(() => {
  item.element = markRaw(element.value)
  context.registerItem(item)

  const interaction = interact(element.value)
  interaction.draggable({
    allowFrom: '.kbox-item__header',
    ignoreFrom: 'button',
    listeners: {
      start() { context.dragState.sourceId = item.id },
      move(event) { context.updateDockTarget(item.id, event.clientX, event.clientY) },
      end() { context.finishDock(item.id) }
    }
  })
  interaction.resizable({
    edges: {
      right: '.kbox-item__resize-handle--right',
      bottom: '.kbox-item__resize-handle--bottom'
    },
    modifiers: [
      interact.modifiers.restrictEdges({ outer: 'parent' }),
      interact.modifiers.restrictSize({ min: { width: 240, height: 160 } })
    ],
    listeners: {
      move(event) {
        if (item.maximized) return
        if (event.edges.right) {
          resizedWidth.value = true
          size.width = event.rect.width
          item.fullRow = false
        }
        if (event.edges.bottom) {
          item.heightLocked = true
          size.height = Math.max(160, event.rect.height)
        }
        context.checkOverflow()
      }
    }
  })
})

onBeforeUnmount(() => {
  context.unregisterItem(item.id)
  if (element.value) interact(element.value).unset()
})
</script>

<template>
  <Transition name="kbox-window" @after-leave="context.onItemMinimizeComplete">
    <section
      ref="element"
      class="kbox-item"
      :class="{
        'kbox-item--maximized': item.maximized,
        'kbox-item--dragging': context.dragState.sourceId === item.id,
        'kbox-item--drop-target': context.dragState.targetId === item.id
      }"
      :data-drop-side="context.dragState.targetId === item.id ? context.dragState.side : null"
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
      <button class="kbox-item__resize-handle kbox-item__resize-handle--right" type="button" title="调整面板宽度" aria-label="调整面板宽度" />
      <button class="kbox-item__resize-handle kbox-item__resize-handle--bottom" type="button" title="调整面板高度" aria-label="调整面板高度" />
    </section>
  </Transition>
</template>