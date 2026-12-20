// fixed: BOM-prefixed files parse their first cookie (Set-Cookie and Netscape alike); no-BOM unchanged.
// Run from repo root: bun .issues/0012_bom-first-cookie-dropped/fixed.probe.ts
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

const bomSet = CookieParser.parse("\uFEFFa=v; Domain=example.com");
check("BOM set-cookie count", bomSet.cookies.length, 1);
check("BOM set-cookie name", bomSet.cookies[0]?.name, "a");

const bomTwo = CookieParser.parse("\uFEFFa=v; Domain=example.com\nb=w; Domain=example.com");
check("BOM + second line count", bomTwo.cookies.length, 2);
check("BOM + second line names", bomTwo.cookies.map((c) => c.name), ["a", "b"]);

const bomNetscape = CookieParser.parse("\uFEFF.example.com\tTRUE\t/\tFALSE\t0\tsession\tabc");
check("BOM netscape count", bomNetscape.cookies.length, 1);
check("BOM netscape name", bomNetscape.cookies[0]?.name, "session");

const plain = CookieParser.parse("a=v; Domain=example.com");
check("no BOM unchanged", plain.cookies[0]?.name, "a");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: BOM files parse correctly");
