// fixed: epoch 0 means expired everywhere; Netscape session (0 in file) stays a session cookie.
// Run from repo root: bun .issues/0026_expires-zero-falsy-ambiguity/fixed.probe.ts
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

check("expires:0 isExpired", new Cookie("n", "v", { expires: 0 }).isExpired(), true);
check("expires:0 serializes epoch", new Cookie("n", "v", { expires: 0 }).toSetCookie().includes("Expires=Thu, 01 Jan 1970 00:00:00 GMT"), true);
check("Date(0) isExpired (regression)", new Cookie("n", "v", { expires: new Date(0) }).isExpired(), true);
check("Netscape session 0 -> expires undefined", NetscapeParser.parse("example.com\tTRUE\t/\tFALSE\t0\tname\tvalue")?.expires, undefined);
check("Netscape nonzero expires kept", NetscapeParser.parse("example.com\tTRUE\t/\tFALSE\t1234567890\tname\tvalue")?.expires, 1234567890);
check("Set-Cookie epoch isExpired", Cookie.parse("n=v; Domain=example.com; Expires=Thu, 01 Jan 1970 00:00:00 GMT").isExpired(), true);

const session = CookieParser.parse("example.com\tTRUE\t/\tFALSE\t0\tname\tvalue").cookies[0]!;
check("netscape session via pipeline: not expired", new Cookie(session).isExpired(), false);
check("netscape session via pipeline: no Expires emitted", new Cookie(session).toSetCookie().includes("Expires="), false);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: epoch and session aredisambiguated");
