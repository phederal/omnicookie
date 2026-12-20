// prove: a UTF-8 BOM at the start of the file must not destroy the first cookie.
// Run from repo root: bun .issues/0012_bom-first-cookie-dropped/prove.probe.ts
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

const result = CookieParser.parse("\uFEFFa=v; Domain=example.com");
check("cookie count with BOM", result.cookies.length, 1);
check("first cookie name with BOM", result.cookies[0]?.name, "a");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
