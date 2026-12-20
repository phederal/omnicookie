// fixed: forceChunks/chunk size never change the result — for Set-Cookie lines, JSON lines and normal files.
// Run from repo root: bun .issues/0007_chunked-parse-midline-cut/fixed.probe.ts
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

// 1. Long Set-Cookie line, tiny chunks.
const line = "sessionid=" + "a".repeat(150) + "; Domain=example.com; Path=/; Secure";
const chunkedLine = CookieParser.parse(line, { forceChunks: true, chunk: 50 });
check("long line chunked count", chunkedLine.cookies.length, 1);
check("long line chunked value length", chunkedLine.cookies[0]?.value.length, 150);

// 2. Long single-line JSON, tiny chunks.
const jsonLine = JSON.stringify({ name: "a", value: "v".repeat(200), domain: "example.com" });
const chunkedJson = CookieParser.parse(jsonLine, { forceChunks: true, chunk: 50 });
check("json chunked count", chunkedJson.cookies.length, 1);
check("json chunked name", chunkedJson.cookies[0]?.name, "a");
check("json chunked value length", chunkedJson.cookies[0]?.value.length, 200);

// 3. Ordinary multi-line content: chunked == plain (already the documented invariant).
const content = "a=1; Domain=example.com\nb=2; Domain=example.com\nc=3; Domain=example.com\n";
const plain = CookieParser.parse(content);
const chunked = CookieParser.parse(content, { forceChunks: true, chunk: 50 });
check("ordinary plain names", plain.cookies.map((c) => c.name), ["a", "b", "c"]);
check("ordinary chunked names", chunked.cookies.map((c) => c.name), ["a", "b", "c"]);

// 4. Long line followed by normal lines, chunked — all cookies present.
const longThenNormal = line + "\nx=1; Domain=example.com\ny=2; Domain=example.com\n";
const chunkedLongThenNormal = CookieParser.parse(longThenNormal, { forceChunks: true, chunk: 50 });
check("long-then-normal chunked names", chunkedLongThenNormal.cookies.map((c) => c.name), ["sessionid", "x", "y"]);
check("long-then-normal chunked long value length", chunkedLongThenNormal.cookies[0]?.value.length, 150);

// 5. A >1000-char line after other short lines with chunk:50 — all cookies present.
const veryLongLine = "big=" + "b".repeat(1200) + "; Domain=example.com; Path=/; Secure";
const shortThenVeryLong = "p=1; Domain=example.com\nq=2; Domain=example.com\n" + veryLongLine + "\nr=3; Domain=example.com\n";
const chunkedShortThenVeryLong = CookieParser.parse(shortThenVeryLong, { forceChunks: true, chunk: 50 });
check("short-then->1000 chunked names", chunkedShortThenVeryLong.cookies.map((c) => c.name), ["p", "q", "big", "r"]);
check("short-then->1000 chunked big value length", chunkedShortThenVeryLong.cookies[2]?.value.length, 1200);

// 6. chunk:0 throws RangeError promptly (guard before any chunking).
let chunkZeroError: unknown = null;
try {
	CookieParser.parse(line, { forceChunks: true, chunk: 0 });
} catch (e) {
	chunkZeroError = e;
}
check("chunk:0 throws RangeError", chunkZeroError instanceof RangeError, true);
check("chunk:0 error message", chunkZeroError instanceof Error ? chunkZeroError.message : String(chunkZeroError), "chunk must be a positive integer");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: chunked parsing is transparent");
