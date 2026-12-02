/** File picker filter for avatars: any image; the browser decides what it can open (HEIC on Safari, AVIF, BMP...). */
export const AVATAR_ACCEPT = "image/*";

export const MAX_SOURCE_AVATAR_SIZE = 10 * 1024 * 1024;

export const AVATAR_NOT_AN_IMAGE = "Choose an image file";
export const AVATAR_TOO_LARGE = "Image must be 10 MB or smaller";
export const AVATAR_UNREADABLE = "This browser cannot open this image. Try a JPEG or PNG";
export const AVATAR_ENCODE_FAILED = "Unable to process this image";

/**
 * Whether a picked file may be an image. Some platforms report no type for formats they do not register
 * (HEIC on some systems), so an empty type is let through and decoding has the final say.
 */
export function isAvatarSourceType(type: string): boolean {
	return type === "" || type.toLowerCase().startsWith("image/");
}

/** Validation shared by every avatar picker; null when the file can be tried. */
export function validateAvatarSource(file: { type: string; size: number }): string | null {
	if (!isAvatarSourceType(file.type)) return AVATAR_NOT_AN_IMAGE;
	if (file.size > MAX_SOURCE_AVATAR_SIZE) return AVATAR_TOO_LARGE;
	return null;
}

/** Output formats in order of preference: WebP is smaller; JPEG is what every browser can encode (Safari cannot encode WebP). */
export const AVATAR_OUTPUT_TYPES = ["image/webp", "image/jpeg"] as const;
