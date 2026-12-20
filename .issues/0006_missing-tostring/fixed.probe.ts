// fixed: String(cookie)/cookie.toString() return the Set-Cookie serialization (per JSDoc examples).
// Run from repo root: bun .issues/0006_missing-tostring/fixed.probe.ts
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

const built = new Cookie("name", "value");
const parsed = new Cookie("session=abc; Domain=example.com; Path=/; Secure; HttpOnly");
const fromObject = new Cookie({ name: "n", value: "v", domain: "example.com", path: "/", secure: true, httpOnly: true });

check("built String()", String(built), built.toSetCookie());
check("built toString()", built.toString(), built.toSetCookie());
check("built template literal", `${built}`, built.toSetCookie());
check("parsed String()", String(parsed), parsed.toSetCookie());
check("fromObject String()", String(fromObject), fromObject.toSetCookie());
// And it must not be the inherited Object.prototype.toString() result.
check("built is not [object Object]", String(built) === "[object Object]", false);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: toString() returns the cookie serialization");
