// fixed: Partitioned survives SetCookieParser, CookieParser and a Cookie round-trip.
// Run from repo root: bun .issues/0004_partitioned-attribute-dropped/fixed.probe.ts
import { Cookie, CookieFormat, CookieFormatDetector, CookieParser } from "../../src/index.ts";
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

const direct = SetCookieParser.parse("a=1; Domain=example.com; Secure; Partitioned") as { partitioned?: boolean } | null;
check("SetCookieParser partitioned", direct?.partitioned, true);

const full = CookieParser.parse("a=1; Domain=example.com; Secure; Partitioned");
check("CookieParser partitioned", full.cookies[0]?.partitioned, true);

// Round-trip: serializer emits Partitioned, parser must read it back.
const built = new Cookie("a", "1", { domain: "example.com", secure: true, partitioned: true });
check("serializer emits Partitioned (cookie built with it)", built.toSetCookie().includes("Partitioned"), true);
check("round-trip via serializer string", Cookie.parse(built.toSetCookie()).partitioned, true);

check("detector Partitioned flag", CookieFormatDetector.detect('a=1; Partitioned')?.format, CookieFormat.SET_COOKIE);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: Partitioned attribute round-trips");
