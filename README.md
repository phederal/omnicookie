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

One parse, and the cookie converts back to every format:

```typescript
import { Cookie } from 'omnicookie';

const cookie = Cookie.parse('session=abc123; Domain=.example.com; Path=/; Secure; HttpOnly');

// cookie.name        // 'session'
// cookie.value       // 'abc123'
// cookie.domain      // '.example.com'
// cookie.secure      // true

cookie.toSetCookie(); // 'session=abc123; Domain=.example.com; Path=/; Secure; HttpOnly; SameSite=Lax'
cookie.toNetscape(); // '#HttpOnly_.example.com\tTRUE\t/\tTRUE\t0\tsession\tabc123'
cookie.toCookieString(); // 'session=abc123'
```

`Cookie.parse` accepts any of the four formats; the `to*` methods serialize back to any of them.

## Parse a whole file (mixed formats)

`CookieParser` auto-detects the format of every line. Comments and empty lines are skipped; bad lines land in `errors` with their line numbers.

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

// result.cookies — 7 plain objects: session, token, auth, prefs, session, user, theme
// result.stats   — { total: 7, valid: 7, formats: { 'set-cookie': 1, netscape: 2, json: 1, 'cookie-string': 3 } }
// result.errors  — [] here; entries look like 'Line 5: Invalid domain: "..."'
```

`result.cookies` are plain objects (`CookieRaw`), ready to store or convert into `Cookie` instances.

## Create a cookie programmatically

Build a cookie from parts instead of parsing a string:

```typescript
import { Cookie } from 'omnicookie';

const cookie = new Cookie('session', 'abc123', {
	domain: '.example.com',
	path: '/',
	secure: true,
	httpOnly: true,
	maxAge: 3600,
});

cookie.toSetCookie();
// 'session=abc123; Domain=.example.com; Path=/; Max-Age=3600; Secure; HttpOnly; SameSite=Lax'

cookie.toJSON();
// { name: 'session', value: 'abc123', path: '/', secure: true, httpOnly: true,
//   sameSite: 'Lax', domain: '.example.com', maxAge: 3600 }

cookie.isExpired(); // false
```

Invalid input (bad name, CRLF in a value, unparseable expiry, `SameSite=None` without `Secure`) makes the constructor throw a `TypeError` instead of producing a broken header.

## CookieJar

An in-memory store. Cookies are identified by **name + domain + path**, so the same name on different paths coexists:

```typescript
import { Cookie, CookieJar } from 'omnicookie';

const jar = new CookieJar();
jar.add('session=abc; Domain=.example.com; Path=/; Secure'); // from a Set-Cookie string
jar.add(new Cookie('auth', 'token', { domain: '.example.com', path: '/api' }));
jar.add(new Cookie('session', 'abc2', { domain: '.example.com', path: '/other' }));

jar.cookies.length; // 3 — two 'session' cookies with different paths
jar.toCookieString(); // 'session=abc; auth=token; session=abc2'
```

Export, remove and persist:

```typescript
jar.toNetscape(); // Netscape format, one cookie per line
jar.toSetCookie(); // string[] — one Set-Cookie value per cookie
jar.toJSON(); // plain objects

jar.remove('session', '.example.com', '/other'); // true — by name + domain + path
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

Construction — three equivalent forms: `new Cookie(name, value, options?)` from parts,
`new Cookie(string)` from any format, `new Cookie(object)` from a plain object.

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
	maxJsonSize?: number; // drop JSON records larger than this, with an error (default 10 MiB)
}): { cookies: CookieRaw[]; errors: string[]; stats: { total: number; valid: number; formats: Record<CookieFormat, number> } }
```

Content may also be a ready object or array — it is JSON-serialized internally.
`CookieParser` is also the default export: `import CookieParser from 'omnicookie'`.
Chunking is transparent: results are identical with or without it, at any chunk size.

### `CookieJar`

- `new CookieJar()` / `new CookieJar(cookie)` / `new CookieJar([...])` — elements may freely
  mix `Cookie` and `CookieJar` instances; unsupported input throws `TypeError`
- `.cookies` — current cookies (a copy)
- `.add(Cookie | string)` — a later cookie with the same name+domain+path replaces the earlier one
- `.remove(name, domain?, path?)` — `true` if removed; omit `path` to match by name+domain,
  omit `domain` for domain-less cookies
- `.toCookieString()` · `.toNetscape()` · `.toSetCookie()` · `.toJSON()` — export in any format
- `.stringify()` / `CookieJar.parse(json)` — JSON round-trip; `parse` also accepts a JSON
  array of cookie objects/strings or a single cookie object
- `.removeExpired()` · `.clear()`

### Advanced exports

The building blocks behind `CookieParser` are exported individually for when the whole
pipeline is more than you need — a single header, one line, or your own processing loop.
They operate below the pipeline on plain data and do **not** validate: validation lives in
`CookieParser`/`CookieValidator` (exceptions are noted where they matter).

**`SetCookieParser`** — parse one Set-Cookie value yourself. A comma-joined string yields an
array; a string whose first segment has no `=` before the first `;` yields `null`.
Flag attributes (`Secure`, `HttpOnly`, `Partitioned`) are set by name, whatever value follows:

```typescript
import { SetCookieParser } from 'omnicookie';

SetCookieParser.parse('a=1; Secure=false');
// { name: 'a', value: '1', secure: true }

SetCookieParser.splitCookiesString('a=1; Path=/, b=2');
// ['a=1; Path=/', 'b=2']
```

**`NetscapeParser`** — parse one `cookies.txt` line yourself. A leading dot in the domain
means the line's includeSubdomains flag was `TRUE`; without a dot it is host-only:

```typescript
import { NetscapeParser } from 'omnicookie';

NetscapeParser.parse('.example.com\tTRUE\t/\tFALSE\t0\tsession\tabc');
// { domain: '.example.com', path: '/', secure: false, name: 'session', value: 'abc', httpOnly: false }
```

**`JsonParser`** — parse a JSON cookie object or array yourself, with no file pipeline around it:

```typescript
import { JsonParser } from 'omnicookie';

JsonParser.parse('[{"name":"a","value":"1","domain":"EXAMPLE.COM","includeSubdomains":true}]');
// [{ name: 'a', value: '1', domain: 'example.com', includeSubdomains: true }]
```

**`StringParser`** — two flavours for `Cookie:` headers. `parse` is the direct dict API and
percent-decodes values; `parseToRawArray` is the pipeline path and keeps values verbatim:

```typescript
import { StringParser } from 'omnicookie';

StringParser.parse('a=hello%20world; b=2');
// { a: 'hello world', b: '2' } — decoded

StringParser.parseToRawArray('a=hello%20world; b=2');
// [{ name: 'a', value: 'hello%20world', domain: 'localhost', path: '/' }, { name: 'b', … }]
```

**`FileExtractor`** — split whole content into detected lines yourself, with real file line
numbers when you need them for diagnostics. Options: `includeLineNumbers`, `maxJsonSize`
(default 10 MiB), and `onJsonTooLarge(lineNumber, size)` for oversized-JSON drops:

```typescript
import { FileExtractor } from 'omnicookie';

FileExtractor.extractCookieLines('# comment\na=1; Domain=example.com\nb=2; Domain=example.com', { includeLineNumbers: true });
// [{ format: 'set-cookie', lines: ['a=1; Domain=example.com'], lineNumber: 2 },
//  { format: 'set-cookie', lines: ['b=2; Domain=example.com'], lineNumber: 3 }]
```

**`CookieFormatDetector`** — classify a single string before you decide how to parse it:

```typescript
import { CookieFormatDetector } from 'omnicookie';

CookieFormatDetector.detect('a=1; b=2');
// { format: 'cookie-string', lines: ['a=1; b=2'] }
```

**`CookieValidator`** — run the pipeline's validation rules on your own raw objects, with
your own error handling:

```typescript
import { CookieValidator } from 'omnicookie';

CookieValidator.validate({ name: 'a', value: '1', domain: 'example.com', sameSite: 'None' }, 7, 'raw-line');
// [{ line: 7, error: 'SameSite=None requires Secure', rawData: 'raw-line' }]
```

### Types

```typescript
import type {
	CookieInit, CookieRaw, CookieSameSite, ParseResult,
	ValidationError, FormatDetectionResult, ParserConfig,
} from 'omnicookie';
import { CookieFormat } from 'omnicookie'; // 'set-cookie' | 'netscape' | 'json' | 'cookie-string'

// ValidationError       { line: number; error: string; rawData: string }
// FormatDetectionResult { format: CookieFormat; lines: string[]; lineNumber?: number }
// ParserConfig          { chunk?: number; forceChunks?: boolean; maxJsonSize?: number }
```

## Good to know

- **Domain is optional.** No `Domain` attribute means a host-only cookie (RFC 6265) — that's valid input, not an error.
- **Empty values are valid:** `session=` is a real cookie (the usual way to delete one, together with a past `Expires` or `Max-Age=0`).
- **`SameSite=None` requires `Secure`** — such cookies are rejected without it, matching browsers.
- **Netscape has no `SameSite`/`Partitioned` fields** — those are lost when exporting to Netscape (nowhere to put them); everything else converts losslessly.
- **Leading dot in Netscape means `TRUE`:** a domain like `.example.com` applies to subdomains, `example.com` is host-only — and conversions preserve that encoding in both directions.
- **Errors carry line numbers:** `result.errors` entries look like `Line 5: Invalid domain: "…"`, and dropped cookies are always accounted for — nothing disappears silently.

## License

MIT
