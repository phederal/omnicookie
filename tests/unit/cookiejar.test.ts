import { describe, test, expect } from 'bun:test';
import { CookieJar, Cookie } from '../../src';

describe('CookieJar', () => {
	describe('constructor', () => {
		test('should create empty jar', () => {
			const jar = new CookieJar();
			expect(jar.cookies).toEqual([]);
		});

		test('should create jar from single Cookie', () => {
			const cookie = new Cookie('session', 'abc');
			const jar = new CookieJar(cookie);
			expect(jar.cookies).toHaveLength(1);
			expect(jar.cookies[0]?.name).toBe('session');
		});

		test('should create jar from array of Cookies', () => {
			const cookies = [
				new Cookie('session', 'abc'),
				new Cookie('user', 'john'),
			];
			const jar = new CookieJar(cookies);
			expect(jar.cookies).toHaveLength(2);
		});

		test('should create jar from another CookieJar', () => {
			const jar1 = new CookieJar(new Cookie('session', 'abc'));
			const jar2 = new CookieJar(jar1);
			expect(jar2.cookies).toHaveLength(1);
		});
	});

	describe('add', () => {
		test('should add Cookie object', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc'));
			expect(jar.cookies).toHaveLength(1);
		});

		test('should add cookie from string', () => {
			const jar = new CookieJar();
			jar.add('session=abc; Domain=.example.com');
			expect(jar.cookies).toHaveLength(1);
			expect(jar.cookies[0]?.name).toBe('session');
		});

		test('should replace cookie with same name, domain and path', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc', { domain: '.example.com' }));
			jar.add(new Cookie('session', 'xyz', { domain: '.example.com' }));
			expect(jar.cookies).toHaveLength(1);
			expect(jar.cookies[0]?.value).toBe('xyz');
		});
	});

	describe('remove', () => {
		test('should remove cookie by name and domain', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc', { domain: '.example.com' }));
			const removed = jar.remove('session', '.example.com');
			expect(removed).toBe(true);
			expect(jar.cookies).toHaveLength(0);
		});

		test('should return false if cookie not found', () => {
			const jar = new CookieJar();
			const removed = jar.remove('session', '.example.com');
			expect(removed).toBe(false);
		});
	});

	describe('serialization', () => {
		test('should stringify to JSON', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc', { domain: '.example.com' }));
			const json = jar.stringify();
			expect(JSON.parse(json)).toBeInstanceOf(Array);
		});

		test('should parse from JSON', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc'));
			const json = jar.stringify();
			const restored = CookieJar.parse(json);
			expect(restored.cookies).toHaveLength(1);
			expect(restored.cookies[0]?.name).toBe('session');
		});
	});

	describe('export formats', () => {
		test('should export toCookieString', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc'));
			jar.add(new Cookie('user', 'john'));
			const str = jar.toCookieString();
			expect(str).toContain('session=abc');
			expect(str).toContain('user=john');
		});

		test('should export toNetscape', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc', { domain: '.example.com' }));
			const str = jar.toNetscape();
			expect(str).toContain('.example.com');
			expect(str).toContain('session');
			expect(str).toContain('abc');
		});

		test('should export toSetCookie', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc', { domain: '.example.com' }));
			const arr = jar.toSetCookie();
			expect(arr).toHaveLength(1);
			expect(arr[0]).toContain('session=abc');
		});

		test('should export toJSON', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc'));
			const arr = jar.toJSON();
			expect(arr).toHaveLength(1);
			expect(arr[0]?.name).toBe('session');
		});
	});

	describe('clear', () => {
		test('should remove all cookies', () => {
			const jar = new CookieJar();
			jar.add(new Cookie('session', 'abc'));
			jar.clear();
			expect(jar.cookies).toHaveLength(0);
		});
	});
});
