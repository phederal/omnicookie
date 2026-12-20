// prove: percent-encoded values in a Cookie header must survive the pipeline like in other formats.
// Run from repo root: bun .issues/0031_stringparser-percent-decoding-parity/prove.probe.ts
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

const r = CookieParser.parse("x=hello%20world; b=2");
check("both cookies retained", r.cookies.map((c) => c.name), ["x", "b"]);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
