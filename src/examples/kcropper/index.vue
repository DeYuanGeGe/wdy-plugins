<template>
	<div class="kcropper-demo">
		<h2>KCropper 示例 · 去白纸背景</h2>
		<p class="kcropper-demo__hint">
			组件只是 canvas 核心画布——下面的弹框、阈值滑块、选区信息、确认按钮全部由业务侧（demo）实现，通过 source / threshold
			props 传入，selection-change 事件和 getResult() 方法取出数据。
		</p>

		<div class="kcropper-demo__sample">
			<img :src="sampleImage" alt="sample" />
			<div class="kcropper-demo__actions">
				<el-button type="primary" @click="openDialog = true">背景去除</el-button>
			</div>
		</div>

		<!-- 业务侧自行实现的弹框 + 控制区 -->
		<div v-if="openDialog" class="kcropper-demo__modal" @click.self="closeModal">
			<div class="kcropper-demo__modal-body">
				<div class="kcropper-demo__modal-header">
					<b>图片去底</b>
					<el-button text @click="closeModal">关闭</el-button>
				</div>

				<!-- 组件本体：只给 source / threshold，容器要指定高度 -->
				<KCropper
					ref="cropperRef"
					class="kcropper-demo__stage"
					:source="sampleImage"
					:threshold="threshold"
					@loaded="imgLoaded = true"
					@selection-change="onSelectionChange"
				/>

				<!-- 业务侧控制区：阈值 + 选区信息 + 确认 -->
				<div class="kcropper-demo__controls">
					<label class="kcropper-demo__field">
						<span>阈值 {{ threshold }}</span>
						<input v-model.number="threshold" type="range" min="0" max="255" step="1" />
					</label>
					<span class="kcropper-demo__selection">
						{{ selection ? `选区 ${Math.round(selection.width)} × ${Math.round(selection.height)}px` : '在图像上拖动框选裁剪区域（可选）' }}
					</span>
					<el-button type="primary" :disabled="!imgLoaded" :loading="exporting" @click="onConfirm">确认</el-button>
				</div>
			</div>
		</div>

		<div v-if="resultFile" class="kcropper-demo__result">
			<h3>处理结果</h3>
			<p>文件名：{{ resultFile.name }} · 大小：{{ (resultFile.size / 1024).toFixed(1) }} KB · 阈值：{{ resultThreshold }}</p>
			<img :src="resultUrl" alt="result" />
		</div>
	</div>
</template>

<script setup>
import { onBeforeUnmount, ref } from "vue";
import { KCropper } from "@wdy90/kcropper";
import "@wdy90/kcropper/style.css";

/* 动态生成一张白纸 + 黑字 + 浅灰背景过渡的示例图 */
const makeSample = () => {
	const c = document.createElement("canvas");
	c.width = 480;
	c.height = 280;
	const ctx = c.getContext("2d");

	// 白纸底色（略带脏）
	ctx.fillStyle = "#fbfaf7";
	ctx.fillRect(0, 0, c.width, c.height);

	// 四角渐变让边界呈"灰底过渡"效果
	const grd = ctx.createRadialGradient(c.width / 2, c.height / 2, 80, c.width / 2, c.height / 2, 280);
	grd.addColorStop(0, "rgba(0,0,0,0)");
	grd.addColorStop(1, "rgba(160,160,160,0.22)");
	ctx.fillStyle = grd;
	ctx.fillRect(0, 0, c.width, c.height);

	// 几行黑字
	ctx.fillStyle = "#111";
	ctx.font = 'bold 42px "Microsoft YaHei", sans-serif';
	ctx.fillText("去白纸背景", 40, 90);
	ctx.font = '22px "Microsoft YaHei", sans-serif';
	ctx.fillText("signature cutout demo", 40, 130);
	ctx.font = '16px "Microsoft YaHei", sans-serif';
	ctx.fillText("阈值 threshold 控制黑白分界", 40, 165);
	ctx.fillText("文字 < threshold → 黑色保留", 40, 190);
	ctx.fillText("纸张 > threshold → 透明", 40, 215);

	return c.toDataURL("image/png");
};

const sampleImage = makeSample();

const cropperRef = ref(null);
const openDialog = ref(false);
const threshold = ref(180);
const selection = ref(null);
const imgLoaded = ref(false);
const exporting = ref(false);
const resultFile = ref(null);
const resultUrl = ref("");
const resultThreshold = ref(180);

const onSelectionChange = (rect) => {
	selection.value = rect;
};

const closeModal = () => {
	openDialog.value = false;
	imgLoaded.value = false;
	cropperRef.value?.clearSelection();
};

/* 业务侧决定导出时机：调组件暴露的 getResult() */
const onConfirm = async () => {
	try {
		exporting.value = true;
		const file = await cropperRef.value.getResult();
		if (resultUrl.value) URL.revokeObjectURL(resultUrl.value);
		resultFile.value = file;
		resultUrl.value = URL.createObjectURL(file);
		resultThreshold.value = threshold.value;
		openDialog.value = false;
	} catch (e) {
		console.error("[demo] 导出失败", e);
	} finally {
		exporting.value = false;
	}
};

onBeforeUnmount(() => {
	if (resultUrl.value) URL.revokeObjectURL(resultUrl.value);
});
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

/* ===== 业务侧自行实现的弹框与控制区（与组件无关） ===== */
.kcropper-demo__modal {
	position: fixed;
	inset: 0;
	z-index: 1000;
	display: flex;
	align-items: center;
	justify-content: center;
	background: rgba(0, 0, 0, 0.5);
	padding: 16px;
}

.kcropper-demo__modal-body {
	width: min(760px, 100%);
	border-radius: 8px;
	background: #fff;
	box-shadow: 0 12px 36px rgba(0, 0, 0, 0.18);
	overflow: hidden;
}

.kcropper-demo__modal-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 10px 16px;
	border-bottom: 1px solid #f0f0f0;
}

/* 组件容器：headless 模式下必须给高度 */
.kcropper-demo__stage {
	display: block;
	height: 320px;
	margin: 16px;
}

.kcropper-demo__controls {
	display: flex;
	align-items: center;
	gap: 16px;
	padding: 12px 16px;
	border-top: 1px solid #f0f0f0;
}

.kcropper-demo__field {
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: 13px;
	flex: 1;
}

.kcropper-demo__field input[type="range"] {
	flex: 1;
}

.kcropper-demo__selection {
	font-size: 12px;
	color: #888;
	white-space: nowrap;
}

/* ===== 结果展示 ===== */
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
	background-position:
		0 0,
		0 8px,
		8px -8px,
		-8px 0;
}

.kcropper-demo__result img {
	border: 1px solid #ccc;
}
</style>
