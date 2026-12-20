// prove: only the exact '#HttpOnly_' prefix marks HttpOnly Netscape; '#H...' lines must not be mangled.
// Run from repo root: bun .issues/0030_httponly-prefix-lax/prove.probe.ts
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

check(
	"'#HelloWorld...' is not a cookie",
	NetscapeParser.parse("#HelloWorldexample.com\tTRUE\t/\tFALSE\t0\tname\tvalue"),
	null,
);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
