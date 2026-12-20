// prove: NetscapeParser must keep empty fields (empty value / empty path), not return null.
// Run from repo root: bun .issues/0008_netscape-empty-fields/prove.probe.ts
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

const emptyValue = NetscapeParser.parse("example.com\tTRUE\t/\tFALSE\t0\tname\t");
check("empty value: parsed is not null", emptyValue !== null, true);
check("empty value: value", emptyValue?.value, "");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
