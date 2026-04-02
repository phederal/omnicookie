import { describe, test, expect } from 'bun:test';
import { StringParser } from '../../src/parsers/string-parser';

describe('StringParser', () => {
	describe('parse', () => {
		test('should parse simple cookie string', () => {
			const result = StringParser.parse('session=abc123');
			expect(result).toEqual({ session: 'abc123' });
		});

		test('should parse multiple cookies', () => {
			const result = StringParser.parse('session=abc; user=john; theme=dark');
			expect(result).toEqual({
				session: 'abc',
				user: 'john',
				theme: 'dark',
			});
		});

		test('should handle URL encoded values', () => {
			const result = StringParser.parse('data=hello%20world');
			expect(result).toEqual({ data: 'hello world' });
		});

		test('should trim whitespace', () => {
			const result = StringParser.parse('  session  =  abc123  ;  user  =  john  ');
			expect(result).toEqual({
				session: 'abc123',
				user: 'john',
			});
		});

		test('should ignore duplicate keys (keep first)', () => {
			const result = StringParser.parse('session=abc; session=xyz');
			expect(result).toEqual({ session: 'abc' });
		});

		test('should handle empty value', () => {
			const result = StringParser.parse('session=');
			expect(result).toEqual({ session: '' });
		});

		test('should return empty object for empty string', () => {
			const result = StringParser.parse('');
			expect(result).toEqual({});
		});

		test('should return empty object for short string', () => {
			const result = StringParser.parse('a');
			expect(result).toEqual({});
		});
	});

	describe('parseToRawArray', () => {
		test('should convert to CookieRaw array', () => {
			const result = StringParser.parseToRawArray('session=abc; user=john', 'example.com');
			expect(result).toHaveLength(2);
			expect(result[0]).toEqual({
				name: 'session',
				value: 'abc',
				domain: 'example.com',
				path: '/',
			});
			expect(result[1]).toEqual({
				name: 'user',
				value: 'john',
				domain: 'example.com',
				path: '/',
			});
		});

		test('should use default domain', () => {
			const result = StringParser.parseToRawArray('session=abc');
			expect(result[0]?.domain).toBe('localhost');
		});
	});
});
