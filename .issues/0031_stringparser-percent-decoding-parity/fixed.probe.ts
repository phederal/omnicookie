// fixed: pipeline values are verbatim in every format; direct StringParser.parse keeps its decoded view.
// Run from repo root: bun .issues/0031_stringparser-percent-decoding-parity/fixed.probe.ts
import { CookieParser } from "../../src/index.ts";
import { StringParser } from "../../src/parsers/string-parser.ts";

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

const r = CookieParser.parse("x=hello%20world; b=2");
check("pipeline names", r.cookies.map((c) => c.name), ["x", "b"]);
check("pipeline value verbatim", r.cookies.find((c) => c.name === "x")?.value, "hello%20world");
check("parseToRawArray verbatim", StringParser.parseToRawArray("x=hello%20world")[0]?.value, "hello%20world");
check("no encoding layer destroyed", CookieParser.parse("a=%2520; b=2").cookies.find((c) => c.name === "a")?.value, "%2520");

// Regression guard: the direct StringParser.parse API keeps its pinned decoding behavior.
check("direct StringParser.parse still decodes (pinned)", StringParser.parse("x=hello%20world").x, "hello world");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: percent-encoding parity restored");
