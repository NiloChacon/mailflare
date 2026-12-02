import assert from "node:assert/strict";
import test, { after } from "node:test";
import { loadFixture } from "./helpers/fixtures.mjs";

const uploadFixture = await loadFixture({ name: "avatar-upload-utils", entryPoint: "src/lib/avatar-upload-utils.ts", mocks: {} });
const imagesFixture = await loadFixture({ name: "avatar-images", entryPoint: "src/lib/avatar-images.ts", mocks: {} });
const { validateAvatarSource, isAvatarSourceType, AVATAR_ACCEPT, AVATAR_NOT_AN_IMAGE, AVATAR_TOO_LARGE } = await uploadFixture.import();
const { sniffStoredAvatarType, getOptimizedAvatarFiles, storeAvatarImages, avatarPreviewKeyFor } = await imagesFixture.import();
after(() => { uploadFixture.dispose(); imagesFixture.dispose(); });

const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 4, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function form(full, preview) {
	const body = new FormData();
	body.set("file", full);
	body.set("preview", preview);
	return body;
}

test("any image type the browser may decode is accepted, other files are not", () => {
	assert.equal(AVATAR_ACCEPT, "image/*");
	for (const type of ["image/png", "image/jpeg", "image/heic", "image/avif", "image/bmp", "IMAGE/WEBP", ""]) {
		assert.equal(isAvatarSourceType(type), true, type);
	}
	for (const type of ["application/pdf", "text/plain", "video/mp4"]) {
		assert.equal(validateAvatarSource({ type, size: 10 }), AVATAR_NOT_AN_IMAGE, type);
	}
	assert.equal(validateAvatarSource({ type: "image/heic", size: 10 * 1024 * 1024 + 1 }), AVATAR_TOO_LARGE);
	assert.equal(validateAvatarSource({ type: "image/heic", size: 3_000_000 }), null);
});

test("the stored type comes from the bytes", () => {
	assert.equal(sniffStoredAvatarType(WEBP), "image/webp");
	assert.equal(sniffStoredAvatarType(JPEG), "image/jpeg");
	assert.equal(sniffStoredAvatarType(PNG), null);
	assert.equal(sniffStoredAvatarType(new Uint8Array([0xff, 0xd8])), null);
});

test("WebP and JPEG uploads are accepted; other declared types are refused", () => {
	assert.ok(getOptimizedAvatarFiles(form(new File([WEBP], "a.webp", { type: "image/webp" }), new File([WEBP], "p.webp", { type: "image/webp" }))));
	assert.ok(getOptimizedAvatarFiles(form(new File([JPEG], "a.jpg", { type: "image/jpeg" }), new File([JPEG], "p.jpg", { type: "image/jpeg" }))));
	assert.equal(getOptimizedAvatarFiles(form(new File([PNG], "a.png", { type: "image/png" }), new File([PNG], "p.png", { type: "image/png" }))), null);
});

test("each image is stored with the type its bytes have", async () => {
	const puts = [];
	const bucket = { put: async (key, _bytes, options) => void puts.push([key, options.httpMetadata.contentType]) };
	await storeAvatarImages(bucket, "avatars/u", new File([JPEG], "a.jpg", { type: "image/jpeg" }), new File([WEBP], "p.webp", { type: "image/webp" }));
	assert.deepEqual(puts, [[avatarPreviewKeyFor("avatars/u"), "image/webp"], ["avatars/u", "image/jpeg"]]);
});

test("a file whose bytes are neither WebP nor JPEG stores nothing", async () => {
	const puts = [];
	const bucket = { put: async (key) => void puts.push(key) };
	await assert.rejects(storeAvatarImages(bucket, "avatars/u", new File([PNG], "a.jpg", { type: "image/jpeg" }), new File([JPEG], "p.jpg", { type: "image/jpeg" })));
	assert.deepEqual(puts, []);
});
