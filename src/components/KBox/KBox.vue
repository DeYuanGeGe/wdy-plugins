<script setup>
import { provide, ref } from 'vue'
import ToolBar from '../ToolBar/index.js'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'

defineOptions({ name: 'KBox' })

const items = ref([])
let nextZIndex = 1

const registerItem = (item) => {
  items.value.push(item)
  activateItem(item.id)
}

const unregisterItem = (id) => {
  items.value = items.value.filter((item) => item.id !== id)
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
}

provide(KBOX_CONTEXT, { items, registerItem, unregisterItem, activateItem, restoreItem })
</script>

<template>
  <div class="kbox">
    <div class="kbox__content">
      <slot />
    </div>
    <ToolBar />
  </div>
</template>