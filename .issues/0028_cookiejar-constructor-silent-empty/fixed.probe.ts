// fixed: constructor accepts homogeneous and mixed Cookie/CookieJar inputs; unsupported shapes throw loudly.
// Run from repo root: bun .issues/0028_cookiejar-constructor-silent-empty/fixed.probe.ts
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
function attempt(label: string, fn: () => unknown, expected: unknown): void {
	let actual: unknown;
	try {
		actual = fn();
	} catch (e) {
		actual = `threw: ${e instanceof Error ? e.constructor.name : String(e)}`;
	}
	check(label, actual, expected);
}

check("mixed Cookie+Jar", new CookieJar([new Cookie("a", "1"), new CookieJar(new Cookie("b", "2"))]).cookies.length, 2);
check("mixed Jar+Cookie", new CookieJar([new CookieJar(new Cookie("b", "2")), new Cookie("a", "1")]).cookies.length, 2);
attempt("plain objects throw", () => new CookieJar([{ name: "b", value: "2" }] as never).cookies.length, "threw: TypeError");
attempt("string input throws", () => new CookieJar("a=1" as never).cookies.length, "threw: TypeError");
attempt("string array throws", () => new CookieJar(["a=1", "b=2"] as never).cookies.length, "threw: TypeError");

// Regression guards: documented homogeneous forms unchanged.
check("single Cookie", new CookieJar(new Cookie("a", "1")).cookies.length, 1);
check("Cookie array", new CookieJar([new Cookie("a", "1"), new Cookie("b", "2")]).cookies.length, 2);
check("CookieJar array", new CookieJar([new CookieJar(new Cookie("a", "1")), new CookieJar(new Cookie("b", "2"))]).cookies.length, 2);
check("empty jar", new CookieJar().cookies.length, 0);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: constructor input handling is loud and complete");
