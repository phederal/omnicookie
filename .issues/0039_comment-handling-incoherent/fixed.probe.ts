// fixed: comment forms are comments in detector and extractor alike; real cookies after them survive.
// Run from repo root: bun .issues/0039_comment-handling-incoherent/fixed.probe.ts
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

// Detector: every comment form containing '=' + ';' is a comment (null), incl. HTML.
check("detector // comment", CookieFormatDetector.detect("// a=b; c=d"), null);
check("detector # comment", CookieFormatDetector.detect("# note a=b; c=d"), null);
check("detector /* comment", CookieFormatDetector.detect("/* a=b; c=d */"), null);
check("detector HTML comment", CookieFormatDetector.detect("<!-- a=b; c=d -->"), null);
// Regression guard: the #HttpOnly_ exception must not be eaten by comment handling.
check(
	"detector #HttpOnly_ still netscape",
	CookieFormatDetector.detect("#HttpOnly_.example.com\tTRUE\t/\tFALSE\t0\ts\tt")?.format,
	CookieFormat.NETSCAPE,
);

// Pipeline: HTML comment line produces no cookie and no errors; the real cookie survives.
const html = CookieParser.parse('<!-- <div class="x" data-y="a=b"> -->\na=1; Domain=example.com');
check("pipeline HTML comment: only real cookie", html.cookies.map((c) => c.name), ["a"]);
check("pipeline HTML comment: no errors", html.errors.length, 0);

// Pipeline: block-comment body lines are comments, not cookies.
const block = CookieParser.parse("/*\nconst a = b;\n*/\na=1; Domain=example.com");
check("pipeline block body: only real cookie", block.cookies.map((c) => c.name), ["a"]);
check("pipeline block body: no errors", block.errors.length, 0);

// Pipeline: a cookie after a same-line block comment is not lost.
const sameLine = CookieParser.parse("/* c */ a=b; Domain=example.com");
check("pipeline same-line block comment: cookie kept", sameLine.cookies.map((c) => c.name), ["a"]);

// Pipeline: path-like lines starting with '/' fabricate nothing.
const pathLine = CookieParser.parse("/tmp/path=foo; bar=baz");
check("pipeline slash path line: no fabricated cookies", pathLine.cookies.length, 0);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: comment handling is coherent");
