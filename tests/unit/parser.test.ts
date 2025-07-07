import { describe, test, expect } from 'bun:test';
import { CookieParser } from '../../src/parser';
import { CookieFormat } from '../../src/types';
import { FileExtractor } from '../../src';

describe('Parser', () => {
	test('should parse mixed format content', () => {
		const content = `
				sessionid=abc123; Domain=example.com; Path=/; Secure
				login.steampowered.com	TRUE	/	FALSE	1782911632	steamRefresh	token123
				[{"domain":"test.com","name":"uid","value":"456","secure":true}]
			`;

		const result = CookieParser.parse(content);

		expect(result.cookies).toHaveLength(3);
		expect(result.stats.total).toBe(3);
		expect(result.stats.valid).toBe(3);
		expect(result.errors).toHaveLength(0);
	});

	test('should handle empty content', () => {
		const result = CookieParser.parse('');

		expect(result.cookies).toHaveLength(0);
		expect(result.stats.total).toBe(0);
		expect(result.stats.valid).toBe(0);
		expect(result.errors).toHaveLength(0);
	});

	test('should handle comments and empty lines', () => {
		const content = `
				# This is a comment

				sessionid=abc123; Domain=example.com; Path=/
				// Another comment
				/* Block comment */

				test.com	TRUE	/	FALSE	0	name	value
			`;

		const result = CookieParser.parse(content);

		expect(result.cookies).toHaveLength(2);
		expect(result.errors).toHaveLength(0);
	});

	test('should track format statistics', () => {
		const content = `
				sessionid=abc123; Domain=example.com; Path=/
				login=token; Domain=test.com; Secure
				test.com	TRUE	/	FALSE	0	name1	value1
				example.com	FALSE	/path	TRUE	1234567	name2	value2
				[{"domain":"json.com","name":"jsonCookie","value":"jsonValue"}]
			`;

		const result = CookieParser.parse(content);

		expect(result.stats.formats[CookieFormat.SET_COOKIE]).toBe(2);
		expect(result.stats.formats[CookieFormat.NETSCAPE]).toBe(2);
		expect(result.stats.formats[CookieFormat.JSON]).toBe(1);
	});

	test('should collect validation errors', () => {
		const content = `
				=invalid; Domain=example.com
				validCookie=value; Domain=example.com; Path=/
				validCookie=value; Domain=example.com; Path=/ 1d1f1f21d21d21s2
				name; Domain=example.com
			`;

		const result = CookieParser.parse(content);
		expect(result.cookies).toHaveLength(1);
		expect(result.errors.length).toBeGreaterThan(0);
	});

	test('should handle JSON arrays', () => {
		const content = `[
				{"domain":"example.com","name":"cookie1","value":"value1"},
				{"domain":"test.com","name":"cookie2","value":"value2","secure":true}
			]`;

		const result = CookieParser.parse(content);

		expect(result.cookies).toHaveLength(2);
		expect(result.cookies[0]?.name).toBe('cookie1');
		expect(result.cookies[1]?.name).toBe('cookie2');
		expect(result.cookies[1]?.secure).toBe(true);
	});

	test('should handle large content with chunking', async () => {
		// Создаем большой контент
		const largeCookie = 'sessionid=abc123; Domain=example.com; Path=/; Secure\n';
		const content = largeCookie.repeat(10000);

		const result = CookieParser.parse(content, { forceChunks: true, chunk: 1000 });

		expect(result.cookies).toHaveLength(10000);
		expect(result.stats.valid).toBe(10000);
	});

	test('should parse HttpOnly Netscape format', () => {
		const content = '#HttpOnly_secure.com	TRUE	/	TRUE	0	sessionId	token123';

		const result = CookieParser.parse(content);

		expect(result.cookies).toHaveLength(1);
		expect(result.cookies[0]?.httpOnly).toBe(true);
		expect(result.cookies[0]?.secure).toBe(true);
		expect(result.cookies[0]?.name).toBe('sessionId');
	});

	test('should parse HttpOnly Netscape format completely', () => {
		const content = '#HttpOnly_secure.com\tTRUE\t/api\tTRUE\t1234567890\tsessionId\ttoken123';

		const result = CookieParser.parse(content);

		expect(result.cookies).toHaveLength(1);
		const cookie = result.cookies[0]!;

		// Проверяем ВСЕ поля
		expect(cookie.name).toBe('sessionId');
		expect(cookie.value).toBe('token123');
		expect(cookie.domain).toBe('.secure.com'); // TRUE означает включение поддоменов
		expect(cookie.path).toBe('/api');
		expect(cookie.secure).toBe(true);
		expect(cookie.httpOnly).toBe(true);
		expect(cookie.expires).toBe(1234567890);
	});

	test('should parse all fields in JSON cookies', () => {
		const content = `{
        "name": "testCookie",
        "value": "testValue",
        "domain": ".example.com",
        "path": "/api",
        "expires": 1234567890,
        "maxAge": 3600,
        "secure": true,
        "httpOnly": true,
        "sameSite": "Strict"
    }`;

		const result = CookieParser.parse(content);

		expect(result.cookies).toHaveLength(1);
		const cookie = result.cookies[0]!;

		expect(cookie.name).toBe('testCookie');
		expect(cookie.value).toBe('testValue');
		expect(cookie.domain).toBe('.example.com');
		expect(cookie.path).toBe('/api');
		expect(cookie.expires).toBe(1234567890);
		expect(cookie.maxAge).toBe(3600);
		expect(cookie.secure).toBe(true);
		expect(cookie.httpOnly).toBe(true);
		expect(cookie.sameSite).toBe('Strict');
	});

	/**
	 * Removed deduplication
	 * @since 1.0.0
	 * @deprecated
	 */
	// test('should deduplicate identical content', () => {
	// 	const content = `
	// 		sessionid=abc123; Domain=example.com; Path=/
	// 		sessionid=abc123; Domain=example.com; Path=/
	// 		sessionid=abc123; Domain=example.com; Path=/
	// 	`;
	// 	const result = CookieParser.parse(content);
	// 	expect(result.cookies).toHaveLength(1);
	// });

	test('should handle multiline JSON objects', () => {
		const content = `
				Some text before
				{
					"domain": "example.com",
					"name": "multiline",
					"value": "test",
					"secure": true
				}
				Some text after
			`;

		const result = CookieParser.parse(content);

		expect(result.cookies).toHaveLength(1);
		expect(result.cookies[0]?.name).toBe('multiline');
		expect(result.cookies[0]?.secure).toBe(true);
	});

	test('should handle invalid JSON gracefully', () => {
		const content = `
				{"invalid": json}
				sessionid=abc123; Domain=example.com; Path=/
			`;

		const result = CookieParser.parse(content);

		expect(result.cookies).toHaveLength(1);
		expect(result.cookies[0]?.name).toBe('sessionid');
	});

	test('should correctly process chunks with different chunk sizes', () => {
		const content = 'sessionid=abc123; Domain=example.com; Path=/\n'.repeat(100);

		const result1 = CookieParser.parse(content, { chunk: 50 });
		const result2 = CookieParser.parse(content, { chunk: 200 });

		expect(result1.cookies).toHaveLength(100);
		expect(result2.cookies).toHaveLength(100);
		expect(result1.stats.valid).toBe(result2.stats.valid);
	});
});
