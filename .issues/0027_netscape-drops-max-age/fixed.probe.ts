// fixed: Netscape expires field reflects maxAge as an absolute timestamp; explicit expires wins.
// Run from repo root: bun .issues/0027_netscape-drops-max-age/fixed.probe.ts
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
check("maxAge -> now+maxAge", ts >= before + 3600 && ts <= after + 3600, true);

check("explicit expires wins over maxAge", new Cookie("n", "v", { domain: "example.com", expires: 1234567890, maxAge: 3600 }).toNetscape().split("\t")[4], "1234567890");
check("session cookie stays 0 (regression)", new Cookie("n", "v", { domain: "example.com" }).toNetscape().split("\t")[4], "0");

const before2 = Math.floor(Date.now() / 1000);
const reparsed = Cookie.parse(new Cookie("n", "v", { domain: "example.com", maxAge: 3600 }).toNetscape());
const after2 = Math.floor(Date.now() / 1000);
check("round-trip: reparsed cookie has finite future expiry", typeof reparsed.expires === "number" && reparsed.expires >= before2 + 3600 && reparsed.expires <= after2 + 3600, true);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: Netscape serialization preserves lifetime");
