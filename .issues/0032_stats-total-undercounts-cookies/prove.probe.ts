// prove: stats.total must count cookies (like valid/formats), so valid <= total holds.
// Run from repo root: bun .issues/0032_stats-total-undercounts-cookies/prove.probe.ts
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

const r = CookieParser.parse('[{"name":"a","value":"1","domain":"example.com"},{"name":"b","value":"2","domain":"example.com"}]');
check("total counts both cookies", r.stats.total, 2);
check("valid <= total invariant", r.stats.valid <= r.stats.total, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
