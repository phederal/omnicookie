// fixed: domain is optional end-to-end (RFC 6265 host-only cookies); own serializers round-trip.
// Run from repo root: bun .issues/0016_domainless-cookie-rejected/fixed.probe.ts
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

attempt("own toSetCookie round-trips", () => Cookie.parse(new Cookie("n", "v").toSetCookie()).name, "n");
attempt("own toCookieString round-trips", () => Cookie.parse(new Cookie("n", "v").toCookieString()).name, "n");
attempt("own JSON round-trips", () => Cookie.parse(new Cookie("n", "v").stringify()).name, "n");
attempt("own toNetscape (domain set) round-trips", () => Cookie.parse(new Cookie("n", "v", { domain: "example.com" }).toNetscape()).name, "n");

check("Set-Cookie without Domain parsed", CookieParser.parse("n=v; Path=/; Secure").cookies.length, 1);
check("Set-Cookie without Domain: domain undefined", CookieParser.parse("n=v; Path=/; Secure").cookies[0]?.domain, undefined);
check("JSON without domain parsed", CookieParser.parse('{"name":"n","value":"v"}').cookies.length, 1);

// Jar can address a domain-less cookie without casting through undefined.
attempt(
	"jar remove domain-less by name only",
	() => {
		const jar = new CookieJar(new Cookie("s", "x"));
		return (jar as unknown as { remove(name: string): boolean }).remove("s");
	},
	true,
);

// Regression guard: a present-but-invalid domain is still rejected.
check("invalid domain still rejected", CookieParser.parse("a=1; Domain=bad_domain.example").cookies.length, 0);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: domain-less cookies work end-to-end");
