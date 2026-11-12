# KBox

KBox 是一个 Vue 3 分屏工作区组件，布局基于**嵌套分割树**实现，交互思路参考 VS Code：把面板标题栏拖到另一个面板的边缘即可在该侧切出新列或新行（左右 → 列，上下 → 行），拖到中心则交换两个面板；拖动面板之间的分割条按比例调整相邻两块，最大化后面板铺满整个工作区。

## 安装

```sh
pnpm add @wdy90/kbox
```

在应用入口引入一次样式：

```js
import '@wdy90/kbox/style.css'
```

## 快速上手

```vue
<script setup>
import { KBox, KBoxItem } from '@wdy90/kbox'
</script>

<template>
	<div class="workspace">
		<KBox>
			<KBoxItem title="项目概览" name="overview">
				<template #icon>
					<MyIcon />
				</template>
				<p>面板内容</p>
			</KBoxItem>
		</KBox>
	</div>
</template>

<style>
.workspace {
	width: 100%;
	height: 600px;
}
</style>
```

`KBox` 也支持通过默认导出全局安装：`app.use(KBoxPlugin)`。

### 基本约定

- `KBoxItem` 必须放在 `KBox` 内部
- 工具栏内置于 `KBox`，最小化的面板会收进工具栏，点击图标即可还原
- `icon` 属性用于文字图标，`#icon` 插槽用于图标组件；同一份内容会同时用在面板头部和工具栏
- 用 `minIs` 或 `v-model:min-is` 控制最小化状态；空间不足、达不到最小尺寸的面板会自动最小化进工具栏
- `size` 仅为兼容旧 API 保留，不再参与几何计算——面板矩形完全由分割树决定，需要调整请用分割条或停靠

### 交互一览

| 操作 | 效果 |
| --- | --- |
| 拖标题栏到目标面板左/右边缘 | 在该侧切出新列 |
| 拖标题栏到目标面板上/下边缘 | 在该侧切出新行 |
| 拖标题栏到目标面板中心 | 交换两个面板 |
| 拖面板之间的分割条 | 按比例调整相邻两块 |
| 标题栏的最小化按钮 | 收起面板，空间交还给兄弟节点 |
| 标题栏的最大化按钮 | 铺满整个工作区 |

## 布局

### 核心概念

`KBox` 记录的不是坐标，也不是"第几行第几列"，而是**把工作区一层层切开的过程**。每切开一次，就对应一个节点。因此只有两种节点：

```js
{ name: 'overview' }                                  // 叶子：一块放一个面板
{ axis: 'x' | 'y', sizes: [...], children: [...] }   // 分支：把当前这块再切成几块
```

| 字段 | 含义 |
| --- | --- |
| `axis: 'x'` | 子块**左右并排**，有几个 children 就是几列 |
| `axis: 'y'` | 子块**上下堆叠**，有几个 children 就是几行 |
| `sizes` | 同级子块之间的**相对权重**，不是像素；省略则全为 1（均分） |
| `children` | 子块列表，顺序即从左到右 / 从上到下的顺序；每一项可以再是一个分支，继续切 |
| `name` | 对应 `KBoxItem` 的 `name` |

`sizes` 只与**同一层的兄弟块**比较，每一层各自计算比例，并且会自动适配容器尺寸。

### 解读一份 layout

```js
const layout = {
	axis: 'x',
	sizes: [1.142, 2.857],
	children: [
		{ name: 'quick-3' },
		{
			axis: 'y',
			sizes: [0.5, 0.5, 1],
			children: [{ name: 'quick-4' }, { name: 'overview' }, { name: 'activity' }]
		}
	]
}
```

**第一步**：根节点 `axis: 'x'`，把整个工作区左右切成两列，宽度按 `1.142 : 2.857`（约 2 : 5）。

```
┌───────────┬─────────────────────────────┐
│           │                             │
│  quick-3  │   ← 第二个子块，内部继续切    │
│           │                             │
└───────────┴─────────────────────────────┘
```

**第二步**：第二个子块是 `axis: 'y'`，在它内部上下切成三行，高度按 `0.5 : 0.5 : 1`（25% / 25% / 50%）。

```
┌───────────┬─────────────────────────────┐
│           │  quick-4      (0.5 → 25%)   │
│  quick-3  ├─────────────────────────────┤
│           │  overview     (0.5 → 25%)   │
│           ├─────────────────────────────┤
│           │  activity     (1   → 50%)   │
└───────────┴─────────────────────────────┘
```

对应的模板：

```vue
<KBox :layout="layout">
	<KBoxItem name="quick-3" title="快捷操作" icon="03" />
	<KBoxItem name="quick-4" title="快捷操作" icon="04" />
	<KBoxItem name="overview" title="项目概览" icon="01" />
	<KBoxItem name="activity" title="最近活动" icon="02" />
</KBox>
```

> `KBoxItem` 在模板里的书写顺序**不影响**布局，位置完全由 `name` 在 `layout` 中出现的位置决定。

### 画布局的三步

1. **整体先怎么切？** 左右切用 `axis: 'x'`，上下切用 `axis: 'y'`
2. **某一块还要不要继续切？** 把对应项替换成新的 `{ axis, children }`
3. **切到不能再切？** 换成 `{ name: '面板名' }`

### 常用示例

**左右两列等宽**

```js
{ axis: 'x', children: [{ name: 'a' }, { name: 'b' }] }
```

**左窄右宽（1 : 3）**

```js
{ axis: 'x', sizes: [1, 3], children: [{ name: 'sidebar' }, { name: 'main' }] }
```

**标准 2 × 2**

```js
{
	axis: 'y',                                                   // 先上下分两行
	children: [
		{ axis: 'x', children: [{ name: 'a' }, { name: 'b' }] },  // 第一行再左右切
		{ axis: 'x', children: [{ name: 'c' }, { name: 'd' }] }
	]
}
```

**上下两块，上面再分三列**

```js
{
	axis: 'y',
	sizes: [2, 1],
	children: [
		{ axis: 'x', sizes: [1, 1, 2], children: [{ name: 'a' }, { name: 'b' }, { name: 'c' }] },
		{ name: 'console' }
	]
}
```

### 规则与边界

| 情况 | 行为 |
| --- | --- |
| `name` 找不到对应面板 | 忽略该节点，其余照常 |
| 面板有 `name` 但没写进 `layout` | 自动补位（追加到底部），不会丢面板 |
| 分支下只剩 1 个子节点 | 自动折叠，不产生多余的分割条 |
| `sizes` 未写或长度不足 | 缺的部分按 1 处理 |
| 容器尺寸变化 | 按比例缩放，布局不变形 |
| 用户拖拽或拖过分割条之后 | **以用户操作结果为准**，`layout` 不再回写 |
| 面板在网格建好之后才挂载 | 走自动落位，`layout` 对它不生效 |

`layout` 只在首次构建网格时读取一次，之后由交互驱动。

### 保存与恢复

`layout` 是入参，`getLayout()` 是出参，**两者格式完全一致**，可以直接回填实现持久化。`KBox` 在停靠完成、分割条拖拽结束、面板移除时触发 `layout-change` 事件，payload 就是最新的布局对象：

```vue
<KBox :layout="layout" ref="workspace" @layout-change="save">
	<KBoxItem name="overview" title="项目概览" icon="01" />
	<KBoxItem name="activity" title="最近活动" icon="02" />
</KBox>
```

```js
const workspace = ref(null)
const layout = ref(JSON.parse(localStorage.getItem('kbox-layout') || 'null'))

const save = (next) => {
	localStorage.setItem('kbox-layout', JSON.stringify(next))
}
// 也可以主动读取：workspace.value.getLayout()
```

把保存下来的对象再次传给 `layout`，下次打开就是用户离开时的样子——包括哪些面板处于最小化、哪些是激活态，也会在叶子节点上以 `minimized: true` 一并保存。

> 面板务必给 `name`：没有 `name` 的叶子会导出成 `{ id }`，而 `id` 是组件内部生成的，只能在当前页面会话内往返，刷新后无法对上。

## 样式定制

KBox 是布局组件，刻意只占有最少的视觉表现：`KBox` 和 `KBoxItem` **不绘制任何背景**，宿主容器的底色会直接透出。只有面板头部、面板文字及其最小化/最大化按钮、工具栏图标带颜色，且全部由 CSS 变量驱动。

在 `KBox` 实例或任意祖先元素上覆盖变量，即可只给某个工作区换肤：

```css
.theme-dark {
	--kbox-text-color: #edf4ef;
	--kbox-header-bg: #303e37;
	--kbox-button-color: #b4c3ba;
	--kbox-button-hover-color: #ffffff;
	--kbox-toolbar-bg: rgb(33 46 39 / 94%);
	--kbox-toolbar-icon-color: #9ed5b5;
	--kbox-toolbar-icon-hover-bg: #405a49;
	--kbox-toolbar-icon-active-bg: #9ed5b5;
	--kbox-toolbar-icon-active-color: #202b27;
}
```

可用变量：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `--kbox-text-color` | 面板文字颜色；同时作为面板边框、分割线、头部下边框、拖拽落点高亮的派生基色 | `#1d302b` |
| `--kbox-header-bg` | 面板头部背景 | `#eef3ef` |
| `--kbox-button-color` | 最小化 / 最大化按钮图标颜色 | `#52635c` |
| `--kbox-button-hover-color` | 最小化 / 最大化按钮 hover 时的图标颜色 | `#1d302b` |
| `--kbox-toolbar-bg` | 工具栏背景（tooltip 与激活图标的描边环也复用它） | `rgb(255 255 255 / 94%)` |
| `--kbox-toolbar-icon-color` | 工具栏图标默认 / 最小化状态的颜色 | `#286347` |
| `--kbox-toolbar-icon-hover-bg` | 工具栏图标 hover 背景 | `#d9e9df` |
| `--kbox-toolbar-icon-active-bg` | 工具栏图标激活背景 | `#286347` |
| `--kbox-toolbar-icon-active-color` | 工具栏图标激活时的图标颜色 | `#fff` |

边框、分割线和拖拽高亮都由 `--kbox-text-color` 经 `color-mix()` 混合得到，所以改这一个变量就能整体换色。需要更细的控制时，可以在 `.kbox` 或 `.kbox-item` 上直接设置 `color`，所有派生线条会跟随 `currentColor`。

## 开发

```sh
pnpm install
pnpm dev
pnpm build
```
