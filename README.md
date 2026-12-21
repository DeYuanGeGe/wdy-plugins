# @wdy-plugins

一个基于 Vue 3 + Vite 的组件库，包含布局组件和图片裁剪组件。

## 项目结构

```
@wdy-plugins
├── packages/
│   ├── Kbox/        # 布局容器组件
│   └── Kcropper/    # 图片裁剪组件
└── src/
    └── examples/    # 示例代码
```

## 组件

### KBox - 布局容器组件

灵活的 Vue 3 布局容器组件，支持拖拽调整面板大小、面板最小化、布局保存与恢复等功能。

**主要特性：**

- 拖拽调整面板大小
- 面板最小化/最大化
- 布局保存与恢复
- 工具栏集成
- 响应式布局

**安装**

```bash
pnpm install @wdy90/kbox
```

**使用**

```vue
<script setup>
import { KBox, KBoxItem } from "@wdy90/kbox";
</script>

<template>
	<KBox>
		<KBoxItem title="面板1">内容1</KBoxItem>
		<KBoxItem title="面板2">内容2</KBoxItem>
	</KBox>
</template>
```

### Kcropper - 图片裁剪组件

#### 跳转到github预览：[https://deyuangege.github.io/wdy-plugins/](https://deyuangege.github.io/wdy-plugins/)

功能完善的图片裁剪对话框组件，支持多种裁剪模式和交互方式。

**主要特性：**

- 自由裁剪
- 预设比例裁剪（16:9, 4:3, 1:1 等）
- 拖拽调整裁剪区域
- 实时预览
- 阈值调整
- 样式定制

**安装**

```bash
pnpm install @wdy90/kcropper
```

**使用**

```vue
<script setup>
import { KCropper } from "@wdy90/kcropper";
</script>

<template>
	<KCropper v-model:visible="visible" :src="imageUrl" @confirm="handleConfirm" />
</template>
```

## 开发

### 环境要求

- Node.js >= 16
- pnpm >= 7

### 安装依赖

```sh
pnpm install
```

### 开发模式

启动开发服务器：

```sh
pnpm dev
```

### 构建生产版本

```sh
pnpm build
```

## 技术栈

- Vue 3
- Vite
- TypeScript

## 推荐 IDE 配置

[VS Code](https://code.visualstudio.com/) + [Vue - Official](https://marketplace.visualstudio.com/items?itemName=Vue.volar)（请禁用 Vetur）

## 推荐浏览器

- Chromium 内核浏览器（Chrome、Edge、Brave 等）：
  - [Vue.js devtools](https://chromewebstore.google.com/detail/vuejs-devtools/nhdogjmejiglipccpnnnanhbledajbpd)
- Firefox：
  - [Vue.js devtools](https://addons.mozilla.org/en-US/firefox/addon/vue-js-devtools/)

## 许可证

MIT
