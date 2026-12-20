// prove: Cookie.parse on multi-cookie input must throw, not silently truncate to the first cookie.
// Run from repo root: bun .issues/0029_cookie-parse-truncates-multi-cookie/prove.probe.ts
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

let threw = false;
try {
	Cookie.parse("a=1; Domain=example.com, b=2; Domain=example.com");
} catch {
	threw = true;
}
check("multi-cookie Cookie.parse throws", threw, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
