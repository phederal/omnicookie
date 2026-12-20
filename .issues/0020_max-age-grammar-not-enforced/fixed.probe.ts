// fixed: Max-Age grammar enforced (RFC 6265 §5.2.2): junk ignored, negative retained as expired.
// Run from repo root: bun .issues/0020_max-age-grammar-not-enforced/fixed.probe.ts
import { Cookie, CookieParser } from "../../src/index.ts";
import { CookieValidator } from "../../src/cookie-validator.ts";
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

check("trailing junk ignored", SetCookieParser.parse("a=1; Max-Age=3600abc")?.maxAge, undefined);
check("leading + ignored", SetCookieParser.parse("a=1; Max-Age=+100")?.maxAge, undefined);
check("hex junk ignored (not 0)", SetCookieParser.parse("a=1; Max-Age=0x10")?.maxAge, undefined);
check("float junk ignored", SetCookieParser.parse("a=1; Max-Age=3600.9")?.maxAge, undefined);
check("negative retained as -5", SetCookieParser.parse("a=1; Max-Age=-5")?.maxAge, -5);
check("negative cookie retained by pipeline", CookieParser.parse("a=1; Domain=example.com; Max-Age=-5").cookies.length, 1);
let negExpired: unknown;
try {
	negExpired = Cookie.parse("a=1; Domain=example.com; Max-Age=-5").isExpired();
} catch (e) {
	negExpired = `threw: ${e instanceof Error ? e.message : String(e)}`;
}
check("negative max-age is expired (0011)", negExpired, true);
check("validator accepts negative maxAge", CookieValidator.validate({ name: "a", value: "1", domain: "example.com", maxAge: -1 }, 1, "x").length, 0);
check("plain value kept (regression)", SetCookieParser.parse("a=1; Max-Age=3600")?.maxAge, 3600);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: Max-Age grammar follows RFC 6265");
