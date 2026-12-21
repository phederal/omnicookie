# omnicookie

Parse cookies in every popular format — and convert between them in one call.

**Set-Cookie · Netscape (`cookies.txt`) · JSON · Cookie header** — zero dependencies, full TypeScript types.

## Install

```bash
npm install omnicookie
# or
bun add omnicookie
```

## Quick start

```typescript
import { Cookie } from 'omnicookie';

const cookie = Cookie.parse('session=abc123; Domain=.example.com; Path=/; Secure; HttpOnly');

console.log(cookie.name, cookie.value); // session abc123
console.log(cookie.domain, cookie.secure); // .example.com true

cookie.toSetCookie(); // 'session=abc123; Domain=.example.com; Path=/; Secure; HttpOnly; SameSite=Lax'
cookie.toNetscape(); // '#HttpOnly_.example.com\tTRUE\t/\tTRUE\t0\tsession\tabc123'
cookie.toCookieString(); // 'session=abc123'
```

That's it — one class parses any format and serializes back to any format.

## Parse a whole file (mixed formats)

`CookieParser` auto-detects the format of every line. Comments and empty lines are skipped;
bad lines land in `errors` with their line numbers.

```typescript
import { CookieParser } from 'omnicookie';

const file = [
	'.example.com\tTRUE\t/\tTRUE\t0\tsession\tabc123', // Netscape
	'#HttpOnly_secure.example.com\tTRUE\t/\tTRUE\t0\ttoken\txyz789', // Netscape + HttpOnly
	'auth=token123; Domain=.example.com; Path=/api; Secure; HttpOnly', // Set-Cookie
	'{"name":"prefs","value":"dark","domain":"app.example.com"}', // JSON
	'session=abc; user=john; theme=dark', // Cookie header
].join('\n');

const result = CookieParser.parse(file);

for (const cookie of result.cookies) {
	console.log(`${cookie.name}=${cookie.value} (${cookie.domain})`);
}
// session=abc123 (.example.com) | token=xyz789 (.secure.example.com) | auth=token123 (.example.com)
// prefs=dark (app.example.com) | session=abc (localhost) | user=john (localhost) | theme=dark (localhost)

console.log(result.stats);
// { total: 7, valid: 7, formats: { 'set-cookie': 1, netscape: 2, json: 1, 'cookie-string': 3 } }

console.log(result.errors); // [] — entries look like 'Line 5: Invalid domain: "..."'
```

`result.cookies` are plain objects (`CookieRaw`), ready to store or convert further.

## Create a cookie programmatically

```typescript
import { Cookie } from 'omnicookie';

const cookie = new Cookie('session', 'abc123', {
	domain: '.example.com',
	path: '/',
	secure: true,
	httpOnly: true,
	maxAge: 3600,
});

cookie.toSetCookie(); // 'session=abc123; Domain=.example.com; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=Lax'
cookie.toJSON(); // { name: 'session', value: 'abc123', path: '/', secure: true, httpOnly: true, sameSite: 'Lax', domain: '.example.com', maxAge: 3600 }
cookie.isExpired(); // false
```

Invalid input (bad name, CRLF in a value, unparseable expiry, `SameSite=None` without `Secure`)
makes the constructor throw a `TypeError` instead of producing a broken header.

## CookieJar

An in-memory store. Cookies are identified by **name + domain + path**, so the same name on
different paths coexists.

```typescript
import { Cookie, CookieJar } from 'omnicookie';

const jar = new CookieJar();
jar.add('session=abc; Domain=.example.com; Path=/; Secure'); // from a Set-Cookie string
jar.add(new Cookie('auth', 'token', { domain: '.example.com', path: '/api' }));
jar.add(new Cookie('session', 'abc2', { domain: '.example.com', path: '/other' }));

jar.cookies.length; // 3 — two 'session' cookies with different paths
jar.toCookieString(); // 'session=abc; auth=token; session=abc2'
jar.toNetscape(); // Netscape format, one cookie per line
jar.toSetCookie(); // string[] — one Set-Cookie value per cookie
jar.toJSON(); // plain objects

jar.remove('session', '.example.com', '/other'); // true — remove by name + domain + path
jar.removeExpired(); // drop expired cookies
jar.clear(); // drop everything

const restored = CookieJar.parse(jar.stringify()); // JSON round-trip
```

## Formats

| Format | Looks like | Parse | Serialize a `Cookie` with |
|---|---|---|---|
| Set-Cookie | `name=value; Domain=…; Path=/; Secure` | auto-detected | `toSetCookie()` |
| Netscape | `domain<TAB>TRUE<TAB>/<TAB>TRUE<TAB>0<TAB>name<TAB>value` | auto-detected | `toNetscape()` |
| JSON | `{"name":"…","value":"…","domain":"…"}` | auto-detected | `toJSON()` / `stringify()` |
| Cookie header | `name=value; name2=value2` | auto-detected | `toCookieString()` |

## API

### `Cookie`

Construction — three equivalent forms:

```typescript
new Cookie('session', 'abc123', { domain: '.example.com' }); // from parts
new Cookie('session=abc123; Domain=.example.com'); // from any format string
new Cookie({ name: 'session', value: 'abc123', domain: '.example.com' }); // from object
```

Properties: `name`, `value`, `domain?`, `path` (default `'/'`), `expires?`, `maxAge?`,
`secure`, `httpOnly`, `sameSite` (default `'Lax'`), `partitioned`, `creationTime`
(unix seconds, set when the cookie is created or parsed — drives `Max-Age` expiry).

Methods:

- `toSetCookie()` / `serialize()` — Set-Cookie header value
- `toString()` — same as `toSetCookie()`
- `toNetscape()` — one `cookies.txt` line
- `toCookieString()` / `toCookieHeader()` — `Cookie:` header (`name=value`)
- `toJSON()` — plain object; `stringify()` — its JSON string
- `isExpired()` — respects `Expires` and `Max-Age`

Static:

- `Cookie.parse(str)` — parse **exactly one** cookie from any format; throws if the input
  contains zero or multiple cookies (use `CookieParser` for files)
- `Cookie.from(name, value, options?)` — same as `new Cookie(name, value, options)`

### `CookieParser`

```typescript
CookieParser.parse(content: string | object, config?: {
	chunk?: number; // chunk size for large inputs (default 50000)
	forceChunks?: boolean; // force chunked parsing
	maxJsonSize?: number; // drop JSON records larger than this (with an error)
}): { cookies: CookieRaw[]; errors: string[]; stats: { total: number; valid: number; formats: Record<CookieFormat, number> } }
```

Chunking is transparent: results are identical with or without it, at any chunk size.

### `CookieJar`

- `new CookieJar()` / `new CookieJar(cookie)` / `new CookieJar([...])` — elements may freely
  mix `Cookie` and `CookieJar` instances; unsupported input throws `TypeError`
- `.cookies` — current cookies (a copy)
- `.add(Cookie | string)` — later cookie with the same name+domain+path replaces the earlier one
- `.remove(name, domain?, path?)` — `true` if removed; omit `path` to match by name+domain,
  omit `domain` for domain-less cookies
- `.toCookieString()` · `.toNetscape()` · `.toSetCookie()` · `.toJSON()` — export in any format
- `.stringify()` / `CookieJar.parse(json)` — JSON round-trip
- `.removeExpired()` · `.clear()`

### Advanced exports

Individual building blocks are exported too: `SetCookieParser`, `NetscapeParser`,
`JsonParser`, `StringParser`, `FileExtractor`, `CookieFormatDetector`, `CookieValidator`.

### Types

```typescript
import type { CookieInit, CookieRaw, CookieSameSite, ParseResult } from 'omnicookie';
import { CookieFormat } from 'omnicookie'; // 'set-cookie' | 'netscape' | 'json' | 'cookie-string'
```

## Good to know

- **Domain is optional.** No `Domain` attribute means a host-only cookie (RFC 6265) — that's valid input, not an error.
- **Empty values are valid:** `session=` is a real cookie (the usual way to delete one, together with a past `Expires` or `Max-Age=0`).
- **`SameSite=None` requires `Secure`** — such cookies are rejected without it, matching browsers.
- **Netscape has no `SameSite`/`Partitioned` fields** — those are lost when exporting to Netscape (nowhere to put them); everything else converts losslessly.
- **Errors carry line numbers:** `result.errors` entries look like `Line 5: Invalid domain: "…"`, and dropped cookies are always accounted for — nothing disappears silently.

## License

MIT
