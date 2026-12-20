// prove: Cookie.parse must accept the library's own domain-less serialization.
// Run from repo root: bun .issues/0016_domainless-cookie-rejected/prove.probe.ts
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

const own = new Cookie("n", "v");
let parsed: unknown;
try {
	parsed = Cookie.parse(own.toSetCookie()).name;
} catch (e) {
	parsed = `threw: ${e instanceof Error ? e.message : String(e)}`;
}
check("Cookie.parse(own toSetCookie())", parsed, "n");

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
