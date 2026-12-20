// fixed: JSON `expires` works as number (unchanged) and as date string (converted, never silently dropped).
// Compare Cookie class: it accepts string expires everywhere (isExpired/toSetCookie/toJSON convert it).
// Run from repo root: bun .issues/0013_json-string-expires-dropped/fixed.probe.ts
import { CookieParser } from "../../src/index.ts";
import { JsonParser } from "../../src/parsers/json-parser.ts";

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

const iso = "2026-01-01T00:00:00Z";
const expectedUnix = Math.floor(Date.parse(iso) / 1000);

check("JsonParser string expires", JsonParser.parse(`{"name":"a","value":"v","domain":"example.com","expires":"${iso}"}`)?.[0]?.expires, expectedUnix);
check("JsonParser numeric expires (regression)", JsonParser.parse(`{"name":"a","value":"v","domain":"example.com","expires":1767225600}`)?.[0]?.expires, 1767225600);
check("CookieParser string expires kept", CookieParser.parse(`{"name":"a","value":"v","domain":"example.com","expires":"${iso}"}`).cookies[0]?.expires, expectedUnix);

// An unparseable string must not become a bogus timestamp (ignored, like other unparseable fields).
check("JsonParser invalid string expires ignored", JsonParser.parse(`{"name":"a","value":"v","domain":"example.com","expires":"not-a-date"}`)?.[0]?.expires, undefined);

if (failures > 0) {
	console.log(`BUG REPRODUCED (${failures} failing check(s))`);
	process.exit(1);
}
console.log("OK: JSON string expires handled");
