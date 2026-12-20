// fixed: forceChunks/chunk size never change the result, including multi-line JSON records.
// Run from repo root: bun .issues/0015_chunked-parse-splits-multiline-json/fixed.probe.ts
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
check("pretty object plain", CookieParser.parse(prettyObject).cookies.map((c) => c.name), ["multiline"]);
check("pretty object chunked 50", CookieParser.parse(prettyObject, { forceChunks: true, chunk: 50 }).cookies.map((c) => c.name), ["multiline"]);
check("pretty object chunked 200", CookieParser.parse(prettyObject, { forceChunks: true, chunk: 200 }).cookies.map((c) => c.name), ["multiline"]);

const prettyArray = `[
	{"domain":"example.com","name":"c1","value":"v1"},
	{"domain":"test.com","name":"c2","value":"v2","secure":true}
]`;
check("pretty array plain", CookieParser.parse(prettyArray).cookies.map((c) => c.name), ["c1", "c2"]);
check("pretty array chunked 50", CookieParser.parse(prettyArray, { forceChunks: true, chunk: 50 }).cookies.map((c) => c.name), ["c1", "c2"]);

// Regression guards: single-line JSON and ordinary lines remain transparent under chunking.
const singleLine = JSON.stringify({ name: "a", value: "v", domain: "example.com" });
check("single-line json chunked", CookieParser.parse(singleLine, { forceChunks: true, chunk: 50 }).cookies.map((c) => c.name), ["a"]);
const lines = "a=1; Domain=example.com\nb=2; Domain=example.com\n";
check("ordinary lines chunked", CookieParser.parse(lines, { forceChunks: true, chunk: 50 }).cookies.map((c) => c.name), ["a", "b"]);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: chunked parsing is transparent for multi-line JSON");
