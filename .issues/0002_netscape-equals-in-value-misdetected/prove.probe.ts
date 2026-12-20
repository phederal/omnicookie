// prove: a Netscape line whose value contains '=' (e.g. base64 padding) must parse as Netscape.
// Run from repo root: bun .issues/0002_netscape-equals-in-value-misdetected/prove.probe.ts
import { CookieParser } from "../../src/index.ts";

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

const line = ".example.com\tTRUE\t/\tTRUE\t0\tsession\tabc==";
const result = CookieParser.parse(line);
check("cookie count", result.cookies.length, 1);
check("name", result.cookies[0]?.name, "session");
check("value", result.cookies[0]?.value, "abc==");
check("domain", result.cookies[0]?.domain, ".example.com");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
