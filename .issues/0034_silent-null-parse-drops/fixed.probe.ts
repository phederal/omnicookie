// fixed: every dropped detection/item leaves an error entry; valid input stays error-free.
// Run from repo root: bun .issues/0034_silent-null-parse-drops/fixed.probe.ts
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

const badJson = CookieParser.parse('{"invalid": json}');
check("bad json: no cookies", badJson.cookies.length, 0);
check("bad json: error recorded", badJson.errors.length >= 1, true);

const emptyName = CookieParser.parse("=noname; Domain=example.com");
check("empty name: no cookies", emptyName.cookies.length, 0);
check("empty name: error recorded", emptyName.errors.length >= 1, true);

const partialArray = CookieParser.parse('[{"name":"a","value":"1","domain":"example.com"},{"name":"b","domain":"example.com"}]');
check("partial json array: valid kept", partialArray.cookies.map((c) => c.name), ["a"]);
check("partial json array: skipped item errored", partialArray.errors.length >= 1, true);

// Regression guard: fully valid input produces no errors.
const good = CookieParser.parse("a=1; Domain=example.com");
check("valid input: cookie kept", good.cookies.length, 1);
check("valid input: no errors", good.errors.length, 0);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: no silent drops");
