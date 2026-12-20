// fixed: domains canonicalized (lowercase, trailing dot stripped) everywhere; no dot requirement or port hacks.
// Run from repo root: bun .issues/0017_domain-not-canonicalized/fixed.probe.ts
import { Cookie, CookieJar, CookieParser } from "../../src/index.ts";
import { SetCookieParser } from "../../src/parsers/setcookie-parser.ts";
import { JsonParser } from "../../src/parsers/json-parser.ts";
import { NetscapeParser } from "../../src/parsers/netscape-parser.ts";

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

check("SC uppercase -> lowercase", SetCookieParser.parse("a=1; Domain=EXAMPLE.COM")?.domain, "example.com");
check("Netscape uppercase -> lowercase dotted", NetscapeParser.parse("EXAMPLE.COM\tTRUE\t/\tFALSE\t0\ta\tb")?.domain, ".example.com");
check("JSON uppercase -> lowercase", JsonParser.parse('{"name":"a","value":"1","domain":"EXAMPLE.COM"}')?.[0]?.domain, "example.com");
check("programmatic domain lowercased", new Cookie("a", "1", { domain: "EXAMPLE.COM" }).domain, "example.com");
check("empty Domain= ignored (undefined)", SetCookieParser.parse("a=1; Domain=")?.domain, undefined);
check("empty Domain= cookie retained by pipeline", CookieParser.parse("a=1; Domain=").cookies.length, 1);
check("single-label domain accepted", CookieParser.parse("a=1; Domain=intranet").cookies[0]?.domain, "intranet");
check("trailing dot stripped", CookieParser.parse("a=1; Domain=example.com.").cookies[0]?.domain, "example.com");
check("LOCALHOST accepted as localhost", CookieParser.parse("a=1; Domain=LOCALHOST").cookies[0]?.domain, "localhost");
check("domain with port rejected (no hack)", CookieParser.parse("a=1; Domain=localhost:3000").cookies.length, 0);

// Jar identity is case-insensitive on the domain.
const jar = new CookieJar();
jar.add(new Cookie("n", "1", { domain: "EXAMPLE.COM" }));
jar.add(new Cookie("n", "2", { domain: "example.com" }));
check("jar dedups case-variant domains", jar.cookies.length, 1);
check("jar remove by differently-cased domain", jar.remove("n", "ExAmPlE.com"), true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: domains are canonicalized");
