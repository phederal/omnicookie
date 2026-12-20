// fixed: Expires follows RFC 6265 §5.1.1 token algorithm; invalid dates ignored; bare unix kept as extension.
// Run from repo root: bun .issues/0021_expires-date-parsing-hijacked/fixed.probe.ts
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
const exp = (s: string) => SetCookieParser.parse(`a=1; Expires=${s}`)?.expires;

check("digit-leading date", exp("01 Jan 2026 00:00:00 GMT"), Math.floor(Date.UTC(2026, 0, 1) / 1000));
check("junk with digit prefix ignored", exp("123xyz"), undefined);
check("garbage ignored", exp("01 garbage"), undefined);
check("Feb 30 does not exist -> ignored", exp("Wed, 30 Feb 2025 00:00:00 GMT"), undefined);
check("Apr 31 does not exist -> ignored", exp("Thu, 31 Apr 2025 00:00:00 GMT"), undefined);
check("2-digit year 69 -> 2069", exp("Sun, 06 Nov 69 08:49:37 GMT"), Math.floor(Date.UTC(2069, 10, 6, 8, 49, 37) / 1000));
check("IMF-fixdate (regression)", exp("Wed, 01 Jan 2025 00:00:00 GMT"), Math.floor(Date.UTC(2025, 0, 1) / 1000));
check("RFC 850 form (regression)", exp("Wednesday, 01-Jan-25 00:00:00 GMT"), Math.floor(Date.UTC(2025, 0, 1) / 1000));
check("bare unix timestamp kept (pinned extension)", exp("1782911632"), 1782911632);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: Expires parsing follows RFC 6265");
