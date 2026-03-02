import { describe, test, expect } from 'bun:test';
import { CookieParser } from '../../src/parser';
import { NetscapeParser } from '../../src/parsers/netscape-parser';
import { SetCookieParser } from '../../src/parsers/setcookie-parser';
import { JsonParser } from '../../src/parsers/json-parser';

describe('Edges and Boundary', () => {
	describe('SetCookie edge cases', () => {
		test('should handle cookie with only equals sign', () => {
			const parsed = SetCookieParser.parse('=');
			expect(parsed).toBeNull();
		});

		test('should handle cookie with empty name', () => {
			const parsed = SetCookieParser.parse('=value');
			expect(parsed).toBeNull();
		});

		test('should handle cookie with empty value', () => {
			const parsed = SetCookieParser.parse('name=');
			expect(parsed).not.toBeNull();
			expect(parsed?.name).toBe('name');
			expect(parsed?.value).toBe('');
		});

		test('should ignore invalid attributes after valid cookie', () => {
			const parsed = SetCookieParser.parse('name=value; InvalidAttr; =BadAttr; Domain=example.com');
			expect(parsed).not.toBeNull();
			expect(parsed?.name).toBe('name');
			expect(parsed?.value).toBe('value');
			expect(parsed?.domain).toBe('example.com');
		});

		test('should handle attributes with special characters', () => {
			const parsed = SetCookieParser.parse('name=value; Domain=sub.example.com; Path=/api/v2');
			expect(parsed).not.toBeNull();
			expect(parsed?.domain).toBe('sub.example.com');
			expect(parsed?.path).toBe('/api/v2');
		});
	});

	describe('Netscape edge cases', () => {
		test('should handle negative expires timestamp', () => {
			const parsed = NetscapeParser.parse('example.com\tTRUE\t/\tFALSE\t-1\tname\tvalue');
			expect(parsed).not.toBeNull();
			expect(parsed?.expires).toBe(-1);
		});

		test('should handle very large expires timestamp', () => {
			const parsed = NetscapeParser.parse('example.com\tTRUE\t/\tFALSE\t9999999999\tname\tvalue');
			expect(parsed).not.toBeNull();
			expect(parsed?.expires).toBe(9999999999);
		});

		// TODO: add compitable empty path and empty value
		// test('should handle empty fields', () => {
		// 	const parsed = NetscapeParser.parse('example.com\tTRUE\t\tFALSE\t0\tname\t');
		// 	expect(parsed).not.toBeNull();
		// 	expect(parsed?.path).toBe(''); // Пустой path
		// 	expect(parsed?.value).toBe(''); // Пустое value
		// });

		test('should handle fields with spaces', () => {
			const parsed = NetscapeParser.parse('example.com TRUE / FALSE 0 name value with spaces');
			expect(parsed).not.toBeNull();
			expect(parsed?.value).toBe('value'); // Только первое слово
		});
	});

	describe('JSON edge cases', () => {
		test('should handle JSON with null values', () => {
			const parsed = JsonParser.parse('{"name":"test","value":null,"domain":"example.com"}');
			expect(parsed).toBeNull(); // null value не принимается
		});

		test('should handle JSON with numeric values', () => {
			const parsed = JsonParser.parse('{"name":"test","value":123,"domain":"example.com"}');
			expect(parsed).not.toBeNull();
			expect(parsed?.[0]?.value).toBe('123'); // Преобразовано в строку
		});

		test('should handle JSON with boolean values', () => {
			const parsed = JsonParser.parse('{"name":"test","value":true,"domain":"example.com"}');
			expect(parsed).not.toBeNull();
			expect(parsed?.[0]?.value).toBe('true'); // Преобразовано в строку
		});

		test('should handle malformed JSON gracefully', () => {
			const testCases = [
				'{"name":"test"', // Незакрытый объект
				'[{"name":"test"]', // Незакрытый массив
				'{"name":"test","value":"test",,}', // Двойная запятая
				'undefined', // Не JSON
			];

			for (const testCase of testCases) {
				const parsed = JsonParser.parse(testCase);
				expect(parsed).toBeNull();
			}
		});
	});

	describe('Mixed format confusion', () => {
		test('should correctly identify format when content is ambiguous', () => {
			// Set-Cookie с JSON внутри значения
			const line1 = 'data={"user":"john"}; Domain=example.com';
			const result1 = CookieParser.parse(line1);
			expect(result1.stats.formats['set-cookie']).toBe(1);
			expect(result1.cookies[0]?.value).toBe('{"user":"john"}');

			// Netscape с табуляцией, но без явного Domain атрибута
			const line2 = 'example.com\tTRUE\t/\tFALSE\t1234567890\tname\tvalue';
			const result2 = CookieParser.parse(line2);
			expect(result2.stats.formats['netscape']).toBe(1);
		});
	});
});
