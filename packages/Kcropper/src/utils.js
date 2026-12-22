/**
 * 在已有 canvas 上对图片进行去底处理（白纸/浅色背景 → 透明，文字/深色内容 → 保留）。
 * 同步执行，用于实时预览：阈值变化时频繁调用不会卡 UI。
 *
 * 判定方式：像素到纯白 (255,255,255) 的欧氏距离，小于阈值 → 视为背景 → 透明。
 * 比单纯用灰度更鲁棒——深彩色背景也能被正确去掉。
 *
 * @param {HTMLCanvasElement} canvas  目标 canvas（会重置为 img 原始尺寸并写入像素）
 * @param {HTMLImageElement}  img     已经加载完成的 Image 对象
 * @param {Number}            threshold   背景判定阈值 (0-255)，越大越激进（更多像素被透明化），默认 180
 * @param {Boolean}           preserveColor  是否保留原色，true=保留红/蓝等彩色文字，false=强制压成纯黑，默认 true
 */
export function applyCutout(canvas, img, threshold = 180, preserveColor = true) {
	canvas.width = img.width;
	canvas.height = img.height;
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	ctx.drawImage(img, 0, 0);

	const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
	const data = imageData.data;

	const thSq = threshold * threshold;

	for (let i = 0; i < data.length; i += 4) {
		const r = data[i];
		const g = data[i + 1];
		const b = data[i + 2];

		// 到纯白的距离平方（省一次 Math.sqrt，比较阈值时直接比平方）
		const dR = 255 - r;
		const dG = 255 - g;
		const dB = 255 - b;
		const distSq = dR * dR + dG * dG + dB * dB;

		if (distSq <= thSq) {
			// 判定为背景（接近白色）→ 透明
			data[i + 3] = 0;
		} else if (!preserveColor) {
			// 保留内容 + 强制压成纯黑（签名需要纯白底黑字时用）
			const gray = 0.299 * r + 0.587 * g + 0.114 * b;
			const t = gray > 127 ? 255 : 0;
			data[i] = t;
			data[i + 1] = t;
			data[i + 2] = t;
			data[i + 3] = 255;
		}
		// else preserveColor=true → 什么都不做，原色原样保留
	}

	ctx.putImageData(imageData, 0, 0);
}

/**
 * 从 canvas 上按区域裁出新 canvas。
 *
 * @param {HTMLCanvasElement} source  源 canvas
 * @param {{x:Number, y:Number, width:Number, height:Number}} region  像素坐标，会被夹到源边界内
 * @returns {HTMLCanvasElement} 新 canvas，尺寸 = 裁剪后区域的像素宽高
 */
export function cropRegion(source, region) {
	const { x, y, width, height } = region;
	const sx = Math.max(0, Math.floor(x));
	const sy = Math.max(0, Math.floor(y));
	const sw = Math.max(1, Math.min(Math.floor(width), source.width - sx));
	const sh = Math.max(1, Math.min(Math.floor(height), source.height - sy));

	const out = document.createElement("canvas");
	out.width = sw;
	out.height = sh;
	out.getContext("2d").drawImage(source, sx, sy, sw, sh, 0, 0, sw, sh);
	return out;
}
