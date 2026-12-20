// fixed: CookieJar identity is (name, domain, path) — different paths coexist, same triple replaces.
// Run from repo root: bun .issues/0010_cookiejar-ignores-path-in-identity/fixed.probe.ts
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

const jar = new CookieJar();
jar.add(new Cookie("a", "1", { domain: "example.com", path: "/api" }));
jar.add(new Cookie("a", "2", { domain: "example.com", path: "/other" }));
check("different paths coexist", jar.cookies.length, 2);

// Same name+domain+path replaces (existing documented/tested behavior, tests/unit/cookiejar.test.ts:48-54).
jar.add(new Cookie("a", "3", { domain: "example.com", path: "/api" }));
check("same triple replaces: size", jar.cookies.length, 2);
check("same triple replaces: value", jar.cookies.find((c) => c.path === "/api")?.value, "3");
check("other path untouched", jar.cookies.find((c) => c.path === "/other")?.value, "2");

// Default path '/' cookies still replace each other.
const jar2 = new CookieJar(new Cookie("s", "x", { domain: ".example.com" }));
jar2.add(new Cookie("s", "y", { domain: ".example.com" }));
check("default-path replace: size", jar2.cookies.length, 1);
check("default-path replace: value", jar2.cookies[0]?.value, "y");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: jar identity includes path");
