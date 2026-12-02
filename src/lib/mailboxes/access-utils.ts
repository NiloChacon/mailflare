import { eq } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import { licenseSettings } from "@/db/schema";
import { readLicenseOverride } from "@/lib/licenses/utils";

export async function isTeamMailboxSharingEnabled(db: AppDatabase): Promise<boolean> {
	// Same override as getLicenseStatus; read from process.env because callers only pass the database.
	if (readLicenseOverride(globalThis.process?.env?.MAILFLARE_LICENSE_OVERRIDE) === "team") return true;
	try {
		const [license] = await db
			.select({ plan: licenseSettings.plan, state: licenseSettings.state })
			.from(licenseSettings)
			.where(eq(licenseSettings.id, "default"))
			.limit(1);

		return license?.plan === "team" && license.state === "active";
	} catch {
		return false;
	}
}
