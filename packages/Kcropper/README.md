# @wdy90/kcropper

基于 Canvas 的图片去白纸背景 + 区域裁剪**核心画布组件**（headless）。
主要用于签名图片处理：白纸部分变透明、纯黑文字保留，可框选裁剪出签名区域。

**组件只渲染 canvas 核心区域**——弹框、阈值滑块、确认按钮等控制 UI 全部由业务侧自行实现，通过 props 传入、events/expose 取出数据。

零外部依赖，Vue 3.5+。

## 安装

```bash
pnpm add @wdy90/kcropper
# or
yarn add @wdy90/kcropper
```

## 使用

```vue
<template>
  <!-- 弹框与控制区由业务侧实现，这里用普通遮罩 div 演示 -->
  <div v-if="open" class="my-modal" @click.self="open = false">
    <div class="my-modal__body">
      <!-- 组件本体：给 source / threshold，容器要指定高度 -->
      <KCropper
        ref="cropperRef"
        style="height: 320px"
        :source="source"
        :threshold="threshold"
        @selection-change="onSelectionChange"
      />

      <!-- 业务侧控制区 -->
      <input v-model.number="threshold" type="range" min="0" max="255" />
      <button @click="onConfirm">确认</button>
    </div>
  </div>

  <!-- 也可以直接从文件选择器喂 File 对象 -->
  <input type="file" accept="image/*" @change="onPickFile" />
</template>

<script setup>
import { ref } from 'vue'
import { KCropper } from '@wdy90/kcropper'
import '@wdy90/kcropper/style.css'

const open = ref(false)
const source = ref('')        // 可以是 URL / base64 / File
const threshold = ref(180)
const selection = ref(null)

const onPickFile = (e) => {
  source.value = e.target.files[0]  // 直接赋 File
  open.value = true
}

const onSelectionChange = (rect) => {
  selection.value = rect  // 原始图片像素坐标，清除时为 null
}

const onConfirm = async () => {
  const file = await cropperRef.value.getResult()  // 处理后的 PNG File
  // 上传 / 下载 / 转 base64 ...
}
</script>
```

组件挂载后立即加载 `source` 并渲染处理预览；外层容器**必须给定高度**，canvas 按容器尺寸自适应（图片 contain 居中绘制）。

## Props

| 属性 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `source` | `string \| File` | `''` | 图片来源——http(s) URL、base64 / data: URL、或 File 对象（文件选择器选出来的直接传即可）。变化时自动重新加载 |
| `threshold` | `number` | `180` | 黑白分界阈值 0–255，由业务侧控制，变化时自动重绘预览（120ms 防抖） |

## Emits

| 事件 | 参数 | 说明 |
|---|---|---|
| `selection-change` | `{ x, y, width, height } \| null` | 选区变化；坐标为**原始图片像素**（与导出结果精确对应），清除时为 `null` |
| `loaded` | `{ width, height }` | 图片加载成功 |
| `error` | `Error` | 图片加载失败 |

## Expose（模板 ref 方法）

| 方法 | 签名 | 说明 |
|---|---|---|
| `getResult` | `() => Promise<File>` | 按当前阈值 + 选区导出 PNG File（原始像素精度），业务侧用它对接自己的确认按钮/上传流程 |
| `clearSelection` | `() => void` | 清除当前裁剪选区 |

## 交互（canvas 核心区内置）

| 操作 | 说明 |
|---|---|
| 在 canvas 上拖动 | 创建裁剪选区 |
| 拖 4 个角把手 | 调整选区大小 |
| 点击选区外 | 清除当前选区，同时开始画新框 |
| 点击选区内拖动 | 整体移动选区 |

## Utils

两个独立的纯函数，不依赖组件，可直接在业务代码中使用：

### `applyCutout(canvas, img, threshold?)`

在已有 canvas 上对图片做二值化：白纸/浅色背景 → 透明，深色文字 → 纯黑。
**同步执行**，用于实时预览。

```js
import { applyCutout } from '@wdy90/kcropper'

const canvas = document.createElement('canvas')
const img = new Image()
img.onload = () => {
  applyCutout(canvas, img, 180)  // 同步修改 canvas 像素
  canvas.toBlob(blob => { /* ... */ }, 'image/png')
}
img.src = 'signature.png'
```

### `cropRegion(sourceCanvas, region)`

从 canvas 上裁出一个子区域，返回新 canvas。region 是源 canvas 的**像素坐标**：

```js
const out = cropRegion(canvas, { x: 10, y: 20, width: 200, height: 80 })
out.toBlob(blob => { /* ... */ }, 'image/png')
```

## 样式

组件保持最低 UI 控制：只带棋盘格透明背景、选区遮罩和角把手，外观可用一个变量微调（弹框/按钮/文字样式完全由业务侧决定）：

```css
:root {
  --kcropper-radius: 8px;  /* canvas 容器圆角 */
}
```

## 构建产物

```
dist/
├── kcropper.es.js   # ESM，供 Vite/Webpack 打包
├── kcropper.cjs     # CommonJS
├── kcropper.umd.js  # UMD，供 <script> 直接引入
└── style.css        # 样式（lib 模式抽离，必须单独 import）
```

## License

MIT
