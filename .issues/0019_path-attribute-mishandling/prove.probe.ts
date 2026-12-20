// prove: a Path attribute not starting with '/' must not reject the whole cookie (RFC 6265 §5.2.4).
// Run from repo root: bun .issues/0019_path-attribute-mishandling/prove.probe.ts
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

check("Path=foo cookie retained", CookieParser.parse("a=1; Domain=example.com; Path=foo").cookies.length, 1);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
