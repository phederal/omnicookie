// prove: JSON cookies with a string `expires` (allowed by CookieInit) must not silently lose it.
// Run from repo root: bun .issues/0013_json-string-expires-dropped/prove.probe.ts
import { JsonParser } from "../../src/parsers/json-parser.ts";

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

const iso = "2026-01-01T00:00:00Z";
const parsed = JsonParser.parse(`{"name":"a","value":"v","domain":"example.com","expires":"${iso}"}`);
check("string expires converted to unix seconds", parsed?.[0]?.expires, Math.floor(Date.parse(iso) / 1000));

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
