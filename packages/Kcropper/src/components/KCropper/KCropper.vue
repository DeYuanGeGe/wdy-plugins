<template>
	<div class="kcropper" ref="canvasWrap">
		<canvas v-if="state.img" ref="previewCanvas" class="kcropper__preview" @pointerdown="handleCanvasPointerDown" />
		<div v-else class="kcropper__empty">请先加载图片</div>

		<!-- overlay 遮罩（仅当有选区时渲染） -->
		<div v-if="crop.active" class="kcropper__overlay" aria-hidden="true">
			<div class="kcropper__overlay-hole" :style="selectionStyle">
				<span
					v-for="dir in ['nw', 'ne', 'sw', 'se']"
					:key="dir"
					class="kcropper__handle"
					:class="`kcropper__handle--${dir}`"
					@pointerdown.stop.prevent="handleCornerDown($event, dir)"
				/>
			</div>
		</div>
	</div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { applyCutout, cropRegion } from "../../utils.js";

/**
 * KCropper：图片去底 + 裁剪核心画布（完全 headless）。
 * 组件只渲染 canvas 核心区域，阈值/按钮/信息等控制 UI 全部由业务侧实现：
 * - 传 source（URL / base64 / File），变化自动重载
 * - 传 threshold 控制阈值，变化自动重绘预览
 * - 监听 selection-change / loaded / error 获取内部状态
 * - 调 getResult() 导出处理结果，clearSelection() 清除选区
 * 注意：外层容器需要给定高度，canvas 按容器尺寸自适应。
 */
const props = defineProps({
	/** 图片来源：URL 字符串 / base64 字符串 / File 对象 */
	source: { type: [String, File], default: "" },
	/** 背景判定阈值 0-255，越大越激进（更多像素被透明化），默认 180 */
	threshold: { type: Number, default: 180 },
	/** 是否保留原色（红/蓝等彩色文字原样保留），false 则强制压成纯黑，默认 true */
	preserveColor: { type: Boolean, default: true }
});

const emit = defineEmits([
	/** 选区变化；payload 为原始图片像素坐标 { x, y, width, height }，清除时为 null */
	"selection-change",
	/** 图片加载成功，payload 为 { width, height } */
	"loaded",
	/** 图片加载失败 */
	"error"
]);

const canvasWrap = ref(null);
const previewCanvas = ref(null);

const state = ref({
	img: null, // 原始 Image
	imgCanvas: null // 隐藏的、原始像素尺寸的 canvas（在上面做像素级处理）
});

/* crop.display = preview canvas 坐标；crop.pixel = 原始图片像素坐标 */
const crop = ref({
	active: false,
	display: { x: 0, y: 0, width: 0, height: 0 },
	pixel: { x: 0, y: 0, width: 0, height: 0 },
	dragging: null
});

const CORNER_AXIS = {
	nw: { x: -1, y: -1 },
	ne: { x: +1, y: -1 },
	sw: { x: -1, y: +1 },
	se: { x: +1, y: +1 }
};

/* ========== 布局几何（图片 contain 居中绘制） ========== */

const getImageLayout = () => {
	const wrap = canvasWrap.value;
	const img = state.value.img;
	if (!wrap || !img) return { x: 0, y: 0, width: 0, height: 0, scale: 0 };
	const W = previewCanvas.value?.width ?? wrap.clientWidth;
	const H = previewCanvas.value?.height ?? wrap.clientHeight;
	const scale = Math.min(W / img.width, H / img.height);
	const sw = img.width * scale;
	const sh = img.height * scale;
	return { scale, x: (W - sw) / 2, y: (H - sh) / 2, width: sw, height: sh };
};

const toCanvasLocal = (clientX, clientY) => {
	const r = previewCanvas.value.getBoundingClientRect();
	const W = previewCanvas.value.width;
	const H = previewCanvas.value.height;
	return {
		x: (clientX - r.left) * (W / r.width),
		y: (clientY - r.top) * (H / r.height)
	};
};

const canvasToImageRect = (rect) => {
	const L = getImageLayout();
	if (!L.scale) return { x: 0, y: 0, width: 0, height: 0 };
	const sx = Math.max(0, Math.min(rect.x - L.x, L.width));
	const sy = Math.max(0, Math.min(rect.y - L.y, L.height));
	const ex = Math.max(0, Math.min(rect.x + rect.width - L.x, L.width));
	const ey = Math.max(0, Math.min(rect.y + rect.height - L.y, L.height));
	return {
		x: sx / L.scale,
		y: sy / L.scale,
		width: (ex - sx) / L.scale,
		height: (ey - sy) / L.scale
	};
};

const selectionStyle = computed(() => {
	const r = previewCanvas.value?.getBoundingClientRect();
	const W = previewCanvas.value?.width ?? 1;
	const toCSS = (v) => (v * (r?.width ?? W)) / W;
	return {
		left: `${toCSS(crop.value.display.x)}px`,
		top: `${toCSS(crop.value.display.y)}px`,
		width: `${toCSS(crop.value.display.width)}px`,
		height: `${toCSS(crop.value.display.height)}px`
	};
});

/* ========== 加载 & 绘制 ========== */

/* File → objectURL；String → 直接用；返回的 url 用完要 revoke */
let currentObjectURL = null;
const resolveSource = (source) => {
	if (source instanceof File) {
		if (currentObjectURL) URL.revokeObjectURL(currentObjectURL);
		currentObjectURL = URL.createObjectURL(source);
		return currentObjectURL;
	}
	if (typeof source === "string" && source.trim()) return source;
	throw new Error("无效的 source");
};

const loadImage = (src) =>
	new Promise((resolve, reject) => {
		const img = new Image();
		// base64 / data: URL 不需要 crossOrigin，否则浏览器会拒绝读 canvas
		if (!/^data:/i.test(src)) img.crossOrigin = "anonymous";
		img.onload = () => resolve(img);
		img.onerror = () => reject(new Error("图片加载失败"));
		img.src = src;
	});

const fitPreviewSize = () => {
	if (!canvasWrap.value || !previewCanvas.value) return;
	const rect = canvasWrap.value.getBoundingClientRect();
	const dpr = window.devicePixelRatio || 1;
	previewCanvas.value.width = Math.round(rect.width * dpr);
	previewCanvas.value.height = Math.round(rect.height * dpr);
};

const drawPreview = () => {
	const img = state.value.img;
	const imgCanvas = state.value.imgCanvas;
	const preview = previewCanvas.value;
	if (!img || !imgCanvas || !preview) return false;

	// 1. 原始尺寸 imgCanvas：applyCutout 处理像素
	applyCutout(imgCanvas, img, props.threshold, props.preserveColor);

	// 2. preview canvas：contain 居中绘制处理后的结果
	const ctx = preview.getContext("2d");
	ctx.clearRect(0, 0, preview.width, preview.height);
	const L = getImageLayout();
	if (L.width > 0 && L.height > 0) ctx.drawImage(imgCanvas, L.x, L.y, L.width, L.height);
	return true;
};

let debounceTimer = null;
const schedulePreview = () => {
	if (!state.value.img || !previewCanvas.value) return;
	clearTimeout(debounceTimer);
	debounceTimer = setTimeout(drawPreview, 120);
};

/* 阈值 / 保留原色开关由业务侧控制，变化时重绘预览 */
watch(() => props.threshold, schedulePreview);
watch(() => props.preserveColor, schedulePreview);

/* ========== 裁剪框交互 ========== */

const clearCrop = () => {
	crop.value.active = false;
	crop.value.display = { x: 0, y: 0, width: 0, height: 0 };
	crop.value.pixel = { x: 0, y: 0, width: 0, height: 0 };
};

const hitTest = (px, py) => {
	const d = crop.value.display;
	for (const dir of ["nw", "ne", "sw", "se"]) {
		let cx = d.x,
			cy = d.y;
		if (dir === "ne" || dir === "se") cx += d.width;
		if (dir === "sw" || dir === "se") cy += d.height;
		if (Math.hypot(px - cx, py - cy) <= 14) return { type: "corner", dir };
	}
	if (px >= d.x && px <= d.x + d.width && py >= d.y && py <= d.y + d.height) return { type: "inside" };
	return null;
};

const startNewDrag = (x, y) => {
	crop.value.active = true;
	crop.value.display = { x, y, width: 1, height: 1 };
	crop.value.pixel = canvasToImageRect(crop.value.display);
	crop.value.dragging = {
		type: "new",
		startX: x,
		startY: y,
		orig: { x, y, width: 0, height: 0 }
	};
	window.addEventListener("pointermove", handlePointerMove);
	window.addEventListener("pointerup", handlePointerUp);
};

const handleCornerDown = (e, dir) => {
	const { x, y } = toCanvasLocal(e.clientX, e.clientY);
	crop.value.dragging = {
		type: "resize",
		handleDir: dir,
		startX: x,
		startY: y,
		orig: { ...crop.value.display }
	};
	window.addEventListener("pointermove", handlePointerMove);
	window.addEventListener("pointerup", handlePointerUp);
};

const handleCanvasPointerDown = (e) => {
	const { x, y } = toCanvasLocal(e.clientX, e.clientY);

	if (!crop.value.active) return startNewDrag(x, y);

	const hit = hitTest(x, y);
	if (!hit) return startNewDrag(x, y);

	if (hit.type === "inside") {
		crop.value.dragging = {
			type: "move",
			startX: x,
			startY: y,
			orig: { ...crop.value.display }
		};
		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", handlePointerUp);
	}
};

const handlePointerMove = (e) => {
	const d = crop.value.dragging;
	if (!d) return;
	const local = toCanvasLocal(e.clientX, e.clientY);
	const maxW = previewCanvas.value.width;
	const maxH = previewCanvas.value.height;
	const cx = Math.max(0, Math.min(local.x, maxW));
	const cy = Math.max(0, Math.min(local.y, maxH));
	const dx = cx - d.startX;
	const dy = cy - d.startY;

	let next = { ...d.orig };

	if (d.type === "new") {
		next = {
			x: Math.min(d.startX, cx),
			y: Math.min(d.startY, cy),
			width: Math.abs(cx - d.startX),
			height: Math.abs(cy - d.startY)
		};
	} else if (d.type === "move") {
		next.x += dx;
		next.y += dy;
	} else if (d.type === "resize") {
		const o = d.orig,
			axis = CORNER_AXIS[d.handleDir];
		if (axis.x === -1) ((next.x = o.x + dx), (next.width = o.width - dx));
		else next.width = o.width + dx;
		if (axis.y === -1) ((next.y = o.y + dy), (next.height = o.height - dy));
		else next.height = o.height + dy;
	}

	const MIN = 4;
	next.width = Math.max(MIN, next.width);
	next.height = Math.max(MIN, next.height);
	if (next.x < 0) {
		next.width += next.x;
		next.x = 0;
	}
	if (next.y < 0) {
		next.height += next.y;
		next.y = 0;
	}
	if (next.x + next.width > maxW) next.width = Math.max(MIN, maxW - next.x);
	if (next.y + next.height > maxH) next.height = Math.max(MIN, maxH - next.y);

	crop.value.display = next;
	crop.value.pixel = canvasToImageRect(next);
};

const handlePointerUp = () => {
	const d = crop.value.dragging;
	crop.value.dragging = null;
	window.removeEventListener("pointermove", handlePointerMove);
	window.removeEventListener("pointerup", handlePointerUp);
	if (d?.type === "new") {
		const e = crop.value.display;
		if (e.width < 4 || e.height < 4) clearCrop();
	}
};

/* 选区变化 → 通知业务侧（像素坐标；清除时 null） */
watch(
	() => (crop.value.active ? { ...crop.value.pixel } : null),
	(v) => emit("selection-change", v)
);

/* ========== source 加载（放在交互函数之后，避免 immediate 回调引用未初始化的 const） ========== */

watch(
	() => props.source,
	async () => {
		clearTimeout(debounceTimer);
		clearCrop();
		try {
			state.value.img = await loadImage(resolveSource(props.source));
			state.value.imgCanvas = document.createElement("canvas");
			state.value.imgCanvas.width = state.value.img.width;
			state.value.imgCanvas.height = state.value.img.height;
			await nextTick();
			fitPreviewSize();
			drawPreview();
			emit("loaded", { width: state.value.img.width, height: state.value.img.height });
		} catch (e) {
			state.value.img = null;
			state.value.imgCanvas = null;
			console.warn("[KCropper]", e.message);
			emit("error", e);
		}
	},
	{ immediate: true }
);

/* ========== 导出 ========== */

/* 按当前阈值 + 选区导出 PNG File */
const buildResult = () => {
	if (!state.value.imgCanvas) return Promise.reject(new Error("图片尚未加载"));
	clearTimeout(debounceTimer);
	drawPreview();

	let out = state.value.imgCanvas;
	if (crop.value.active) {
		const p = crop.value.pixel;
		if (p.width > 0 && p.height > 0) out = cropRegion(out, p);
	}

	return new Promise((resolve, reject) => {
		out.toBlob((blob) => {
			if (!blob) return reject(new Error("Canvas 转 Blob 失败"));
			resolve(new File([blob], `signature_${Date.now()}.png`, { type: "image/png" }));
		}, "image/png");
	});
};

/* ========== 对外暴露的方法 ========== */

defineExpose({
	/** 编程式获取处理结果（PNG File，已去底 + 可选裁剪） */
	getResult: buildResult,
	/** 清除当前裁剪选区 */
	clearSelection: clearCrop
});

onBeforeUnmount(() => {
	clearTimeout(debounceTimer);
	handlePointerUp();
	if (currentObjectURL) URL.revokeObjectURL(currentObjectURL);
});
</script>
