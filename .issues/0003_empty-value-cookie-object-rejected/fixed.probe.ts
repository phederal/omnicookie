// fixed: empty value is a valid cookie value through every layer (validator, parsers, Cookie, CookieJar).
// Run from repo root: bun .issues/0003_empty-value-cookie-object-rejected/fixed.probe.ts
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

function attempt(label: string, fn: () => unknown, expected: unknown): void {
	let actual: unknown;
	try {
		actual = fn();
	} catch (e) {
		actual = `threw: ${e instanceof Error ? e.message : String(e)}`;
	}
	check(label, actual, expected);
}

attempt("object ctor empty value", () => new Cookie({ name: "a", value: "" }).value, "");
attempt("Cookie.parse empty value", () => Cookie.parse("a=; Domain=example.com").value, "");
attempt(
	"CookieJar round-trip keeps empty-value cookie",
	() => {
		const jar = new CookieJar(new Cookie("a", "", { domain: "example.com" }));
		return CookieJar.parse(jar.stringify()).cookies.length;
	},
	1,
);
attempt("CookieParser empty value", () => CookieParser.parse("a=; Domain=example.com").cookies[0]?.value, "");

// Regression guards: missing name/value in object form must still be rejected.
attempt("object ctor missing value throws", () => new Cookie({ name: "a" } as never), "threw: Cookie object must have name and value properties");
attempt("object ctor missing name throws", () => new Cookie({ value: "v" } as never), "threw: Cookie object must have name and value properties");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: empty-value cookies work through all layers");
