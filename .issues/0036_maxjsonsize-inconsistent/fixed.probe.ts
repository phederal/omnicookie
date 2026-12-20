// fixed: maxJsonSize applies on every JSON path, is configurable via ParserConfig, and drops are visible.
// Run from repo root: bun .issues/0036_maxjsonsize-inconsistent/fixed.probe.ts
import { CookieParser, FileExtractor } from "../../src/index.ts";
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

const bigValue = "x".repeat(1000);
const singleLine = `{"name":"a","value":"${bigValue}","domain":"example.com"}`;
const multiline = `{\n"name":"a",\n"value":"${bigValue}",\n"domain":"example.com"\n}`;
const interrupted = `{\n"name":"a",\n"value":"${bigValue}"\nkey=val; Domain=example.com`;

check("single-line over limit dropped", FileExtractor.extractCookieLines(singleLine, { maxJsonSize: 100 }).length, 0);
check("multiline over limit dropped", FileExtractor.extractCookieLines(multiline, { maxJsonSize: 100 }).length, 0);
const interruptedDetections = FileExtractor.extractCookieLines(interrupted, { maxJsonSize: 100 });
check("interrupted over-limit JSON not emitted", interruptedDetections.some((d) => d.format === CookieFormat.JSON), false);
check("interrupted: following cookie still detected", interruptedDetections.some((d) => d.format === CookieFormat.SET_COOKIE), true);

// Under-limit JSON unaffected.
check("under-limit single-line kept", FileExtractor.extractCookieLines('{"name":"a","value":"v","domain":"example.com"}', { maxJsonSize: 100 }).length, 1);

// Parser-level: limit configurable and the drop is visible in errors.
const viaParser = CookieParser.parse(multiline, { maxJsonSize: 100 } as never);
check("parser: over-limit multiline yields no cookies", viaParser.cookies.length, 0);
check("parser: over-limit drop is visible", viaParser.errors.length >= 1, true);

const viaParserOk = CookieParser.parse('{"name":"a","value":"v","domain":"example.com"}', { maxJsonSize: 100 } as never);
check("parser: under-limit still works", viaParserOk.cookies.length, 1);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: maxJsonSize is consistent and visible");
