// fixed: expires accepts any integer timestamp representable as a Date (past deletion idioms included).
// Run from repo root: bun .issues/0022_expires-range-rejected/fixed.probe.ts
import { Cookie, CookieParser } from "../../src/index.ts";
import { CookieValidator } from "../../src/cookie-validator.ts";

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

check("2101 retained with exact timestamp", CookieParser.parse("a=1; Domain=example.com; Expires=Wed, 01 Jan 2101 00:00:00 GMT").cookies[0]?.expires, Math.floor(Date.UTC(2101, 0, 1) / 1000));
check("1960 deletion idiom retained", CookieParser.parse("a=1; Domain=example.com; Expires=Thu, 01 Jan 1960 00:00:00 GMT").cookies[0]?.expires, Math.floor(Date.UTC(1960, 0, 1) / 1000));
check("validator accepts >2100", CookieValidator.validate({ name: "a", value: "1", domain: "example.com", expires: 4102444801 }, 1, "x").length, 0);
check("validator accepts negative (pre-epoch)", CookieValidator.validate({ name: "a", value: "1", domain: "example.com", expires: -1 }, 1, "x").length, 0);
let roundTrip: unknown;
try {
	roundTrip = Cookie.parse(new Cookie("a", "1", { domain: "example.com", expires: Math.floor(Date.UTC(2200, 0, 1) / 1000) }).toSetCookie()).expires;
} catch (e) {
	roundTrip = `threw: ${e instanceof Error ? e.message : String(e)}`;
}
check("round-trip: own 2200 output re-parses", roundTrip, Math.floor(Date.UTC(2200, 0, 1) / 1000));

// Regression guards: non-integer / NaN timestamps remain invalid.
check("fractional expires still invalid", CookieValidator.validate({ name: "a", value: "1", domain: "example.com", expires: 1.5 }, 1, "x").length > 0, true);
check("NaN expires still invalid", CookieValidator.validate({ name: "a", value: "1", domain: "example.com", expires: NaN }, 1, "x").length > 0, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: expires range follows representable dates");
