// fixed: Netscape classification in the pipeline is strict (fields[1]/[3] TRUE/FALSE); no fabrication.
// Detector component leniency (invalid booleans) is a pinned API behavior and stays — see issue.
import { CookieParser, CookieFormatDetector } from "../../src/index.ts";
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

// Log-shaped line: 7 space tokens, 'TRUE' only as last field — must not fabricate.
check("log line yields no cookie", CookieParser.parse("worker007.example nightly /usr job FAILED cleanup TRUE").cookies.length, 0);

// Seven-token cookie-string containing TRUE as a value stays cookie-string, not Netscape.
const sevenPairs = CookieParser.parse("a=TRUE; b=2; c=3; d=4; e=5; f=6; g=7");
check("seven-pair cookie-string count", sevenPairs.cookies.length, 7);
check("seven-pair not netscape", sevenPairs.stats.formats[CookieFormat.NETSCAPE], 0);

// Tab-separated Netscape with invalid boolean tokens: detector pins NETSCAPE (component API),
// strict pipeline classification drops it — consistent strictness is the chosen trade-off (see issue).
const invalidBoolLine = "example.com\tINVALID\t/\tNOTBOOL\t1234567890\tsessionid\tabc123";
check("detector loose pin intact", CookieFormatDetector.detect(invalidBoolLine)?.format, CookieFormat.NETSCAPE);
check("pipeline strict: invalid-bool tab line yields no cookie", CookieParser.parse(invalidBoolLine).cookies.length, 0);

// Regression guards: genuine Netscape lines still parse.
check("genuine tab netscape", CookieParser.parse("example.com\tTRUE\t/\tFALSE\t0\tname\tvalue").cookies.length, 1);
check("genuine dotted TRUE netscape", CookieParser.parse(".example.com\tTRUE\t/\tTRUE\t0\tsession\ttok").cookies[0]?.name, "session");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: netscape classification is strict in the pipeline");
