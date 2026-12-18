<script setup>
import { computed, defineComponent, inject, markRaw, onBeforeUnmount, onMounted, reactive, ref, useId, useSlots, watch } from 'vue'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'

defineOptions({ name: 'KBoxItem' })

const props = defineProps({
  name: { type: String, default: '' },
  title: { type: String, default: 'Untitled window' },
  icon: { type: String, default: '' },
  minIs: { type: Boolean, default: false },
  size: { type: Object, default: undefined }
})

const emit = defineEmits(['update:minIs'])

const context = inject(KBOX_CONTEXT)
if (!context) throw new Error('KBoxItem must be used inside KBox.')

const slots = useSlots()
const element = ref(null)
const iconRenderer = slots.icon
  ? markRaw(defineComponent({ name: 'KBoxItemIcon', setup: () => () => slots.icon() }))
  : null

const item = reactive({
  id: `kbox-item-${useId()}`,
  element: null,
  order: 0,
  name: props.name,
  title: props.title,
  icon: props.icon,
  iconRenderer,
  minimized: props.minIs,
  maximized: false,
  autoMinimized: false,
  pinned: false,
  zIndex: 1,
  setMinIs: null,
  restore: null
})

const setMinIs = (value, notify = true) => {
  if (item.minimized === value) return
  item.minimized = value
  if (!value) item.autoMinimized = false
  else item.pinned = false
  if (notify) emit('update:minIs', value)
  context.relayout()
  // 让 KBox 把最新的 minimized 状态发出去，供外部持久化
  if (typeof context.notifyLayoutChange === 'function') context.notifyLayoutChange()
}

const restore = () => {
  item.autoMinimized = false
  // 用户显式还原：不再参与自动最小化，先保证能显示出来
  item.pinned = true
  setMinIs(false)
}

item.setMinIs = setMinIs
item.restore = restore

const rect = computed(() => context.rects.value[item.id] ?? null)
const visible = computed(() => !item.minimized && rect.value !== null)
const dropSide = computed(() => (
  context.dragState.targetId === item.id ? context.dragState.side : null
))
const dragging = computed(() => context.dragState.sourceId === item.id)

const itemStyle = computed(() => {
  const current = rect.value
  if (!current) return { left: '0px', top: '0px', width: '0px', height: '0px' }
  return {
    left: `${current.x}px`,
    top: `${current.y}px`,
    width: `${current.w}px`,
    height: `${current.h}px`
  }
})

const activate = () => context.activateItem(item.id)
const minimize = () => setMinIs(true)

const toggleMaximize = () => {
  item.maximized = !item.maximized
  context.activateItem(item.id)
  context.relayout()
}

const onHeaderPointerDown = (event) => {
  if (event.button !== 0) return
  if (event.target.closest('button')) return
  event.preventDefault()
  activate()

  const startX = event.clientX
  const startY = event.clientY
  let started = false

  const move = (moveEvent) => {
    if (!started) {
      if (Math.abs(moveEvent.clientX - startX) + Math.abs(moveEvent.clientY - startY) < 4) return
      started = true
      context.startDrag(item.id)
      document.body.classList.add('kbox-dragging')
    }
    context.updateDockTarget(item.id, moveEvent.clientX, moveEvent.clientY)
  }

  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', stop)
    window.removeEventListener('pointercancel', stop)
    document.body.classList.remove('kbox-dragging')
    if (started) context.finishDock(item.id)
  }

  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
}

watch(() => props.title, (value) => { item.title = value })
watch(() => props.icon, (value) => { item.icon = value })
watch(() => props.minIs, (value) => setMinIs(value, false))

onMounted(() => {
  item.element = element.value
  context.registerItem(item)
})

onBeforeUnmount(() => {
  context.unregisterItem(item.id)
})
</script>

<template>
  <Transition name="kbox-window">
    <section
      ref="element"
      v-show="visible"
      class="kbox-item"
      :class="{
        'kbox-item--maximized': item.maximized,
        'kbox-item--dragging': dragging
      }"
      :style="itemStyle"
      @pointerdown="activate"
    >
      <header class="kbox-item__header" @pointerdown="onHeaderPointerDown">
        <span class="kbox-item__mark" aria-hidden="true">
          <component :is="item.iconRenderer" v-if="item.iconRenderer" />
          <template v-else>{{ item.icon || item.title.slice(0, 1) }}</template>
        </span>
        <strong class="kbox-item__title">{{ item.title }}</strong>
        <slot name="head-ope"></slot>
        <div class="kbox-item__controls">
          <button
            type="button"
            class="kbox-item__button"
            title="最小化"
            aria-label="最小化"
            @pointerdown.stop
            @click.stop="minimize"
          >
            &#8211;
          </button>
          <button
            type="button"
            class="kbox-item__button"
            :title="item.maximized ? '还原' : '最大化'"
            :aria-label="item.maximized ? '还原' : '最大化'"
            @pointerdown.stop
            @click.stop="toggleMaximize"
          >
            {{ item.maximized ? '\u25a3' : '\u25a1' }}
          </button>
        </div>
      </header>

      <div class="kbox-item__body">
        <slot />
      </div>

      <div
        v-if="dropSide"
        class="kbox-item__drop"
        :class="`kbox-item__drop--${dropSide}`"
        aria-hidden="true"
      />
    </section>
  </Transition>
</template>
