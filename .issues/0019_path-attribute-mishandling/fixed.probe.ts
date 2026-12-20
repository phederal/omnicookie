// fixed: invalid Path attributes are ignored (default path) in parsers; ';'/CTL paths never validate.
// RFC 6265 §5.2.4 (path-av processing), §4.1.1 (path-value excludes CTL and ';').
// Run from repo root: bun .issues/0019_path-attribute-mishandling/fixed.probe.ts
import { CookieParser } from "../../src/index.ts";
import { CookieValidator } from "../../src/cookie-validator.ts";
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

check("SC Path=foo ignored", SetCookieParser.parse("a=1; Path=foo")?.path, undefined);
check("SC Path=foo cookie retained (pipeline)", CookieParser.parse("a=1; Domain=example.com; Path=foo").cookies.length, 1);
check("SC Path= empty ignored", SetCookieParser.parse("a=1; Path=")?.path, undefined);
check("JSON path=foo omitted on parse", JsonParser.parse('{"name":"a","value":"1","domain":"example.com","path":"foo"}')?.[0]?.path, undefined);
check("JSON path=foo cookie retained (pipeline)", CookieParser.parse('{"name":"a","value":"1","domain":"example.com","path":"foo"}').cookies.length, 1);

// Validator must reject ';' and control characters in paths (header-injection surface).
const base = { name: "a", value: "1", domain: "example.com" };
check("path with semicolon rejected", CookieValidator.validate({ ...base, path: "/x;Secure" }, 1, "x").length > 0, true);
check("path with CTL rejected", CookieValidator.validate({ ...base, path: "/foo\x01bar" }, 1, "x").length > 0, true);
check("path with DEL rejected", CookieValidator.validate({ ...base, path: "/foo\x7fbar" }, 1, "x").length > 0, true);

// Regression guards.
check("valid path kept", SetCookieParser.parse("a=1; Path=/api/v2")?.path, "/api/v2");
check("valid path validates", CookieValidator.validate({ ...base, path: "/api/v2" }, 1, "x").length, 0);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: Path handling follows RFC 6265");
