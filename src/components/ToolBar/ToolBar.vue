<!--工具栏组件-->
<script setup>
import { computed, inject } from 'vue'
import { KBOX_CONTEXT } from '../../utils/kboxContext.js'

defineOptions({ name: 'KToolBar' })

const context = inject(KBOX_CONTEXT, null)
const minimizedItems = computed(() => context?.items.value.filter((item) => item.minimized) ?? [])
</script>

<template>
  <div class="k-toolbar" role="toolbar" aria-label="最小化的窗口">
    <button
      v-for="item in minimizedItems"
      :key="item.id"
      class="k-toolbar__item"
      type="button"
      :data-tooltip="item.title"
      :aria-label="`恢复 ${item.title}`"
      @click="context.restoreItem(item.id)"
    >
      <span class="k-toolbar__icon" aria-hidden="true">
        <component v-if="item.iconRenderer" :is="item.iconRenderer" />
        <template v-else>{{ item.icon || item.title.slice(0, 1) }}</template>
      </span>
    </button>
    <slot />
  </div>
</template>
