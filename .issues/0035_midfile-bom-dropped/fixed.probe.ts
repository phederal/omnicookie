// fixed: BOM at any line start is inert (JSON, Set-Cookie, Netscape lines mid-file).
// Run from repo root: bun .issues/0035_midfile-bom-dropped/fixed.probe.ts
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

const json = CookieParser.parse('a=1; Domain=example.com\n\uFEFF{"name":"j","value":"v","domain":"example.com"}');
check("BOM JSON line count", json.cookies.length, 2);
check("BOM JSON line names", json.cookies.map((c) => c.name), ["a", "j"]);

const setCookie = CookieParser.parse("a=1; Domain=example.com\n\uFEFFb=2; Domain=example.com");
check("BOM set-cookie count", setCookie.cookies.length, 2);
check("BOM set-cookie names", setCookie.cookies.map((c) => c.name), ["a", "b"]);

const netscape = CookieParser.parse("a=1; Domain=example.com\n\uFEFF.example.com\tTRUE\t/\tFALSE\t0\ts\tt");
check("BOM netscape count", netscape.cookies.length, 2);
check("BOM netscape names", netscape.cookies.map((c) => c.name), ["a", "s"]);

// Regression guard: file-start BOM (issue 0012) still works.
const atStart = CookieParser.parse("\uFEFFa=1; Domain=example.com");
check("BOM at start count", atStart.cookies.length, 1);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: mid-file BOM is inert");
