// prove: a BOM at a line start mid-file must not drop/poison that line's cookie.
// Run from repo root: bun .issues/0035_midfile-bom-dropped/prove.probe.ts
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

const r = CookieParser.parse('a=1; Domain=example.com\n\uFEFF{"name":"j","value":"v","domain":"example.com"}');
check("cookie count", r.cookies.length, 2);
check("cookie names", r.cookies.map((c) => c.name), ["a", "j"]);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
