# cookiestack

Fast cookie parser and serializer supporting Set-Cookie, Netscape, JSON, and Cookie String formats.

## Installation

```bash
bun install cookiestack
# or
npm install cookiestack
```

## Quick Start

```typescript
import { Cookie } from 'cookiestack';

// Parse a Set-Cookie string
const cookie = new Cookie('session=abc; Domain=.example.com');
// or (equivalent)
const cookie = Cookie.parse('session=abc; Domain=.example.com');

// Access properties
console.log(cookie.name, cookie.value); // session abc

// Convert to different formats
cookie.toSetCookie(); // Set-Cookie format
cookie.toNetscape(); // Netscape format
cookie.toCookieString(); // Cookie: header
```

## Contents

- [Parse Single Cookie](#parse-single-cookie)
- [Parse Cookie File](#parse-cookie-file)
- [Create Cookie Programmatically](#create-cookie-programmatically)
- [Build Cookie String](#build-cookie-string)
- [CookieJar - Cookie Storage](#cookiejar---cookie-storage)
- [Class Cookie API](#class-cookie-api)
- [Supported Formats](#supported-formats)
- [Performance](#performance)

## Parse Single Cookie

```typescript
import { Cookie } from 'cookiestack';

// From Set-Cookie header (two equivalent ways)
const cookie = Cookie.parse('session=abc123; Domain=.example.com; Path=/; Secure; HttpOnly');
// or
const cookie = new Cookie('session=abc123; Domain=.example.com; Path=/; Secure; HttpOnly');

// Access all properties
cookie.name; // "session"
cookie.value; // "abc123"
cookie.domain; // ".example.com"
cookie.path; // "/"
cookie.secure; // true
cookie.httpOnly; // true

// Serialize to different formats
const forBrowser = cookie.toSetCookie();
// session=abc123; Domain=.example.com; Path=/; Secure; HttpOnly

const forCurl = cookie.toNetscape();
// #HttpOnly_.example.com	TRUE	/	TRUE	0	session	abc123

const forRequest = cookie.toCookieString();
// session=abc123

const forApi = cookie.toJSON();
// { name: "session", value: "abc123", domain: ".example.com", ... }
```

## Parse Cookie File

Parse files with mixed formats (Netscape, Set-Cookie, JSON, CookieString):

```typescript
import { CookieParser } from 'cookiestack';

const file = `
# Netscape cookies
.example.com\tTRUE\t/\tTRUE\t0\tsession\tabc123
#HttpOnly_secure.example.com\tTRUE\t/\tTRUE\t0\ttoken\txyz789

# Set-Cookie
auth=Bearer%20token123; Domain=.example.com; Path=/api; Secure; HttpOnly

# JSON
{"name":"prefs","value":"{\"theme\":\"dark\"}","domain":"app.example.com"}

# Cookie String (from Cookie: header)
session=abc; user=john; theme=dark
`;

const result = CookieParser.parse(file);

result.cookies; // Array of CookieRaw objects
result.errors; // Parse errors (if any)
result.stats; // { netscape: 2, "set-cookie": 1, json: 1, "cookie-string": 1 }

// Work with parsed cookies
for (const cookie of result.cookies) {
  console.log(`${cookie.name}=${cookie.value} (${cookie.domain})`);
}
```

## Create Cookie Programmatically

```typescript
import { Cookie } from 'cookiestack';

// Create with options
const cookie = new Cookie('session_id', 'xyz789', {
  domain: '.myapp.com',
  path: '/',
  secure: true,
  httpOnly: true,
  sameSite: 'Strict',
  maxAge: 3600,
});

// Use in different contexts
cookie.toSetCookie(); // For HTTP response header
cookie.toNetscape(); // For curl/wget cookie file
cookie.toCookieString(); // For HTTP request header
cookie.toJSON(); // For API/database
cookie.stringify(); // JSON string
```

## Build Cookie String

Combine multiple cookies for HTTP request:

```typescript
import { Cookie } from 'cookiestack';

const cookies = [
  new Cookie('session', 'abc', { domain: '.example.com' }),
  new Cookie('user', 'john', { domain: '.example.com' }),
  new Cookie('prefs', 'dark', { domain: '.example.com' }),
];

const headerValue = cookies.map((c) => c.toCookieString()).join('; ');
// session=abc; user=john; prefs=dark
```

## CookieJar - Cookie Storage

Store and manage cookies. Cookies are identified by name+domain+path (RFC 6265), so cookies with the same name and domain but different paths coexist; `remove(name, domain, path?)` removes by that triple when `path` is given.

```typescript
import { CookieJar, Cookie } from 'cookiestack';

const jar = new CookieJar();

// Add cookies from Set-Cookie header
jar.add('session=abc; Domain=.example.com; Path=/; Secure');
jar.add(new Cookie('auth', 'token', { domain: '.example.com', path: '/api' }));

// Get all cookies as array
const cookies = jar.cookies;

// Export to different formats
jar.toCookieString();  // "session=abc; auth=token"
jar.toNetscape();      // Netscape format (for curl/wget)
jar.toSetCookie();     // ['session=abc;...', 'auth=token;...']
jar.toJSON();          // [{name: "session", ...}, {name: "auth", ...}]

// Remove expired cookies
jar.removeExpired();

// Remove specific cookie
jar.remove('session', '.example.com');

// Clear all
jar.clear();

// Serialize to JSON
const json = jar.stringify();

// Parse from JSON
const restoredJar = CookieJar.parse(json);
```

## Class Cookie API

### Constructor

```typescript
new Cookie(name, value, options?)     // Create from parts
new Cookie(cookieString)               // Parse from string
new Cookie(cookieObject)               // Create from object
```

### Instance Methods

- `toSetCookie()` - Serialize to Set-Cookie header format
- `toNetscape()` - Serialize to Netscape format (tab-separated)
- `toCookieString()` - Serialize to Cookie header format (name=value)
- `toCookieHeader()` - Alias for toCookieString()
- `toJSON()` - Convert to plain object
- `stringify()` - Convert to JSON string
- `isExpired()` - Check if cookie has expired
- `serialize()` - Alias for toSetCookie()

### Static Methods

- `Cookie.parse(string)` - Parse cookie from any format string
- `Cookie.from(name, value, options?)` - Create new cookie

## Supported Formats

### Set-Cookie

```
session=abc123; Domain=.example.com; Path=/; Secure; HttpOnly; SameSite=Strict
```

### Netscape

```
domain\tincludeSubdomains\tpath\tsecure\texpires\tname\tvalue
.example.com\tTRUE\t/\tTRUE\t0\tsession\tabc123
#HttpOnly_.example.com\tTRUE\t/\tTRUE\t0\tsession\tabc123
```

### JSON

```json
{ "name": "session", "value": "abc123", "domain": ".example.com", "path": "/" }
```

### Cookie String

```
session=abc123; user=john; prefs=dark
```

## Performance

- ~250K cookies/second for large files
- ~10M+ operations/second for single cookie parsing
- Pure TypeScript (no WASM overhead)
- Automatic chunking for files >250KB

## Types

```typescript
import type {
  CookieInit, // Cookie creation options
  CookieRaw, // Parsed cookie object
  ParseResult, // Parser result type
  CookieSameSite, // 'Strict' | 'Lax' | 'None'
} from 'cookiestack';
```

## License

MIT
