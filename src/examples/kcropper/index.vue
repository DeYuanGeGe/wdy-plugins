<template>
  <div class="kcropper-demo">
    <h2>KCropper 示例 · 去白纸背景</h2>
    <p class="kcropper-demo__hint">
      模拟一张白纸黑字图片，调整阈值把白底透明化、文字二值化为纯黑。
    </p>

    <div class="kcropper-demo__sample">
      <img :src="sampleImage" alt="sample" />
      <div class="kcropper-demo__actions">
        <el-button type="primary" @click="openDialog = true">打开弹框</el-button>
      </div>
    </div>

    <KCropper
      v-model="openDialog"
      :source="sampleImage"
      :threshold="180"
      @confirm="handleConfirm"
    />

    <div v-if="resultFile" class="kcropper-demo__result">
      <h3>处理结果</h3>
      <p>文件名：{{ resultFile.name }} · 大小：{{ (resultFile.size / 1024).toFixed(1) }} KB</p>
      <img :src="resultUrl" alt="result" />
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { KCropper } from '@wdy90/kcropper'
import '@wdy90/kcropper/style.css'

/* 动态生成一张白纸 + 黑字 + 浅灰背景过渡的示例图 */
const makeSample = () => {
  const c = document.createElement('canvas')
  c.width = 480
  c.height = 280
  const ctx = c.getContext('2d')

  // 白纸底色（略带脏）
  ctx.fillStyle = '#fbfaf7'
  ctx.fillRect(0, 0, c.width, c.height)

  // 四角渐变让边界呈"灰底过渡"效果
  const grd = ctx.createRadialGradient(c.width / 2, c.height / 2, 80, c.width / 2, c.height / 2, 280)
  grd.addColorStop(0, 'rgba(0,0,0,0)')
  grd.addColorStop(1, 'rgba(160,160,160,0.22)')
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, c.width, c.height)

  // 几行黑字
  ctx.fillStyle = '#111'
  ctx.font = 'bold 42px "Microsoft YaHei", sans-serif'
  ctx.fillText('去白纸背景', 40, 90)
  ctx.font = '22px "Microsoft YaHei", sans-serif'
  ctx.fillText('signature cutout demo', 40, 130)
  ctx.font = '16px "Microsoft YaHei", sans-serif'
  ctx.fillText('阈值 threshold 控制黑白分界', 40, 165)
  ctx.fillText('文字 < threshold → 黑色保留', 40, 190)
  ctx.fillText('纸张 > threshold → 透明', 40, 215)

  return c.toDataURL('image/png')
}

const sampleImage = makeSample()

const openDialog = ref(false)
const resultFile = ref(null)
const resultUrl = ref('')

const handleConfirm = (file) => {
  resultFile.value = file
  resultUrl.value = URL.createObjectURL(file)
}

onBeforeUnmount(() => {
  if (resultUrl.value) URL.revokeObjectURL(resultUrl.value)
})
</script>

<style scoped>
.kcropper-demo {
  padding: 16px;
}

.kcropper-demo__hint {
  color: #666;
  font-size: 13px;
  margin: 4px 0 16px;
}

.kcropper-demo__sample {
  display: flex;
  gap: 20px;
  align-items: flex-start;
  padding: 16px;
  border: 1px dashed #ccc;
  border-radius: 8px;
  background: #fff;
}

.kcropper-demo__sample img {
  max-width: 320px;
  border: 1px solid #eee;
}

.kcropper-demo__actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.kcropper-demo__result {
  margin-top: 24px;
  padding: 16px;
  border-radius: 8px;
  background:
    linear-gradient(45deg, #eee 25%, transparent 25%),
    linear-gradient(-45deg, #eee 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #eee 75%),
    linear-gradient(-45deg, transparent 75%, #eee 75%);
  background-size: 16px 16px;
  background-position: 0 0, 0 8px, 8px -8px, -8px 0;
}

.kcropper-demo__result img {
  border: 1px solid #ccc;
}
</style>
