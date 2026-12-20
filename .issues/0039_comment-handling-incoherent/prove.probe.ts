// prove: comments containing '=' and ';' must be comments for the detector too.
// Run from repo root: bun .issues/0039_comment-handling-incoherent/prove.probe.ts
import { CookieFormatDetector } from "../../src/index.ts";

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

check("line comment with =; is null", CookieFormatDetector.detect("// a=b; c=d"), null);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
