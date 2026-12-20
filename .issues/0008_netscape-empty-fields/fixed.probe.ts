// fixed: empty Netscape fields survive the direct parser, the Cookie round-trip and CookieParser.
// Empty VALUE must be preserved. Empty PATH: orchestrator decision per RFC 6265 default-path
// semantics — an empty path field normalizes to '/' (the TODO test in
// tests/unit/edge-cases.test.ts:55-61 expecting '' is superseded by this decision).
// Run from repo root: bun .issues/0008_netscape-empty-fields/fixed.probe.ts
import { Cookie, CookieParser } from "../../src/index.ts";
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

// Direct parser: empty value (trailing tab).
const emptyValue = NetscapeParser.parse("example.com\tTRUE\t/\tFALSE\t0\tname\t");
check("empty value: not null", emptyValue !== null, true);
check("empty value: value", emptyValue?.value, "");
check("empty value: name", emptyValue?.name, "name");

// Direct parser: empty path (consecutive tabs) must not shift the following fields.
const emptyPath = NetscapeParser.parse("example.com\tTRUE\t\tFALSE\t0\tname\tvalue");
check("empty path: not null", emptyPath !== null, true);
check("empty path: path normalized to '/' (RFC 6265 default-path)", emptyPath?.path, "/");
check("empty path: secure unshifted", emptyPath?.secure, false);
check("empty path: name unshifted", emptyPath?.name, "name");
check("empty path: value unshifted", emptyPath?.value, "value");

// Round-trip: the library's own Netscape output for an empty-value cookie must re-parse.
const ownLine = Cookie.from("name", "", { domain: "example.com" }).toNetscape();
const reparsed = NetscapeParser.parse(ownLine);
check("own toNetscape output re-parses (not null)", reparsed !== null, true);
check("own toNetscape output value", reparsed?.value, "");

// Full pipeline: empty-value Netscape cookie is accepted (validator allows empty value).
const full = CookieParser.parse("example.com\tTRUE\t/\tFALSE\t0\tname\t");
check("CookieParser empty value count", full.cookies.length, 1);
check("CookieParser empty value", full.cookies[0]?.value, "");

// Full pipeline: #HttpOnly_ Netscape cookie with empty value (trailing tab survives FileExtractor).
const fullHttpOnly = CookieParser.parse("#HttpOnly_example.com\tTRUE\t/\tFALSE\t0\tname\t");
check("CookieParser #HttpOnly_ empty value count", fullHttpOnly.cookies.length, 1);
check("CookieParser #HttpOnly_ empty value httpOnly", fullHttpOnly.cookies[0]?.httpOnly, true);
check("CookieParser #HttpOnly_ empty value", fullHttpOnly.cookies[0]?.value, "");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: empty Netscape fields are preserved");
