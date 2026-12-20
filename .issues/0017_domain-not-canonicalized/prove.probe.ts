// prove: domain values are canonicalized to lowercase (RFC 6265 §5.2.3).
// Run from repo root: bun .issues/0017_domain-not-canonicalized/prove.probe.ts
import { SetCookieParser } from "../../src/parsers/setcookie-parser.ts";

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

check("uppercase domain lowercased", SetCookieParser.parse("a=1; Domain=EXAMPLE.COM")?.domain, "example.com");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
