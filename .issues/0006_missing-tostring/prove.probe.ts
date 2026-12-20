// prove: JSDoc examples on class Cookie call cookie.toString() expecting a cookie string.
// Run from repo root: bun .issues/0006_missing-tostring/prove.probe.ts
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

const cookie = new Cookie("name", "value");
check("String(cookie) === cookie.toSetCookie()", String(cookie), cookie.toSetCookie());
check("cookie.toString() === cookie.toSetCookie()", cookie.toString(), cookie.toSetCookie());

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
