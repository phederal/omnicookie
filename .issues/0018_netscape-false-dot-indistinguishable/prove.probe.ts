// prove: Netscape FALSE with a leading-dot domain must differ from TRUE (host-only vs domain cookie).
// Run from repo root: bun .issues/0018_netscape-false-dot-indistinguishable/prove.probe.ts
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
	"FALSE dotted apex domain",
	NetscapeParser.parse(".example.com\tFALSE\t/\tFALSE\t0\tname\tvalue")?.domain,
	"example.com",
);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
