# @wdy90/kcropper

基于 Canvas + 原生 `<dialog>` 的图片去白纸背景 + 区域裁剪组件。
主要用于签名图片处理：用户拖动阈值滑块实时看到白纸部分变透明、纯黑文字保留，必要时框选裁剪出签名区域。

零外部依赖，Vue 3.5+。

## 安装

```bash
pnpm add @wdy90/kcropper
# or
yarn add @wdy90/kcropper
```

```js
import { KCropper } from '@wdy90/kcropper'
import '@wdy90/kcropper/style.css'

// 方式一：注册到 app 使用 v-model / 具名导入都行
app.component('KCropper', KCropper)

// 方式二：app.use 全量注册
import KCropperPkg from '@wdy90/kcropper'
app.use(KCropperPkg)
```

## 使用

```vue
<template>
  <KCropper
    v-model="open"
    :source="source"
    :threshold="180"
    @confirm="handleFile"
  />

  <!-- 也可以直接从文件选择器喂 File 对象 -->
  <input type="file" accept="image/*" @change="onPickFile" />
</template>

<script setup>
import { ref } from 'vue'

const open = ref(false)
const source = ref('')            // 可以是 URL / base64 / File

const onPickFile = (e) => {
  source.value = e.target.files[0]  // 直接赋 File
  open.value = true
}

const handleFile = (file) => {
  // file 是处理后的 PNG File 对象（已去底 + 可选裁剪）
  // 可以直接上传、download、或转 base64
  console.log(file.name, file.size)
}
</script>
```

## 交互

| 操作 | 说明 |
|---|---|
| 拖动阈值滑块 | 实时看到白纸背景变透明（棋盘格透出），文字保持纯黑 |
| 在 canvas 上拖动 | 创建裁剪选区（松开鼠标后生效） |
| 拖 4 个角把手 | 调整选区大小 |
| 点击选区外 | 清除当前选区，同时开始画新框 |
| ESC / 点遮罩 / 取消 | 关闭弹框 |
| 确认 | 输出 PNG File（原始像素精度，已去底 + 裁剪） |

## Props

| 属性 | 类型 | 默认 | 说明 |
|---|---|---|---|
| `modelValue` | `boolean` | `false` | 控制弹框显隐，支持 `v-model` |
| `source` | `string \| File` | `''` | 图片来源——支持 http(s) URL、base64 / data: URL、或 File 对象（文件选择器选出来的直接传即可） |
| `threshold` | `number` | `180` | 黑白分界阈值 0–255，越大越激进地把灰色像素变透明 |

## Emits

| 事件 | 参数 | 说明 |
|---|---|---|
| `update:modelValue` | `boolean` | 弹框显隐变化（v-model 同步） |
| `confirm` | `File` | 确认后的 PNG 文件（已去底 + 可选裁剪） |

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

## 样式变量

通过 CSS 变量覆盖组件外观（在父级容器或 `:root` 上设置即可）：

```css
:root {
  --kcropper-bg: #fff;                    /* 弹框内容背景 */
  --kcropper-text-color: inherit;         /* 弹框文字颜色 */
  --kcropper-primary: #1d302b;            /* 确认按钮背景 */
  --kcropper-primary-text: #fff;          /* 确认按钮文字 */
  --kcropper-backdrop: rgba(0,0,0,0.55); /* 模态遮罩颜色 */
  --kcropper-radius: 8px;                 /* 圆角 */
  --kcropper-shadow: 0 12px 36px rgba(0,0,0,.18); /* 弹框阴影 */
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
