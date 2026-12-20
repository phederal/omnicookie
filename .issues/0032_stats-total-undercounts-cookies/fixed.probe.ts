// fixed: stats.total counts cookie attempts like valid/formats, for every multi-cookie detection kind.
// Run from repo root: bun .issues/0032_stats-total-undercounts-cookies/fixed.probe.ts
import { CookieParser } from "../../src/index.ts";
import { CookieFormat } from "../../src/types.ts";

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

const jsonArr = CookieParser.parse('[{"name":"a","value":"1","domain":"example.com"},{"name":"b","value":"2","domain":"example.com"}]');
check("json array total", jsonArr.stats.total, 2);
check("json array valid", jsonArr.stats.valid, 2);
check("json array formats.json", jsonArr.stats.formats[CookieFormat.JSON], 2);

const cookieString = CookieParser.parse("a=1; b=2");
check("cookie-string total", cookieString.stats.total, 2);
check("cookie-string valid", cookieString.stats.valid, 2);

const joined = CookieParser.parse("a=1; Domain=example.com, b=2; Domain=example.com");
check("joined set-cookie total", joined.stats.total, 2);
check("joined set-cookie valid", joined.stats.valid, 2);

// Regression guard: one cookie per line keeps total == valid == lines.
const single = CookieParser.parse("a=1; Domain=example.com\nb=2; Domain=example.com");
check("single-per-line total", single.stats.total, 2);
check("single-per-line valid", single.stats.valid, 2);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: stats are consistent");
