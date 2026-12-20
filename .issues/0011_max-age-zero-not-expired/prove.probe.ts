// prove: Max-Age=0 means "expire immediately" (validator test comment) — isExpired() must say so.
// Run from repo root: bun .issues/0011_max-age-zero-not-expired/prove.probe.ts
import { Cookie } from "../../src/index.ts";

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

check("maxAge 0 isExpired", new Cookie("a", "b", { maxAge: 0 }).isExpired(), true);
check("parsed Max-Age=0 isExpired", Cookie.parse("a=b; Domain=example.com; Max-Age=0").isExpired(), true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
