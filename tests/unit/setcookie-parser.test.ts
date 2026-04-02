import { describe, test, expect } from 'bun:test';
import { SetCookieParser } from '../../src/parsers/setcookie-parser';
import type { CookieRaw } from '../../src/types';

// Хелпер: parse может вернуть один объект или массив
function asSingle(result: Partial<CookieRaw> | Partial<CookieRaw>[] | null): Partial<CookieRaw> | null {
	if (!result || Array.isArray(result)) return null;
	return result;
}

function asArray(result: Partial<CookieRaw> | Partial<CookieRaw>[] | null): Partial<CookieRaw>[] {
	if (!result) return [];
	return Array.isArray(result) ? result : [result];
}

describe('SetCookieParser', () => {
	describe('parse', () => {
		test('should parse simple cookie', () => {
			const result = asSingle(SetCookieParser.parse('session=abc123'));
			expect(result?.name).toBe('session');
			expect(result?.value).toBe('abc123');
		});

		test('should parse cookie with attributes', () => {
			const result = asSingle(SetCookieParser.parse('auth=xyz; Domain=example.com; Path=/; Secure; HttpOnly'));
			expect(result?.name).toBe('auth');
			expect(result?.value).toBe('xyz');
			expect(result?.domain).toBe('example.com');
			expect(result?.path).toBe('/');
			expect(result?.secure).toBe(true);
			expect(result?.httpOnly).toBe(true);
		});

		test('should parse SameSite attribute', () => {
			expect(asSingle(SetCookieParser.parse('a=1; SameSite=Strict'))?.sameSite).toBe('Strict');
			expect(asSingle(SetCookieParser.parse('a=1; SameSite=Lax'))?.sameSite).toBe('Lax');
			expect(asSingle(SetCookieParser.parse('a=1; SameSite=None'))?.sameSite).toBe('None');
		});

		test('should parse Max-Age', () => {
			const result = asSingle(SetCookieParser.parse('a=1; Max-Age=3600'));
			expect(result?.maxAge).toBe(3600);
		});

		test('should parse Expires as timestamp', () => {
			const result = asSingle(SetCookieParser.parse('a=1; Expires=1782911632'));
			expect(result?.expires).toBe(1782911632);
		});

		test('should parse Expires as GMT date', () => {
			const result = asSingle(SetCookieParser.parse('a=1; Expires=Wed, 01 Jan 2025 00:00:00 GMT'));
			expect(result?.expires).toBe(Math.floor(new Date('2025-01-01T00:00:00Z').getTime() / 1000));
		});

		test('should return null for invalid input', () => {
			expect(SetCookieParser.parse('')).toBeNull();
			expect(SetCookieParser.parse('ab')).toBeNull();
			expect(SetCookieParser.parse('noequals')).toBeNull();
		});

		test('should handle empty value', () => {
			const result = asSingle(SetCookieParser.parse('session='));
			expect(result?.name).toBe('session');
			expect(result?.value).toBe('');
		});

		test('should return array for multiple cookies', () => {
			const result = asArray(SetCookieParser.parse('foo=bar, baz=qux'));
			expect(result).toHaveLength(2);
			expect(result[0]?.name).toBe('foo');
			expect(result[0]?.value).toBe('bar');
			expect(result[1]?.name).toBe('baz');
			expect(result[1]?.value).toBe('qux');
		});

		test('should not split on comma inside Expires', () => {
			const result = asSingle(SetCookieParser.parse('foo=bar; Expires=Wed, 01 Jan 2025 00:00:00 GMT; Path=/'));
			expect(result?.name).toBe('foo');
			expect(result?.path).toBe('/');
		});

		test('should split multiple cookies with Expires', () => {
			const result = asArray(SetCookieParser.parse('first=one; Expires=Wed, 01 Jan 2025 00:00:00 GMT, second=two'));
			expect(result).toHaveLength(2);
			expect(result[0]?.name).toBe('first');
			expect(result[1]?.name).toBe('second');
		});
	});

	describe('splitCookiesString', () => {
		test('should return empty array for empty string', () => {
			expect(SetCookieParser.splitCookiesString('')).toEqual([]);
		});

		test('should not split single cookie', () => {
			expect(SetCookieParser.splitCookiesString('foo=bar; Path=/')).toEqual(['foo=bar; Path=/']);
		});

		test('should split two cookies separated by comma', () => {
			expect(SetCookieParser.splitCookiesString('foo=bar, baz=qux')).toEqual(['foo=bar', 'baz=qux']);
		});

		test('should split cookies with attributes', () => {
			expect(SetCookieParser.splitCookiesString('foo=bar; Path=/, baz=qux; Domain=example.com')).toEqual([
				'foo=bar; Path=/',
				'baz=qux; Domain=example.com',
			]);
		});

		test('should NOT split on comma inside Expires value', () => {
			const input = 'foo=bar; Expires=Wed, 01 Jan 2025 00:00:00 GMT; Path=/';
			expect(SetCookieParser.splitCookiesString(input)).toEqual([input]);
		});

		test('should split multiple cookies with Expires', () => {
			const input = 'first=one; Expires=Wed, 01 Jan 2025 00:00:00 GMT, second=two; Max-Age=3600';
			expect(SetCookieParser.splitCookiesString(input)).toEqual([
				'first=one; Expires=Wed, 01 Jan 2025 00:00:00 GMT',
				'second=two; Max-Age=3600',
			]);
		});

		test('should handle spaces around commas', () => {
			expect(SetCookieParser.splitCookiesString('foo=bar , baz=qux')).toEqual(['foo=bar', 'baz=qux']);
		});
	});
});
