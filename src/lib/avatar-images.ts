const MAX_STORED_AVATAR_SIZE = 1024 * 1024;
const MAX_PREVIEW_AVATAR_SIZE = 32 * 1024;

export function avatarPreviewKeyFor(key: string): string {
	return `${key}:preview`;
}

/** The browser resizes every avatar to WebP, or to JPEG where it cannot encode WebP (Safari). */
const STORED_AVATAR_TYPES = new Set(["image/webp", "image/jpeg"]);

/** The stored image type read from the bytes themselves, never from the type the client declared. */
export function sniffStoredAvatarType(bytes: Uint8Array): "image/webp" | "image/jpeg" | null {
	const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
	if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
	if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
	return null;
}

export function getOptimizedAvatarFiles(form: FormData): { full: File; preview: File } | null {
	const full = form.get("file");
	const preview = form.get("preview");
	if (!(full instanceof File) || !(preview instanceof File)) return null;
	if (!STORED_AVATAR_TYPES.has(full.type) || !STORED_AVATAR_TYPES.has(preview.type)) return null;
	if (!full.size || full.size > MAX_STORED_AVATAR_SIZE) return null;
	if (!preview.size || preview.size > MAX_PREVIEW_AVATAR_SIZE) return null;
	return { full, preview };
}

async function readStoredAvatar(file: File): Promise<{ bytes: ArrayBuffer; contentType: string }> {
	const bytes = await file.arrayBuffer();
	const contentType = sniffStoredAvatarType(new Uint8Array(bytes));
	if (!contentType) throw new Error("Avatar images must be WebP or JPEG");
	return { bytes, contentType };
}

export async function storeAvatarImages(
	bucket: CloudflareEnv["BUCKET"],
	key: string,
	full: File,
	preview: File,
): Promise<void> {
	// Read both before writing either, so a bad file never leaves half an avatar behind.
	const [fullImage, previewImage] = await Promise.all([readStoredAvatar(full), readStoredAvatar(preview)]);
	await bucket.put(avatarPreviewKeyFor(key), previewImage.bytes, {
		httpMetadata: { contentType: previewImage.contentType },
	});
	await bucket.put(key, fullImage.bytes, {
		httpMetadata: { contentType: fullImage.contentType },
	});
}

export async function deleteAvatarImages(bucket: CloudflareEnv["BUCKET"], key: string): Promise<void> {
	await bucket.delete([key, avatarPreviewKeyFor(key)]);
}

export async function getAvatarImageResponse(
	request: Request,
	bucket: CloudflareEnv["BUCKET"],
	key: string,
): Promise<Response> {
	const url = new URL(request.url);
	const imageKey = url.searchParams.get("variant") === "preview" ? avatarPreviewKeyFor(key) : key;
	const object = await bucket.get(imageKey);
	if (!object) return new Response("Not found", { status: 404 });

	const headers = new Headers({
		"Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
		"X-Content-Type-Options": "nosniff",
		"Content-Security-Policy": "default-src 'none'; img-src 'self'; sandbox",
		// Uploads change the URL's version. Unversioned URLs refresh within five minutes
		// without an authenticated DB/storage round trip on every component remount.
		"Cache-Control": url.searchParams.has("v")
			? "private, max-age=31536000, immutable"
			: "private, max-age=300",
		// The same URL can resolve to different images after switching accounts.
		Vary: "Cookie, Authorization",
		ETag: object.httpEtag,
	});
	if (request.headers.get("If-None-Match") === object.httpEtag) {
		return new Response(null, { status: 304, headers });
	}
	return new Response(object.body, { headers });
}
