// prove: expires:0 (epoch) must behave like Date(0) — currently falsy checks make it a session cookie.
// Run from repo root: bun .issues/0026_expires-zero-falsy-ambiguity/prove.probe.ts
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

check("expires:0 isExpired", new Cookie("n", "v", { expires: 0 }).isExpired(), true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
