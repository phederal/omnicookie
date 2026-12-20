// prove: the Partitioned flag in a Set-Cookie string must survive parsing (serializer emits it).
// Run from repo root: bun .issues/0004_partitioned-attribute-dropped/prove.probe.ts
import { SetCookieParser } from "../../src/parsers/setcookie-parser.ts";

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

const parsed = SetCookieParser.parse("a=1; Domain=example.com; Secure; Partitioned");
check("partitioned", (parsed as { partitioned?: boolean } | null)?.partitioned, true);
check("secure (regression)", (parsed as { secure?: boolean } | null)?.secure, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
