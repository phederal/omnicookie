// prove: after a truncated JSON block, a following Netscape line must be recovered (not swallowed).
// Run from repo root: bun .issues/0038_truncated-json-recovery-equals-only/prove.probe.ts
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

const content = '{\n"name":"incomplete",\n"value":"test"\nexample.com\tTRUE\t/\tFALSE\t0\tsess\ttok';
const r = CookieParser.parse(content);
check("recovered cookie count", r.cookies.length, 1);
check("recovered cookie name", r.cookies[0]?.name, "sess");

if (failures > 0) {
	console.log(`BUG REPRODUCED (1 check(s) failed)`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
