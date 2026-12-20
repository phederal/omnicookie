// prove: validation errors must carry the actual file line (bad cookie is on line 5).
// Run from repo root: bun .issues/0033_validation-errors-lose-line-numbers/prove.probe.ts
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

const content = "# c1\n# c2\n# c3\n\nx=1; Domain=invalid_domain.example\nok=1; Domain=example.com";
const r = CookieParser.parse(content);
check("error count", r.errors.length, 1);
check("error carries Line 5", typeof r.errors[0] === "string" && r.errors[0].startsWith("Line 5:"), true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
