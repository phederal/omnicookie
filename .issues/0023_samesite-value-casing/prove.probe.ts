// prove: SameSite values are case-insensitive and canonicalized (Set-Cookie path currently drops lowercase).
// Run from repo root: bun .issues/0023_samesite-value-casing/prove.probe.ts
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

check("SameSite=strict canonicalized", SetCookieParser.parse("a=1; SameSite=strict")?.sameSite, "Strict");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
