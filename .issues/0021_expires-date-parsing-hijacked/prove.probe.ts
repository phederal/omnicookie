// prove: digit-leading Expires dates must parse as dates (RFC 6265 §5.1.1), not as parseInt prefixes.
// Run from repo root: bun .issues/0021_expires-date-parsing-hijacked/prove.probe.ts
import { SetCookieParser } from "../../src/parsers/setcookie-parser.ts";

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

check(
	"digit-leading date",
	SetCookieParser.parse("a=1; Expires=01 Jan 2026 00:00:00 GMT")?.expires,
	Math.floor(Date.UTC(2026, 0, 1) / 1000),
);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
