import assert from "node:assert/strict";
import test, { after } from "node:test";
import { loadFixture } from "./helpers/fixtures.mjs";

const fixture = await loadFixture({ name: "license-override", entryPoint: "src/lib/licenses/utils.ts", mocks: {} });
const { readLicenseOverride } = await fixture.import();
after(() => fixture.dispose());

test("an unset or unknown override keeps the activated license", () => {
	for (const value of [undefined, "", "  ", "community", "enterprise", "true", "1"]) {
		assert.equal(readLicenseOverride(value), null, String(value));
	}
});

test("pro and team are accepted in any case, with surrounding spaces", () => {
	assert.equal(readLicenseOverride("team"), "team");
	assert.equal(readLicenseOverride(" Team "), "team");
	assert.equal(readLicenseOverride("PRO"), "pro");
});
