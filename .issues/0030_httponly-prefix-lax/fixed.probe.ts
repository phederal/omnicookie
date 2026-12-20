// fixed: '#HttpOnly_' recognition is exact in NetscapeParser and extractor; genuine lines unaffected.
// Run from repo root: bun .issues/0030_httponly-prefix-lax/fixed.probe.ts
import { FileExtractor } from "../../src/index.ts";
import { NetscapeParser } from "../../src/parsers/netscape-parser.ts";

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

const genuine = NetscapeParser.parse("#HttpOnly_.example.com\tTRUE\t/\tTRUE\t0\tsession\ttoken123");
check("genuine #HttpOnly_ domain", genuine?.domain, ".example.com");
check("genuine #HttpOnly_ flag", genuine?.httpOnly, true);
check("'#HelloWorld' rejected", NetscapeParser.parse("#HelloWorldexample.com\tTRUE\t/\tFALSE\t0\tname\tvalue"), null);
check("'#HttpOnlyX' (no underscore) rejected", NetscapeParser.parse("#HttpOnlyXexample.com\tTRUE\t/\tFALSE\t0\tname\tvalue"), null);
check("extractor: '#HttpOnly_' prose is not a detection", FileExtractor.extractCookieLines("#HttpOnly_just a comment mentioning prefix").length, 0);
check("extractor: genuine #HttpOnly_ line detected", FileExtractor.extractCookieLines("#HttpOnly_.example.com\tTRUE\t/\tTRUE\t0\tsession\ttoken123").length, 1);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: HttpOnly prefix is exact");
