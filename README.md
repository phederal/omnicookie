# cookie.ts

🍪 Универсальный парсер cookies для всех форматов: JSON, Netscape, Set-Cookie, String.

## Установка

```bash
npm install cookie.ts
# или
bun add cookie.ts
# или
yarn add cookie.ts
```

## Использование

### Базовый пример

```typescript
import { CookieParser } from 'cookie.ts';

const parser = new CookieParser();
const result = await parser.parse(`
name=value; Domain=example.com; Path=/
{"name": "token", "value": "abc123"}
example.com	TRUE	/	TRUE	2524608000	sessionid	abcd1234
`);

console.log(result.cookies); // Массив распарсенных cookies
console.log(result.stats);   // Статистика парсинга
```

### Импорт всех экспортов

```typescript
import { 
  CookieParser, 
  CookieFormat, 
  CookieValidator,
  CookieJar,
  FileExtractor 
} from 'cookie.ts';

// Типы также доступны
import type { CookieInit, CookieRaw, ParseResult } from 'cookie.ts';
```

### Использование CookieJar

```typescript
import { CookieJar } from 'cookie.ts';

const jar = new CookieJar();
await jar.set('session', 'abc123', { domain: 'example.com' });

const cookies = jar.get('example.com');
```

### Валидация

```typescript
import { CookieValidator } from 'cookie.ts';

const validator = new CookieValidator();
const isValid = validator.validate({ name: 'session', value: 'abc123' });
```

## API

### CookieParser

Основной класс для парсинга cookies.

```typescript
const parser = new CookieParser(config?: ParserConfig);
const result = await parser.parse(input: string);
```

### CookieFormat

Перечисление форматов cookies:

- `CookieFormat.JSON` - JSON формат
- `CookieFormat.NETSCAPE` - Netscape format
- `CookieFormat.SET_COOKIE` - Set-Cookie header format

### CookieJar

Хранилище cookies с возможностью поиска по домену.

### CookieValidator

Валидатор cookie объектов.

## Форматы

### JSON

```json
{"name": "session", "value": "abc123", "domain": "example.com"}
```

### Netscape

```
example.com	TRUE	/	TRUE	2524608000	sessionid	abcd1234
```

### Set-Cookie

```
Set-Cookie: session=abc123; Domain=example.com; Path=/; Secure; HttpOnly
```

## Лицензия

MIT
