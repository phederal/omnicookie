// fixed: TRUE keeps the leading dot for apex and subdomain alike; FALSE stays dotless; round-trip stable.
// Run from repo root: bun .issues/0009_netscape-subdomain-dot-lost/fixed.probe.ts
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

check("subdomain TRUE with dot", NetscapeParser.parse(".sub.example.com\tTRUE\t/\tFALSE\t0\ta\tb")?.domain, ".sub.example.com");
check("subdomain TRUE no dot in file", NetscapeParser.parse("secure.example.com\tTRUE\t/\tTRUE\t0\ttoken\txyz")?.domain, ".secure.example.com");
check("apex TRUE (regression)", NetscapeParser.parse(".example.com\tTRUE\t/\tFALSE\t0\ta\tb")?.domain, ".example.com");
check("apex FALSE no dot (regression)", NetscapeParser.parse("example.com\tFALSE\t/\tFALSE\t0\ta\tb")?.domain, "example.com");

const parsed = NetscapeParser.parse(".sub.example.com\tTRUE\t/\tFALSE\t0\ta\tb")!;
check("round-trip toNetscape starts with dot+TRUE", new Cookie(parsed).toNetscape().startsWith(".sub.example.com\tTRUE"), true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: includeSubdomains round-trips");
