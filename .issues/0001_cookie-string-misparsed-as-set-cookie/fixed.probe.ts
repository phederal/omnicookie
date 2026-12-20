// fixed: cookie-string lines parse fully via CookieParser; Set-Cookie detection unchanged.
// Run from repo root: bun .issues/0001_cookie-string-misparsed-as-set-cookie/fixed.probe.ts
import { CookieParser, CookieFormatDetector, FileExtractor } from "../../src/index.ts";
import { CookieFormat } from "../../src/types.ts";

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

const line = CookieParser.parse("session=abc; user=john; theme=dark");
check("cookie names", line.cookies.map((c) => c.name), ["session", "user", "theme"]);
check("cookie values", line.cookies.map((c) => c.value), ["abc", "john", "dark"]);
check("cookie-string stats", line.stats.formats[CookieFormat.COOKIE_STRING], 3);

// Parity with the standalone detector, which already classifies this line correctly.
check(
	"detector format",
	CookieFormatDetector.detect("session=abc; user=john; theme=dark")?.format,
	CookieFormat.COOKIE_STRING,
);

// Regression guard: a real Set-Cookie line (has attributes) stays Set-Cookie with 1 cookie.
const setCookie = CookieParser.parse("auth=xyz; Domain=example.com; Path=/api; Secure; HttpOnly");
check("set-cookie count", setCookie.cookies.length, 1);
check("set-cookie stats", setCookie.stats.formats[CookieFormat.SET_COOKIE], 1);
check("set-cookie domain", setCookie.cookies[0]?.domain, "example.com");

// Additional: single pair without ';' stays Set-Cookie.
check(
	"single-pair extractor format",
	FileExtractor.extractCookieLines("a=1")[0]?.format,
	CookieFormat.SET_COOKIE,
);

// Additional: two-pair cookie-string parses both cookies.
const twoPair = CookieParser.parse("a=1; b=2");
check("two-pair cookie names", twoPair.cookies.map((c) => c.name), ["a", "b"]);
check("two-pair cookie-string stats", twoPair.stats.formats[CookieFormat.COOKIE_STRING], 2);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: cookie-string parsing is correct");
