import { authFetch } from "@/lib/auth/client";
import { appendOptimizedAvatar, AVATAR_ACCEPT, validateAvatarSource } from "@/lib/avatar-upload-client";

export const CONTACT_AVATAR_ACCEPT = AVATAR_ACCEPT;

export function validateContactAvatar(file: File): string | null {
	return validateAvatarSource(file);
}

export async function uploadContactAvatar(mailboxId: string, address: string, file: File): Promise<void> {
	const body = new FormData();
	body.append("mailboxId", mailboxId);
	body.append("address", address);
	await appendOptimizedAvatar(body, file);
	const response = await authFetch("/api/contacts/avatar", { method: "POST", body });
	if (response.ok) return;
	const data = (await response.json().catch(() => null)) as { error?: string } | null;
	throw new Error(data?.error ?? "Upload failed");
}

export async function removeContactAvatar(mailboxId: string, address: string): Promise<void> {
	const params = new URLSearchParams({ mailboxId, address });
	const response = await authFetch(`/api/contacts/avatar?${params.toString()}`, { method: "DELETE" });
	if (response.ok) return;
	const data = (await response.json().catch(() => null)) as { error?: string } | null;
	throw new Error(data?.error ?? "Unable to remove profile picture");
}
