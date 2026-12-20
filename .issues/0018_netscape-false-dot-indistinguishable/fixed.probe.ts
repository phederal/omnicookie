// fixed: field 2 honored both ways — FALSE strips the dot, TRUE keeps/adds it; round-trip stable.
// Run from repo root: bun .issues/0018_netscape-false-dot-indistinguishable/fixed.probe.ts
import { Cookie } from "../../src/index.ts";
import { NetscapeParser } from "../../src/parsers/netscape-parser.ts";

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

check("FALSE dotted apex", NetscapeParser.parse(".example.com\tFALSE\t/\tFALSE\t0\tname\tvalue")?.domain, "example.com");
check("FALSE dotted subdomain", NetscapeParser.parse(".sub.example.com\tFALSE\t/\tFALSE\t0\tname\tvalue")?.domain, "sub.example.com");
check("FALSE plain (regression)", NetscapeParser.parse("example.com\tFALSE\t/\tFALSE\t0\tname\tvalue")?.domain, "example.com");
check("TRUE dotted apex (regression, 0009)", NetscapeParser.parse(".example.com\tTRUE\t/\tFALSE\t0\tname\tvalue")?.domain, ".example.com");
check("TRUE plain subdomain (regression, 0009)", NetscapeParser.parse("secure.example.com\tTRUE\t/\tTRUE\t0\ttoken\txyz")?.domain, ".secure.example.com");

const falseParsed = NetscapeParser.parse(".example.com\tFALSE\t/\tFALSE\t0\tname\tvalue")!;
check("FALSE round-trip stays FALSE", new Cookie(falseParsed).toNetscape().startsWith("example.com\tFALSE"), true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: FALSE dotted domains are host-only");
