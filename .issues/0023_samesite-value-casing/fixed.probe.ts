// fixed: parsers canonicalize SameSite case-insensitively; unknown values are omitted, never passed through.
// Run from repo root: bun .issues/0023_samesite-value-casing/fixed.probe.ts
import { Cookie, CookieParser } from "../../src/index.ts";
import { SetCookieParser } from "../../src/parsers/setcookie-parser.ts";
import { JsonParser } from "../../src/parsers/json-parser.ts";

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

check("SC strict -> Strict", SetCookieParser.parse("a=1; SameSite=strict")?.sameSite, "Strict");
check("SC LAX -> Lax", SetCookieParser.parse("a=1; SameSite=LAX")?.sameSite, "Lax");
check("SC none -> None", SetCookieParser.parse("a=1; SameSite=none")?.sameSite, "None");
check("SC sTrIcT -> Strict", SetCookieParser.parse("a=1; SameSite=sTrIcT")?.sameSite, "Strict");
check("JSON strict -> Strict", JsonParser.parse('{"name":"a","value":"1","sameSite":"strict"}')?.[0]?.sameSite, "Strict");
check("JSON banana omitted", JsonParser.parse('{"name":"a","value":"1","sameSite":"banana"}')?.[0]?.sameSite, undefined);
check("JSON non-string omitted", JsonParser.parse('{"name":"a","value":"1","sameSite":true}')?.[0]?.sameSite, undefined);
check("pipeline JSON banana cookie retained", CookieParser.parse('{"name":"a","value":"1","domain":"example.com","sameSite":"banana"}').cookies.length, 1);
check("no silent Strict->Lax downgrade", Cookie.parse("a=1; Domain=example.com; SameSite=strict").sameSite, "Strict");
check("canonical stays (regression)", SetCookieParser.parse("a=1; SameSite=Strict")?.sameSite, "Strict");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: SameSite casing is canonicalized");
