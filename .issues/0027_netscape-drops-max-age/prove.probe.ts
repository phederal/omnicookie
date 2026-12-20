// prove: toNetscape must not turn a maxAge cookie into a session cookie (expires field 0).
// Run from repo root: bun .issues/0027_netscape-drops-max-age/prove.probe.ts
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

const before = Math.floor(Date.now() / 1000);
const field = new Cookie("n", "v", { domain: "example.com", maxAge: 3600 }).toNetscape().split("\t")[4];
const after = Math.floor(Date.now() / 1000);
const ts = Number(field);
check("maxAge serialized as absolute expiry ~= now+3600", ts >= before + 3600 && ts <= after + 3600, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: bug not reproduced");
