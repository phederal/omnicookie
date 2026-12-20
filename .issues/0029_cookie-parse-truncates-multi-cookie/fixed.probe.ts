// fixed: single-cookie APIs refuse multi-cookie input loudly; file parser still returns all.
// Run from repo root: bun .issues/0029_cookie-parse-truncates-multi-cookie/fixed.probe.ts
import { Cookie, CookieJar, CookieParser } from "../../src/index.ts";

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
function threw(fn: () => unknown): boolean {
	try {
		fn();
		return false;
	} catch {
		return true;
	}
}

const multi = "a=1; Domain=example.com, b=2; Domain=example.com";
check("Cookie.parse multi throws", threw(() => Cookie.parse(multi)), true);
check("new Cookie(multi-string) throws", threw(() => new Cookie(multi)), true);
check(
	"CookieJar.add(multi-string) throws",
	threw(() => new CookieJar().add(multi)),
	true,
);
check("single cookie still parses (regression)", Cookie.parse("a=1; Domain=example.com").name, "a");
check("file parser still returns both (regression)", CookieParser.parse(multi).cookies.length, 2);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: multi-cookie truncation is loud");
