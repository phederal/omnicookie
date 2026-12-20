// prove: a detection that yields no cookie must be accountable in errors (not silent).
// Run from repo root: bun .issues/0034_silent-null-parse-drops/prove.probe.ts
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

const r = CookieParser.parse('{"invalid": json}');
check("cookies", r.cookies.length, 0);
check("errors recorded", r.errors.length >= 1, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
