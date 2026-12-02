import {
	AVATAR_ENCODE_FAILED,
	AVATAR_OUTPUT_TYPES,
	AVATAR_UNREADABLE,
	validateAvatarSource,
} from "./avatar-upload-utils";

export { AVATAR_ACCEPT, MAX_SOURCE_AVATAR_SIZE, validateAvatarSource } from "./avatar-upload-utils";

const FULL_AVATAR_EDGE = 512;
const PREVIEW_AVATAR_EDGE = 16;

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
	return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob && blob.type === type ? blob : null), type, quality));
}

/** JPEG has no transparency: paint transparent areas white instead of the black a bare canvas would give. */
function onWhite(canvas: HTMLCanvasElement): HTMLCanvasElement {
	const flat = document.createElement("canvas");
	flat.width = canvas.width;
	flat.height = canvas.height;
	const context = flat.getContext("2d");
	if (!context) throw new Error(AVATAR_ENCODE_FAILED);
	context.fillStyle = "#fff";
	context.fillRect(0, 0, flat.width, flat.height);
	context.drawImage(canvas, 0, 0);
	return flat;
}

/** The best format this browser can encode: WebP, else JPEG. A browser that cannot encode WebP returns PNG instead. */
async function encodeAvatar(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
	for (const type of AVATAR_OUTPUT_TYPES) {
		const blob = await canvasBlob(type === "image/jpeg" ? onWhite(canvas) : canvas, type, quality);
		if (blob) return blob;
	}
	throw new Error(AVATAR_ENCODE_FAILED);
}

async function resizeAvatar(image: ImageBitmap, maxEdge: number, quality: number): Promise<Blob> {
	const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
	const canvas = document.createElement("canvas");
	canvas.width = Math.max(1, Math.round(image.width * scale));
	canvas.height = Math.max(1, Math.round(image.height * scale));
	const context = canvas.getContext("2d");
	if (!context) throw new Error(AVATAR_ENCODE_FAILED);
	context.imageSmoothingEnabled = true;
	context.imageSmoothingQuality = "high";
	context.drawImage(image, 0, 0, canvas.width, canvas.height);
	return encodeAvatar(canvas, quality);
}

function avatarFileName(blob: Blob, name: string): string {
	return `${name}.${blob.type === "image/jpeg" ? "jpg" : "webp"}`;
}

export async function appendOptimizedAvatar(form: FormData, source: File): Promise<void> {
	const invalid = validateAvatarSource(source);
	if (invalid) throw new Error(invalid);
	let image: ImageBitmap;
	try {
		image = await createImageBitmap(source);
	} catch {
		throw new Error(AVATAR_UNREADABLE);
	}
	try {
		const [full, preview] = await Promise.all([
			resizeAvatar(image, FULL_AVATAR_EDGE, 0.85),
			resizeAvatar(image, PREVIEW_AVATAR_EDGE, 0.7),
		]);
		form.set("file", full, avatarFileName(full, "avatar"));
		form.set("preview", preview, avatarFileName(preview, "avatar-preview"));
	} finally {
		image.close();
	}
}
