// fixed: Max-Age=0 is expired everywhere isExpired() is consulted (incl. CookieJar.removeExpired).
// Run from repo root: bun .issues/0011_max-age-zero-not-expired/fixed.probe.ts
import { Cookie, CookieJar } from "../../src/index.ts";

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

check("programmatic maxAge 0", new Cookie("a", "b", { maxAge: 0 }).isExpired(), true);
check("parsed Max-Age=0", Cookie.parse("a=b; Domain=example.com; Max-Age=0").isExpired(), true);

const jar = new CookieJar();
jar.add(new Cookie("dead", "x", { domain: "example.com", maxAge: 0 }));
jar.add(new Cookie("alive", "y", { domain: "example.com", maxAge: 3600 }));
jar.removeExpired();
check("removeExpired drops Max-Age=0, keeps positive", jar.cookies.map((c) => c.name), ["alive"]);

// Regression guards.
check("maxAge 3600 not expired", new Cookie("a", "b", { maxAge: 3600 }).isExpired(), false);
check("past expires still expired", new Cookie("a", "b", { expires: 1 }).isExpired(), true);
check("no expiry not expired", new Cookie("a", "b").isExpired(), false);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: Max-Age=0 handled as expired");
