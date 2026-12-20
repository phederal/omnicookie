// prove: chunked parsing must be transparent — same cookie with/without forceChunks.
// Run from repo root: bun .issues/0007_chunked-parse-midline-cut/prove.probe.ts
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

// One long line (no newline within 1000 chars of any 50-char boundary).
const line = "sessionid=" + "a".repeat(150) + "; Domain=example.com; Path=/; Secure";

const plain = CookieParser.parse(line);
check("plain cookie count", plain.cookies.length, 1);
check("plain value length", plain.cookies[0]?.value.length, 150);

const chunked = CookieParser.parse(line, { forceChunks: true, chunk: 50 });
check("chunked cookie count", chunked.cookies.length, 1);
check("chunked name", chunked.cookies[0]?.name, "sessionid");
check("chunked value length", chunked.cookies[0]?.value.length, 150);
check("chunked domain", chunked.cookies[0]?.domain, "example.com");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
