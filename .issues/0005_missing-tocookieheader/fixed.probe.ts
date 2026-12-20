// fixed: toCookieHeader() exists and is an alias for toCookieString().
// Run from repo root: bun .issues/0005_missing-tocookieheader/fixed.probe.ts
import { Cookie } from "../../src/index.ts";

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

const a = Cookie.from("session", "abc");
const b = new Cookie("auth=xyz; Domain=example.com; Path=/api");

check("typeof a.toCookieHeader", typeof (a as { toCookieHeader?: unknown }).toCookieHeader, "function");
check("a.toCookieHeader() === a.toCookieString()", (a as unknown as { toCookieHeader(): string }).toCookieHeader?.(), a.toCookieString());
check("b.toCookieHeader() === b.toCookieString()", (b as unknown as { toCookieHeader(): string }).toCookieHeader?.(), b.toCookieString());
check("toCookieString unchanged", a.toCookieString(), "session=abc");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: toCookieHeader is a working alias");
