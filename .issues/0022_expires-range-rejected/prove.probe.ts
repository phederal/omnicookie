// prove: Expires beyond the arbitrary 2100 cap must not reject the whole cookie.
// Run from repo root: bun .issues/0022_expires-range-rejected/prove.probe.ts
import { CookieParser } from "../../src/index.ts";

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

check("Expires 2101 retained", CookieParser.parse("a=1; Domain=example.com; Expires=Wed, 01 Jan 2101 00:00:00 GMT").cookies.length, 1);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
