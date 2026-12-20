// prove: SameSite=None without Secure must be rejected (browsers refuse such cookies).
// Run from repo root: bun .issues/0024_samesite-none-without-secure/prove.probe.ts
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

const errors = CookieValidator.validate({ name: "a", value: "1", domain: "example.com", sameSite: "None" }, 1, "x");
check("None without Secure rejected", errors.length > 0, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
