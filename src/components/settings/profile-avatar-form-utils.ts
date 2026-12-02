import { authFetch } from "@/lib/auth/client";
import { appendOptimizedAvatar, AVATAR_ACCEPT, validateAvatarSource } from "@/lib/avatar-upload-client";
import { clearMailboxesCache } from "@/components/mailbox-provider-utils";
import type { ProfileAvatarUploadResponse } from "./types";

export const PROFILE_AVATAR_ACCEPT = AVATAR_ACCEPT;

export function validateProfileAvatar(file: File): string | null {
	return validateAvatarSource(file);
}

export async function uploadProfileAvatar(file: File): Promise<void> {
	const body = new FormData();
	await appendOptimizedAvatar(body, file);
	const response = await authFetch("/api/profile/avatar", { method: "POST", body });
	if (response.ok) return;

	const data = (await response.json().catch(() => null)) as ProfileAvatarUploadResponse | null;
	throw new Error(data?.error ?? "Upload failed");
}

export function getMailboxProfileAvatarUrl(mailboxId: string): string {
	return `/api/mailboxes/${mailboxId}/avatar?v=${Date.now()}`;
}

export async function uploadMailboxProfileAvatar(mailboxId: string, file: File): Promise<void> {
	const body = new FormData();
	await appendOptimizedAvatar(body, file);
	const response = await authFetch(`/api/mailboxes/${mailboxId}/avatar`, {
		method: "POST",
		body,
	});
	if (response.ok) {
		clearMailboxesCache();
		return;
	}

	const data = (await response.json().catch(() => null)) as ProfileAvatarUploadResponse | null;
	throw new Error(data?.error ?? "Upload failed");
}
