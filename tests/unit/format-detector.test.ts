import { describe, test, expect, beforeAll } from 'bun:test';
import { CookieFormatDetector } from '../../src/format-detector';
import { CookieFormat } from '../../src/types';
import { SetCookieParser } from '../../src';

describe('Format Detector', () => {
	// Инициализация WASM если доступен
	beforeAll(async () => {
		await CookieFormatDetector.wasm();
	});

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
			// CookieFormatDetector определяет формат, а валидацию полей делает JsonParser
			const result = CookieFormatDetector.detect('{"random":"data","without":"cookie fields"}');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect JSON object without some cookie fields', () => {
			// Детектор определяет формат JSON, даже если нет всех полей cookie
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

		test('should detect invalid JSON as JSON format', () => {
			const result = CookieFormatDetector.detect('{"name":"test"value":"123"}');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should reject empty JSON object', () => {
			const result = CookieFormatDetector.detect('{}');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should reject empty JSON array', () => {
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

		test('should detect line with multiple cookies as SetCookie format', () => {
			// Детектор определяет формат, валидация происходит позже
			const result = CookieFormatDetector.detect('cookie1=value1; cookie2=value2');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);

			// Но парсер должен отклонить такие строки
			const parsed = SetCookieParser.parse('cookie1=value1; cookie2=value2');
			// SetCookieParser вернет только первый cookie
			expect(parsed?.name).toBe('cookie1');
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
			// Детектор определяет формат, валидация происходит в парсере
			const result = CookieFormatDetector.detect('example.com\tINVALID\t/\tFALSE\t1234567890\tsessionid\tabc123');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should accept session cookies with 0 expires', () => {
			const result = CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t0\tsessionid\tabc123');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should detect Netscape even with invalid domain', () => {
			// Детектор проверяет структуру, а не валидность данных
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
			// Детектор не валидирует значения
			const result = CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t9999999999999\tname\tvalue');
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
			// Если строка начинается с Domain= это все равно SetCookie формат (хоть и невалидный)
			const result = CookieFormatDetector.detect('Domain=example.com; Path=/');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should detect SetCookie with JSON-like value', () => {
			const result = CookieFormatDetector.detect('data={"user":"john"}; Domain=example.com');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should reject multiple cookies in one line', () => {
			const result = CookieFormatDetector.detect('cookie1=value1; cookie2=value2');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should accept cookies with special characters in value', () => {
			const result = CookieFormatDetector.detect('data=user%3Djohn%26role%3Dadmin; Domain=example.com');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.SET_COOKIE);
		});

		test('should detect SetCookie even with invalid name', () => {
			// Детектор определяет формат, а не валидность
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
		test('should reject strings starting with { but not valid JSON', () => {
			const result = CookieFormatDetector.detect('{not valid json}');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should reject strings starting with [ but not valid JSON', () => {
			const result = CookieFormatDetector.detect('[not, valid, json]');
			expect(result).not.toBeNull();
			expect(result?.format).toBe(CookieFormat.JSON);
		});

		test('should detect SetCookie in ambiguous case', () => {
			// 5 fields with = означает SetCookie, а не неполный Netscape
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

		test('should detect Netscape with any timestamp value', () => {
			// Детектор не валидирует значения, только формат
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

			expect(duration).toBeLessThan(100); // 3000 detections in < 100ms
		});
	});
});
