// fixed: Netscape detection wins over '=' in the value, in both extractor and detector.
// Run from repo root: bun .issues/0002_netscape-equals-in-value-misdetected/fixed.probe.ts
import { CookieParser, CookieFormatDetector } from "../../src/index.ts";
import { CookieFormat } from "../../src/types.ts";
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

// '=' in value (base64 padding).
const eq = CookieParser.parse(".example.com\tTRUE\t/\tTRUE\t0\tsession\tabc==");
check("eq cookie count", eq.cookies.length, 1);
check("eq value", eq.cookies[0]?.value, "abc==");
check("eq stats netscape", eq.stats.formats[CookieFormat.NETSCAPE], 1);

// '=' and ';' in value: the standalone detector must still classify the line as Netscape
// (a ';' inside a value is then rejected by the validator's value rules — out of scope here).
const semiLine = ".example.com\tTRUE\t/\tTRUE\t0\tsession\ta;b=c";
check("detector eq+semi format", CookieFormatDetector.detect(semiLine)?.format, CookieFormat.NETSCAPE);

// Direct parser already handles these lines; full pipeline must agree (parity).
check("direct parser eq value", NetscapeParser.parse(".example.com\tTRUE\t/\tTRUE\t0\tsession\tabc==")?.value, "abc==");

// Regression guard: ordinary Set-Cookie still detected as such.
check("detector set-cookie", CookieFormatDetector.detect("a=1; Domain=example.com")?.format, CookieFormat.SET_COOKIE);

// Additional strict-check guards: 7-field cookie-string is not Netscape, space-separated and #HttpOnly_ Netscape are.
check("detector 7-pair cookie-string", CookieFormatDetector.detect("a=1; b=2; c=3; d=4; e=5; f=6; g=7")?.format, CookieFormat.COOKIE_STRING);
check("detector space netscape eq+semi", CookieFormatDetector.detect("example.com TRUE / FALSE 0 session a;b=c")?.format, CookieFormat.NETSCAPE);
check("detector httponly netscape eq+semi", CookieFormatDetector.detect("#HttpOnly_.example.com\tTRUE\t/\tTRUE\t0\tsession\ta;b=c")?.format, CookieFormat.NETSCAPE);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: netscape values with '=' parse correctly");
