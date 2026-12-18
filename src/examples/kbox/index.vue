<script setup>
import './style.css'
import "@wdy90/kbox/style.css";
import { computed, ref, watch } from 'vue';
import { KBox, KBoxItem } from '@wdy90/kbox'

const THEMES = [
  { key: 'ep-dark', label: 'Element Plus 暗色' },
  { key: 'light', label: '浅色' },
  { key: 'night', label: '森林暗色' },
]

const themeIndex = ref(0)
const theme = computed(() => THEMES[themeIndex.value].key)
const nextLabel = computed(() => THEMES[(themeIndex.value + 1) % THEMES.length].label)

const cycleTheme = () => {
  themeIndex.value = (themeIndex.value + 1) % THEMES.length
}

// 人工初始化的布局：左列一整块贯穿三行，右列三块竖排
const DEFAULT_LAYOUT = {
  axis: 'y',
  sizes: [2, 1],
  children: [
    { name: 'quick-3' },
    {
      axis: 'x',
      sizes:[1,.5,.5],
      children: [{ name: 'quick-4' }, { name: 'activity' }, { name: 'overview' }]
    }
  ]
}

const STORAGE_KEY = 'kbox-playground-layout'

const readLayout = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || DEFAULT_LAYOUT
  } catch {
    return DEFAULT_LAYOUT
  }
}

const layout = ref(readLayout())

// 深度监听布局变化，存回 localStorage
watch(layout, (next) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next ?? ''))
}, { deep: true })
</script>

<template>
  <main class="playground" :class="`playground--${theme}`">
    <header class="playground__header">
      <div class="brand-mark">K</div>
      <div>
        <p class="eyebrow">LAYOUT WORKSPACE</p>
        <h1>KBox</h1>
      </div>
      <button class="theme-toggle" type="button" @click="cycleTheme">
        {{ nextLabel }}
      </button>
      <span class="playground__hint">拖动标题栏排列窗口</span>
    </header>

    <KBox class="workspace" v-model:layout="layout">
      <KBoxItem name="overview" title="项目概览-1" icon="01">
        <template #icon>
          <span class="demo-item-icon">P</span>
        </template>
        <template #head-ope>
          <button>Hello</button>
        </template>
        <div class="overview">
          <div class="overview__value">12<span> 个组件</span></div>
          <p>工作区窗口可以自由移动、最小化或最大化。</p>
          <div class="overview__meter"><span /></div>
          <small>组件库开发进度 <b>68%</b></small>
        </div>
      </KBoxItem>

      <KBoxItem name="activity" title="最近活动-2" icon="02">
        <ul class="activity-list">
          <li><span class="activity-dot activity-dot--green" /> ToolBar 状态同步 <time>刚刚</time></li>
          <li><span class="activity-dot activity-dot--amber" /> KBoxItem 交互完成 <time>2 分钟前</time></li>
          <li><span class="activity-dot activity-dot--coral" /> 工作区初始化 <time>今天</time></li>
        </ul>
      </KBoxItem>

      <KBoxItem name="quick-3" title="快捷操作-3" icon="03">
        <div class="quick-actions">
          <button type="button">新建面板</button>
          <button type="button">打开设置</button>
        </div>
      </KBoxItem>

      <KBoxItem name="quick-4" title="快捷操作-4" icon="04">
        <div class="quick-actions">
          <button type="button">新建面板</button>
          <button type="button">打开设置</button>
        </div>
      </KBoxItem>
    </KBox>
  </main>
</template>
