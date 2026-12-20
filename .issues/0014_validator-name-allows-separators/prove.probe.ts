// prove: cookie names must be RFC 6265 tokens — separators like '(' must be rejected by the validator.
// Run from repo root: bun .issues/0014_validator-name-allows-separators/prove.probe.ts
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

const errors = CookieValidator.validate({ name: "a(b", value: "v", domain: "example.com" }, 1, "x");
check("name with '(' is rejected (error count > 0)", errors.length > 0, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
