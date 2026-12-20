// prove: programmatic construction must not emit CRLF header injection verbatim.
// Run from repo root: bun .issues/0025_constructor-skips-validation/prove.probe.ts
import { Cookie } from "../../src/index.ts";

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

let threw = false;
try {
	new Cookie("n", "v\r\nSet-Cookie: evil=1").toSetCookie();
} catch {
	threw = true;
}
check("CRLF value rejected (construct or serialize)", threw, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
