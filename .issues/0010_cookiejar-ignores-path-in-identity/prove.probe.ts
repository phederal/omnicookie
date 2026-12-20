// prove: two cookies with same name+domain but different paths are distinct cookies (RFC 6265 identity).
// Run from repo root: bun .issues/0010_cookiejar-ignores-path-in-identity/prove.probe.ts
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

const jar = new CookieJar();
jar.add(new Cookie("a", "1", { domain: "example.com", path: "/api" }));
jar.add(new Cookie("a", "2", { domain: "example.com", path: "/other" }));
check("jar size with different paths", jar.cookies.length, 2);
check("jar paths kept", jar.cookies.map((c) => c.path).sort(), ["/api", "/other"]);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
