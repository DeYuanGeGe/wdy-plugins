<!--工具栏组件-->
<script setup>
import { computed, inject, onBeforeUnmount } from 'vue'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'

defineOptions({ name: 'KToolBar' })

const context = inject(KBOX_CONTEXT, null)
const toolbarItems = computed(() => context?.items.value ?? [])
const activeItemId = computed(() => {
  return toolbarItems.value
    .filter((item) => !item.minimized)
    .reduce((topItem, item) => !topItem || item.zIndex > topItem.zIndex ? item : topItem, null)?.id ?? null
})

const clickStates = new Map()

const selectItem = (item, event) => {
  if (!context) return

  if (event.detail === 1 || !clickStates.has(item.id)) {
    const previousState = clickStates.get(item.id)
    if (previousState) clearTimeout(previousState.timeout)
    const clickState = {
      minimized: item.minimized,
      timeout: setTimeout(() => clickStates.delete(item.id), 1000)
    }
    clickStates.set(item.id, clickState)
  }

  if (item.minimized) context.restoreItem(item.id)
  else context.activateItem(item.id)
}

const showItem = (item) => {
  const clickState = clickStates.get(item.id)
  if (clickState) clearTimeout(clickState.timeout)
  clickStates.delete(item.id)

  const shouldShow = clickState ? clickState.minimized : item.minimized
  if (shouldShow) context.restoreItem(item.id)
  else if (item.setMinIs) item.setMinIs(true)
  else item.minimized = true
}

onBeforeUnmount(() => {
  clickStates.forEach(({ timeout }) => clearTimeout(timeout))
})

</script>

<template>
  <div class="k-toolbar" role="toolbar" aria-label="KBox 窗口">
    <button
      v-for="item in toolbarItems"
      :key="item.id"
      :id="`${item.id}-toolbar`"
      class="k-toolbar__item"
      :class="{
        'k-toolbar__item--active': item.id === activeItemId,
        'k-toolbar__item--minimized': item.minimized
      }"
      type="button"
      :data-tooltip="item.title"
      :aria-label="item.minimized ? `恢复 ${item.title}` : item.id === activeItemId ? `${item.title}，当前窗口` : `切换到 ${item.title}`"
      :aria-pressed="item.id === activeItemId"
      @click="selectItem(item, $event)"
      @dblclick="showItem(item)"
    >
      <span class="k-toolbar__icon" aria-hidden="true">
        <component v-if="item.iconRenderer" :is="item.iconRenderer" />
        <template v-else>{{ item.icon || item.title.slice(0, 1) }}</template>
      </span>
    </button>
    <slot />
  </div>
</template>
