import { describe, test, expect } from 'bun:test';
import { CookieFormatDetector } from '../../src/format-detector';
import { CookieFormat, type CookieRaw } from '../../src/types';
import { SetCookieParser } from '../../src';

describe('Format Detector', () => {
	describe('JSON', () => {
		test('should detect simple JSON object', () => {
			const result = CookieFormatDetector.detect('{"name":"test","value":"123","domain":"example.com"}');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect JSON array', () => {
			const result = CookieFormatDetector.detect('[{"name":"test","value":"123","domain":"example.com"}]');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect any valid JSON object', () => {
			const result = CookieFormatDetector.detect('{"random":"data","without":"cookie fields"}');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect JSON object without some cookie fields', () => {
			const result1 = CookieFormatDetector.detect('{"value":"123","domain":"example.com"}');
			expect(result1).not.toBeNull();
			expect(result1?.format).toBe(CookieFormat.JSON);

			const result2 = CookieFormatDetector.detect('{"name":"test","domain":"example.com"}');
			expect(result2).not.toBeNull();
			expect(result2?.format).toBe(CookieFormat.JSON);
		});

		test('should accept JSON with null value', () => {
			const result = CookieFormatDetector.detect('{"name":"test","value":null,"domain":"example.com"}');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect string starting with { even if JSON is invalid', () => {
			const result = CookieFormatDetector.detect('{"name":"test"value":"123"}');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect empty JSON object as JSON format', () => {
			const result = CookieFormatDetector.detect('{}');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect empty JSON array as JSON format', () => {
			const result = CookieFormatDetector.detect('[]');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect nested empty JSON structures', () => {
			const cases = ['{"cookies":[]}', '[{}]', '{"data":{"cookies":[]}}'];

			for (const testCase of cases) {
				const result = CookieFormatDetector.detect(testCase);
				expect(result).not.toBeNull();
				expect(result?.format).toBe(CookieFormat.JSON);
			}
		});

		test('should detect string starting with [ even if content is not valid JSON', () => {
			const result = CookieFormatDetector.detect('[not, valid, json]');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect line with multiple cookies as CookieString format', () => {
			const result = CookieFormatDetector.detect('cookie1=value1; cookie2=value2');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.COOKIE_STRING);
		});
	});

	describe('Netscape', () => {
		test('should detect standard Netscape format', () => {
			const result = CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t1234567890\tsessionid\tabc123');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should detect Netscape with spaces instead of tabs', () => {
			const result = CookieFormatDetector.detect('example.com TRUE / FALSE 1234567890 sessionid abc123');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should detect Netscape with mixed separators', () => {
			const result = CookieFormatDetector.detect('example.com\t  TRUE  \t/\t FALSE\t1234567890\tsessionid\tabc123');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should detect #HttpOnly_ prefix', () => {
			const result = CookieFormatDetector.detect('#HttpOnly_.secure.com\tTRUE\t/\tTRUE\t0\tsession\ttoken123');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should reject Netscape with less than 7 fields', () => {
			const result = CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t1234567890\tsessionid');
			expect(result).toBeNull();
		});

		test('should reject Netscape with more than 7 fields', () => {
			const result = CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t1234567890\tsessionid\tabc123\textra');
			expect(result).toBeNull();
		});

		test('should detect Netscape even with invalid boolean values', () => {
			const result = CookieFormatDetector.detect('example.com\tINVALID\t/\tFALSE\t1234567890\tsessionid\tabc123');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should accept session cookies with 0 expires', () => {
			const result = CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t0\tsessionid\tabc123');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should reject Netscape with invalid domain', () => {
			const result = CookieFormatDetector.detect('invalid domain!\tTRUE\t/\tFALSE\t0\tname\tvalue');
			expect(result).toBeNull();
		});

		test('should accept localhost domain', () => {
			const result = CookieFormatDetector.detect('localhost\tTRUE\t/\tFALSE\t0\tname\tvalue');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should accept IP address domain', () => {
			const result = CookieFormatDetector.detect('192.168.1.1\tTRUE\t/\tFALSE\t0\tname\tvalue');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should detect Netscape with large timestamp', () => {
			const result = CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t9999999999999\tname\tvalue');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should handle Netscape with dot-prefixed domain', () => {
			const result = CookieFormatDetector.detect('.example.com\tTRUE\t/\tFALSE\t0\tname\tvalue');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});
	});

	describe('SetCookie', () => {
		test('should detect simple SetCookie', () => {
			const result = CookieFormatDetector.detect('sessionid=abc123');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should detect SetCookie with attributes', () => {
			const result = CookieFormatDetector.detect('sessionid=abc123; Domain=example.com; Path=/; Secure; HttpOnly');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should detect SetCookie with empty value', () => {
			const result = CookieFormatDetector.detect('sessionid=');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should detect SetCookie with all attributes', () => {
			const result = CookieFormatDetector.detect(
				'name=value; Domain=.example.com; Path=/; Expires=Wed, 01 Jan 2025 00:00:00 GMT; Max-Age=3600; Secure; HttpOnly; SameSite=Strict',
			);
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should reject SetCookie without equals sign', () => {
			const result = CookieFormatDetector.detect('sessionid');
			expect(result).toBeNull();
		});

		test('should detect SetCookie even starting with attribute name', () => {
			const result = CookieFormatDetector.detect('Domain=example.com; Path=/');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should detect SetCookie with JSON-like value', () => {
			const result = CookieFormatDetector.detect('data={"user":"john"}; Domain=example.com');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should detect multiple cookies in one line as CookieString', () => {
			const result = CookieFormatDetector.detect('cookie1=value1; cookie2=value2');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.COOKIE_STRING);
		});

		test('should accept cookies with special characters in value', () => {
			const result = CookieFormatDetector.detect('data=user%3Djohn%26role%3Dadmin; Domain=example.com');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should detect SetCookie even with invalid name', () => {
			const result = CookieFormatDetector.detect('invalid name!=value');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});
	});

	describe('Comments & Invalids', () => {
		test('should reject # comments', () => {
			const result = CookieFormatDetector.detect('# This is a comment');
			expect(result).toBeNull();
		});

		test('should reject // comments', () => {
			const result = CookieFormatDetector.detect('// JavaScript comment');
			expect(result).toBeNull();
		});

		test('should reject /* comments', () => {
			const result = CookieFormatDetector.detect('/* CSS comment */');
			expect(result).toBeNull();
		});

		test('should reject HTML comments', () => {
			const result = CookieFormatDetector.detect('<!-- HTML comment -->');
			expect(result).toBeNull();
		});

		test('should reject empty string', () => {
			const result = CookieFormatDetector.detect('');
			expect(result).toBeNull();
		});

		test('should reject whitespace only', () => {
			const result = CookieFormatDetector.detect('   \t\n   ');
			expect(result).toBeNull();
		});
	});

	describe('Edge cases', () => {
		test('should detect SetCookie in ambiguous case', () => {
			const result = CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\tname=value');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should handle very long cookie values', () => {
			const longValue = 'a'.repeat(1000);
			const result = CookieFormatDetector.detect(`sessionid=${longValue}; Domain=example.com`);
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should handle unicode in cookie values', () => {
			const result = CookieFormatDetector.detect('name=значение🍪; Domain=example.com');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});
	});

	describe('Priority cases', () => {
		test('should not confuse SetCookie attributes with multiple cookies', () => {
			const result = CookieFormatDetector.detect('sessionid=abc; Max-Age=3600; Domain=example.com');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should correctly identify complex SetCookie', () => {
			const result = CookieFormatDetector.detect('__Secure-ID=123; Secure; Domain=example.com; Path=/; SameSite=None');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should handle cookie names with special prefixes', () => {
			const prefixes = ['__Secure-', '__Host-'];
			for (const prefix of prefixes) {
				const result = CookieFormatDetector.detect(`${prefix}cookie=value; Secure`);
				expect(result).not.toBeNull();
				expect(result?.format).toBe(CookieFormat.SET_COOKIE);
			}
		});
	});

	describe('Performance', () => {
		test('should handle detection quickly for various formats', () => {
			const testCases = [
				'sessionid=abc123; Domain=example.com',
				'example.com\tTRUE\t/\tFALSE\t0\tname\tvalue',
				'{"name":"test","value":"123","domain":"example.com"}',
			];

			const start = performance.now();
			for (let i = 0; i < 1000; i++) {
				for (const testCase of testCases) {
					CookieFormatDetector.detect(testCase);
				}
			}
			const duration = performance.now() - start;

			expect(duration).toBeLessThan(100);
		});
	});

	describe('CookieString', () => {
		test('should detect CookieString format', () => {
			const result = CookieFormatDetector.detect('session=abc; user=john');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.COOKIE_STRING);
		});

		test('should distinguish CookieString from SetCookie', () => {
			expect(CookieFormatDetector.detect('session=abc; user=john')?.format).toBe(CookieFormat.COOKIE_STRING);
			expect(CookieFormatDetector.detect('session=abc; Domain=.example.com')?.format).toBe(CookieFormat.SET_COOKIE);
			expect(CookieFormatDetector.detect('session=abc; Path=/')?.format).toBe(CookieFormat.SET_COOKIE);
			expect(CookieFormatDetector.detect('session=abc; Secure')?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should handle URL-encoded values', () => {
			const result = CookieFormatDetector.detect('data=hello%20world; id=123');
			expect(result?.format).toBe(CookieFormat.COOKIE_STRING);
		});
	});
});

describe('SetCookieParser', () => {
	describe('parse — single cookie', () => {
		test('should parse simple cookie', () => {
			const result = SetCookieParser.parse('session=abc123');
			expect(result).not.toBeNull();
			expect(Array.isArray(result)).toBe(false);
			const cookie = result as Partial<CookieRaw>;
			expect(cookie.name).toBe('session');
			expect(cookie.value).toBe('abc123');
		});

		test('should parse cookie with all attributes', () => {
			const result = SetCookieParser.parse('id=42; Domain=example.com; Path=/app; Max-Age=3600; Secure; HttpOnly; SameSite=Strict') as Partial<CookieRaw>;
			expect(result.name).toBe('id');
			expect(result.value).toBe('42');
			expect(result.path).toBe('/app');
			expect(result.maxAge).toBe(3600);
			expect(result.secure).toBe(true);
			expect(result.httpOnly).toBe(true);
			expect(result.sameSite).toBe('Strict');
		});

		test('should parse Expires as GMT date string', () => {
			const result = SetCookieParser.parse('a=b; Expires=Wed, 01 Jan 2025 00:00:00 GMT') as Partial<CookieRaw>;
			expect(result.expires).toBe(Math.floor(Date.parse('Wed, 01 Jan 2025 00:00:00 GMT') / 1000));
		});

		test('should parse Expires as unix timestamp', () => {
			const result = SetCookieParser.parse('a=b; Expires=1735689600') as Partial<CookieRaw>;
			expect(result.expires).toBe(1735689600);
		});

		test('should return null for cookie without equals sign', () => {
			expect(SetCookieParser.parse('justname')).toBeNull();
		});

		test('should return null for cookie with empty name', () => {
			expect(SetCookieParser.parse('=value')).toBeNull();
		});

		test('should parse cookie with empty value', () => {
			const result = SetCookieParser.parse('name=') as Partial<CookieRaw>;
			expect(result.name).toBe('name');
			expect(result.value).toBe('');
		});

		test('should trim whitespace around name and value', () => {
			const result = SetCookieParser.parse('  name  =  value  ') as Partial<CookieRaw>;
			expect(result.name).toBe('name');
			expect(result.value).toBe('value');
		});
	});

	describe('parse — multiple cookies (comma-separated)', () => {
		test('should parse two cookies separated by comma', () => {
			const result = SetCookieParser.parse('a=1, b=2');
			expect(Array.isArray(result)).toBe(true);
			const cookies = result as Partial<CookieRaw>[];
			expect(cookies).toHaveLength(2);
			expect(cookies[0]!.name).toBe('a');
			expect(cookies[1]!.name).toBe('b');
		});

		test('should not split on comma inside Expires', () => {
			const result = SetCookieParser.parse('a=1; Expires=Wed, 01 Jan 2025 00:00:00 GMT');
			expect(Array.isArray(result)).toBe(false);
			const cookie = result as Partial<CookieRaw>;
			expect(cookie.name).toBe('a');
			expect(cookie.expires).toBeDefined();
		});

		test('should parse multiple cookies where one has Expires with comma', () => {
			const result = SetCookieParser.parse('a=1; Expires=Wed, 01 Jan 2025 00:00:00 GMT, b=2');
			expect(Array.isArray(result)).toBe(true);
			const cookies = result as Partial<CookieRaw>[];
			expect(cookies).toHaveLength(2);
			expect(cookies[0]!.name).toBe('a');
			expect(cookies[0]!.expires).toBeDefined();
			expect(cookies[1]!.name).toBe('b');
		});

		test('should return null if all parts are invalid', () => {
			expect(SetCookieParser.parse('noeq, alsono')).toBeNull();
		});
	});
});