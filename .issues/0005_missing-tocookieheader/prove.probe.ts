// prove: README documents Cookie#toCookieHeader() as alias for toCookieString() — it must exist.
// Run from repo root: bun .issues/0005_missing-tocookieheader/prove.probe.ts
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

const cookie = Cookie.from("session", "abc");
check("typeof toCookieHeader", typeof (cookie as { toCookieHeader?: unknown }).toCookieHeader, "function");

let viaHeader: unknown = "<missing>";
try {
	viaHeader = (cookie as unknown as { toCookieHeader(): string }).toCookieHeader();
} catch (e) {
	viaHeader = `threw: ${e instanceof Error ? e.message : String(e)}`;
}
check("toCookieHeader() value (alias of toCookieString)", viaHeader, cookie.toCookieString());

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
