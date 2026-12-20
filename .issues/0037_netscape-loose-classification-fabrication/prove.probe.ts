// prove: a log-shaped 7-token line must not fabricate a Netscape cookie through CookieParser.
// Run from repo root: bun .issues/0037_netscape-loose-classification-fabrication/prove.probe.ts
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

const r = CookieParser.parse("worker007.example nightly /usr job FAILED cleanup TRUE");
check("fabricated cookie count", r.cookies.length, 0);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
