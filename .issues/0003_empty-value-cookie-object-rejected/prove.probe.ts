// prove: Cookie.parse must accept a cookie with an empty value when CookieParser does.
// Run from repo root: bun .issues/0003_empty-value-cookie-object-rejected/prove.probe.ts
import { CookieParser, Cookie } from "../../src/index.ts";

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

// CookieParser layer accepts the empty value...
const parsed = CookieParser.parse("a=; Domain=example.com");
check("CookieParser count", parsed.cookies.length, 1);
check("CookieParser value", parsed.cookies[0]?.value, "");

// ...but Cookie.parse on the same string must not throw.
let value: unknown = "<threw>";
try {
	value = Cookie.parse("a=; Domain=example.com").value;
} catch (e) {
	value = `threw: ${e instanceof Error ? e.message : String(e)}`;
}
check("Cookie.parse empty value", value, "");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
