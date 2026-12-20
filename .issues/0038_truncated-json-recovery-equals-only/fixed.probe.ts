// fixed: truncated JSON is abandoned and the following cookie line recovered — Netscape, JSON, Set-Cookie alike.
// Run from repo root: bun .issues/0038_truncated-json-recovery-equals-only/fixed.probe.ts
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

const truncated = '{\n"name":"incomplete",\n"value":"test"\n';

const afterNetscape = CookieParser.parse(truncated + "example.com\tTRUE\t/\tFALSE\t0\tsess\ttok");
check("after truncated: netscape recovered", afterNetscape.cookies.map((c) => c.name), ["sess"]);

const afterJson = CookieParser.parse(truncated + '{"name":"j","value":"v","domain":"example.com"}');
check("after truncated: single-line JSON recovered", afterJson.cookies.map((c) => c.name), ["j"]);

// Regression guard: the already-working Set-Cookie recovery (pinned at file-extractor level).
const afterSetCookie = CookieParser.parse(truncated + "cookie=value; Domain=example.com");
check("after truncated: set-cookie recovered", afterSetCookie.cookies.map((c) => c.name), ["cookie"]);

// Regression guard: complete multi-line JSON still parses as one record.
const complete = '{\n"name":"full",\n"value":"v",\n"domain":"example.com"\n}';
check("complete multiline JSON intact", CookieParser.parse(complete).cookies.map((c) => c.name), ["full"]);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: recovery works for every following format");
