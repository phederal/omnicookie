// fixed: validator rejects separator characters in cookie names, keeps accepting real token names.
// Contract: validator header claims RFC 6265 regex (src/cookie-validator.ts:5); cookie-name = token,
// token excludes separators ()<>@,;:\"/[]?={} SP HT and CTLs (RFC 6265 sec.4.1.1 / RFC 2616 sec.2.2).
// Run from repo root: bun .issues/0014_validator-name-allows-separators/fixed.probe.ts
import { CookieValidator } from "../../src/cookie-validator.ts";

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

const invalidNames = ["a(b", "a)b", "a,b", "a/b", 'a"b', "a\\b", "a@b", "a[b", "a]b", "a?b", "a{b", "a}b", "a<b", "a>b", "a;b", "a=b", "a:b"];
for (const name of invalidNames) {
	const errors = CookieValidator.validate({ name, value: "v", domain: "example.com" }, 1, name);
	check(`reject name ${JSON.stringify(name)}`, errors.length > 0, true);
}

// Regression guards: genuine token names stay valid (incl. __Secure-/__Host- prefixes from validator tests).
const validNames = ["sessionid", "user_id", "auth-token", "SESSIONID", "a", "test123", "__Secure-ID", "__Host-id"];
for (const name of validNames) {
	const errors = CookieValidator.validate({ name, value: "v", domain: "example.com" }, 1, name);
	check(`accept name ${JSON.stringify(name)}`, errors.length, 0);
}

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: cookie-name validation matches RFC 6265 token");
