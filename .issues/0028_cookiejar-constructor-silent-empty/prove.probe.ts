// prove: mixed constructor input must not silently yield an empty jar.
// Run from repo root: bun .issues/0028_cookiejar-constructor-silent-empty/prove.probe.ts
import { Cookie, CookieJar } from "../../src/index.ts";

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

const mixed = new CookieJar([new Cookie("a", "1"), new CookieJar(new Cookie("b", "2"))]);
check("mixed Cookie+Jar array length", mixed.cookies.length, 2);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
