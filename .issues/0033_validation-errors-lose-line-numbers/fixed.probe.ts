// fixed: every reported error names its actual file line, chunked or not.
// Run from repo root: bun .issues/0033_validation-errors-lose-line-numbers/fixed.probe.ts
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

const content = "# c1\n# c2\n# c3\n\nx=1; Domain=invalid_domain.example\nok=1; Domain=example.com\ny=2; Domain=bad_domain.example";
const r = CookieParser.parse(content);
check("two errors", r.errors.length, 2);
check("first error is Line 5", r.errors[0]?.startsWith("Line 5:"), true);
check("second error is Line 7", r.errors[1]?.startsWith("Line 7:"), true);
check("good cookie kept", r.cookies.map((c) => c.name), ["ok"]);

const chunked = CookieParser.parse(content, { forceChunks: true, chunk: 50 });
check("chunked first error is Line 5", chunked.errors[0]?.startsWith("Line 5:"), true);
check("chunked second error is Line 7", chunked.errors[1]?.startsWith("Line 7:"), true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: errors carry file line numbers");
