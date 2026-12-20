// fixed: invalid programmatic input is rejected (construct or serialize); valid input untouched.
// The probe accepts rejection at either point to not prescribe the exact layer.
// Run from repo root: bun .issues/0025_constructor-skips-validation/fixed.probe.ts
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
function throws(label: string, fn: () => unknown): void {
	let threw = false;
	try {
		fn();
	} catch {
		threw = true;
	}
	check(label, threw, true);
}

throws("value with CRLF rejected", () => new Cookie("n", "v\r\nSet-Cookie: evil=1").toSetCookie());
throws("name with semicolon rejected", () => new Cookie("bad;name", "v").toSetCookie());
throws("value with semicolon rejected", () => new Cookie("n", "v;evil=1").toSetCookie());
throws("domain with semicolon rejected", () => new Cookie("n", "v", { domain: "example.com; Secure" }).toSetCookie());
throws("path with CRLF rejected", () => new Cookie("n", "v", { path: "/\r\nX: y" }).toSetCookie());
throws("unparseable expires string rejected", () => new Cookie("n", "v", { expires: "not-a-date" }).toSetCookie());
throws("bogus sameSite rejected", () => new Cookie("n", "v", { sameSite: "Bogus" as never }).toSetCookie());
throws("empty name rejected", () => new Cookie("", "v").toSetCookie());

let validOk = false;
try {
	validOk = new Cookie("n", "v", { domain: "example.com", path: "/", secure: true, sameSite: "Strict" }).toSetCookie().startsWith("n=v");
} catch {
	validOk = false;
}
check("valid construction still works", validOk, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: constructors reject invalid input");
