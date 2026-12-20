// prove: Netscape includeSubdomains=TRUE for a subdomain must keep the leading dot (TRUE means that).
// Run from repo root: bun .issues/0009_netscape-subdomain-dot-lost/prove.probe.ts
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

const parsed = NetscapeParser.parse(".sub.example.com\tTRUE\t/\tFALSE\t0\ta\tb");
check("parsed domain", parsed?.domain, ".sub.example.com");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
