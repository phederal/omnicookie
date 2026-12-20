// prove: maxJsonSize must apply consistently — single-line JSON over the limit is currently accepted.
// Run from repo root: bun .issues/0036_maxjsonsize-inconsistent/prove.probe.ts
import { FileExtractor } from "../../src/index.ts";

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

const singleLine = `{"name":"a","value":"${"x".repeat(1000)}","domain":"example.com"}`;
const detections = FileExtractor.extractCookieLines(singleLine, { maxJsonSize: 100 });
check("single-line JSON over limit is dropped like multiline", detections.length, 0);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
