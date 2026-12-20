// prove: chunked parsing must not split a multi-line (pretty-printed) JSON record across chunks.
// Run from repo root: bun .issues/0015_chunked-parse-splits-multiline-json/prove.probe.ts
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

const prettyObject = `{
	"domain": "example.com",
	"name": "multiline",
	"value": "test",
	"secure": true
}`;

const plain = CookieParser.parse(prettyObject);
check("plain pretty-object count", plain.cookies.length, 1);

const chunked = CookieParser.parse(prettyObject, { forceChunks: true, chunk: 50 });
check("chunked pretty-object count", chunked.cookies.length, 1);
check("chunked pretty-object name", chunked.cookies[0]?.name, "multiline");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
