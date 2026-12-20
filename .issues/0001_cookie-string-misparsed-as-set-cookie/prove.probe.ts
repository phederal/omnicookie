// prove: CookieParser must parse a Cookie: header line (cookie-string) into all pairs.
// Run from repo root: bun .issues/0001_cookie-string-misparsed-as-set-cookie/prove.probe.ts
import { CookieParser } from "../../src/index.ts";
import { CookieFormat } from "../../src/types.ts";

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

const result = CookieParser.parse("session=abc; user=john; theme=dark");
check("cookie names", result.cookies.map((c) => c.name), ["session", "user", "theme"]);
check("cookie-string stats", result.stats.formats[CookieFormat.COOKIE_STRING], 3);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
