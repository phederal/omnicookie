// fixed: SameSite=None requires Secure at validation/pipeline level (browser storage rule).
// Run from repo root: bun .issues/0024_samesite-none-without-secure/fixed.probe.ts
import { CookieParser } from "../../src/index.ts";
import { CookieValidator } from "../../src/cookie-validator.ts";

let failures = 0;
function check(label: string, actual: unknown, expected: unknown): void {
	const a = JSON.stringify(actual);
	const e = JSON.stringify(expected);
	if (a === e) console.log(`ok ${label}: actual=${a} expected=${e}`);
	else {
		failures++;
		console.log(`FAIL ${label}: actual=${a} expected=${e}`);
	}
}

const base = { name: "a", value: "1", domain: "example.com" };
check("None without Secure rejected", CookieValidator.validate({ ...base, sameSite: "None" }, 1, "x").length > 0, true);
check("None with Secure accepted", CookieValidator.validate({ ...base, sameSite: "None", secure: true }, 1, "x").length, 0);
check("pipeline: None without Secure dropped", CookieParser.parse("a=1; Domain=example.com; SameSite=None").cookies.length, 0);
check("pipeline: None with Secure kept", CookieParser.parse("a=1; Domain=example.com; Secure; SameSite=None").cookies.length, 1);
check("Strict/Lax without Secure unaffected", CookieValidator.validate({ ...base, sameSite: "Lax" }, 1, "x").length, 0);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: None requires Secure");
