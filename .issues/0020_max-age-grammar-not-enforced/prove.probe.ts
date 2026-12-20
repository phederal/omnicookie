// prove: Max-Age with trailing junk must be ignored as an attribute (RFC 6265 §5.2.2), not prefix-parsed.
// Run from repo root: bun .issues/0020_max-age-grammar-not-enforced/prove.probe.ts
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

check("Max-Age=3600abc ignored", SetCookieParser.parse("a=1; Max-Age=3600abc")?.maxAge, undefined);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
