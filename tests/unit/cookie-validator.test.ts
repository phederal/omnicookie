import { describe, test, expect } from 'bun:test';
import { CookieValidator } from '../../src/cookie-validator';
import type { CookieRaw } from '../../src/types';

describe('Validator', () => {
	describe('Required fields', () => {
		test('should accept valid cookie with all required fields', () => {
			const cookie: Partial<CookieRaw> = {
				name: 'sessionid',
				value: 'abc123',
				domain: 'example.com',
			};

			const errors = CookieValidator.validate(cookie, 1, 'test');
			expect(errors).toHaveLength(0);
		});

		test('should reject cookie without name', () => {
			const cookie: Partial<CookieRaw> = {
				value: 'abc123',
				domain: 'example.com',
			};

			const errors = CookieValidator.validate(cookie, 1, 'test');
			expect(errors).toHaveLength(1);
			expect(errors[0]?.error).toContain('name is required');
		});

		test('should reject cookie with empty name', () => {
			const cookie: Partial<CookieRaw> = {
				name: '',
				value: 'abc123',
				domain: 'example.com',
			};

			const errors = CookieValidator.validate(cookie, 1, 'test');
			expect(errors).toHaveLength(1);
			expect(errors[0]?.error).toContain('Cookie name is required and must be a string');
		});

		test('should reject cookie without value', () => {
			const cookie: Partial<CookieRaw> = {
				name: 'test',
				domain: 'example.com',
			};

			const errors = CookieValidator.validate(cookie, 1, 'test');
			expect(errors).toHaveLength(1);
			expect(errors[0]?.error).toContain('value is required');
		});

		test('should accept cookie with empty value', () => {
			const cookie: Partial<CookieRaw> = {
				name: 'test',
				value: '',
				domain: 'example.com',
			};

			const errors = CookieValidator.validate(cookie, 1, 'test');
			expect(errors).toHaveLength(0);
		});

		test('should reject cookie without domain', () => {
			const cookie: Partial<CookieRaw> = {
				name: 'test',
				value: 'abc123',
			};

			const errors = CookieValidator.validate(cookie, 1, 'test');
			expect(errors).toHaveLength(1);
			expect(errors[0]?.error).toContain('domain is required');
		});
	});

	describe('Cookie name validation', () => {
		test('should accept valid cookie names', () => {
			const validNames = ['sessionid', 'user_id', 'auth-token', 'SESSIONID', 'a', 'test123', '__Secure-ID', '__Host-id'];

			for (const name of validNames) {
				const cookie: Partial<CookieRaw> = {
					name,
					value: 'test',
					domain: 'example.com',
				};

				const errors = CookieValidator.validate(cookie, 1, name);
				expect(errors).toHaveLength(0);
			}
		});

		test('should reject invalid cookie names', () => {
			const invalidNames = [
				'name=value', // contains =
				'name;value', // contains ;
				' name', // starts with space
				'name ', // ends with space
				'\tname', // starts with tab
				'name\n', // contains newline
			];

			for (const name of invalidNames) {
				const cookie: Partial<CookieRaw> = {
					name,
					value: 'test',
					domain: 'example.com',
				};

				const errors = CookieValidator.validate(cookie, 1, name);
				expect(errors.length).toBeGreaterThan(0);
				expect(errors[0]?.error).toContain('Invalid cookie name');
			}
		});
	});

	describe('Cookie value validation', () => {
		test('should accept valid cookie values', () => {
			const validValues = [
				'simple',
				'special-chars_123',
				'encoded%20value',
				'{"json":"data"}',
				'', // empty is valid
				'very' + 'long'.repeat(100), // long but under limit
				'"with spaces in quotes"', // quoted value with spaces
			];

			for (const value of validValues) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value,
					domain: 'example.com',
				};

				const errors = CookieValidator.validate(cookie, 1, `value: ${value}`);
				expect(errors).toHaveLength(0);
			}
		});

		test('should reject cookie values with prohibited characters', () => {
			const invalidValues = ['value;with;semicolon', 'value\nwith\nnewline', 'value\rwith\rreturn', 'with spaces outside'];

			for (const value of invalidValues) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value,
					domain: 'example.com',
				};

				const errors = CookieValidator.validate(cookie, 1, value);
				expect(errors.length).toBeGreaterThan(0);
				expect(errors[0]?.error).toContain('Invalid cookie value');
			}
		});

		test('should reject too long cookie values', () => {
			const longValue = 'x'.repeat(4097); // exceeds 4096 limit
			const cookie: Partial<CookieRaw> = {
				name: 'test',
				value: longValue,
				domain: 'example.com',
			};

			const errors = CookieValidator.validate(cookie, 1, 'long value');
			expect(errors.length).toBeGreaterThan(0);
		});
	});

	describe('Domain validation', () => {
		test('should accept valid domains', () => {
			const validDomains = [
				'example.com',
				'.example.com',
				'sub.example.com',
				'deep.sub.example.com',
				'example.co.uk',
				'localhost',
				'test-domain.com',
				'xn--example.com', // IDN
			];
			for (const domain of validDomains) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain,
				};

				const errors = CookieValidator.validate(cookie, 1, `domain: ${domain}`);
				expect(errors).toHaveLength(0);
			}
		});

		test('should reject invalid domains', () => {
			const invalidDomains = [
				{ domain: '', error: 'Cookie domain is required' },
				{ domain: '.', error: 'Invalid domain' },
				{ domain: '..example.com', error: 'Invalid domain' },
				{ domain: 'example', error: 'Invalid domain' },
				{ domain: 'example..com', error: 'Invalid domain' },
				{ domain: '-example.com', error: 'Invalid domain' },
				{ domain: 'example.com-', error: 'Invalid domain' },
				{ domain: 'exam ple.com', error: 'Invalid domain' },
				{ domain: 'example.com:8080', error: 'Invalid domain' },
				{ domain: 'http://example.com', error: 'Invalid domain' },
			];

			for (const { domain, error } of invalidDomains) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain,
				};

				const errors = CookieValidator.validate(cookie, 1, domain);
				expect(errors.length).toBeGreaterThan(0);
				expect(errors[0]?.error).toContain(error);
			}
		});
	});

	describe('Path validation', () => {
		test('should accept valid paths', () => {
			const validPaths = ['/', '/path', '/path/to/resource', '/path-with-dash', '/path_with_underscore', '/path/with/many/segments'];

			for (const path of validPaths) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain: 'example.com',
					path,
				};

				const errors = CookieValidator.validate(cookie, 1, `path: ${path}`);
				expect(errors).toHaveLength(0);
			}
		});

		test('should reject invalid paths', () => {
			const invalidPaths = [
				'', // empty
				'path', // doesn't start with /
				'/ path', // contains space
				'/path\twithtab', // contains tab
			];

			for (const path of invalidPaths) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain: 'example.com',
					path,
				};

				const errors = CookieValidator.validate(cookie, 1, path);
				expect(errors.length).toBeGreaterThan(0);
				expect(errors[0]?.error).toContain('Invalid path');
			}
		});

		test('should allow undefined path', () => {
			const cookie: Partial<CookieRaw> = {
				name: 'test',
				value: 'value',
				domain: 'example.com',
				// path is undefined
			};

			const errors = CookieValidator.validate(cookie, 1, 'no path');
			expect(errors).toHaveLength(0);
		});
	});

	describe('Expires validation', () => {
		test('should accept valid expires values', () => {
			const validExpires = [
				0, // session cookie
				1234567890, // valid timestamp
				2147483647, // max 32-bit timestamp
			];

			for (const expires of validExpires) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain: 'example.com',
					expires,
				};

				const errors = CookieValidator.validate(cookie, 1, `expires: ${expires}`);
				expect(errors).toHaveLength(0);
			}
		});

		test('should reject invalid expires values', () => {
			const invalidExpires = [
				-1, // negative
				4102444801, // beyond year 2100
				NaN, // not a number
				1.5, // not integer
			];

			for (const expires of invalidExpires) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain: 'example.com',
					expires,
				};

				const errors = CookieValidator.validate(cookie, 1, `expires: ${expires}`);
				expect(errors.length).toBeGreaterThan(0);
				expect(errors[0]?.error).toContain('Invalid expires');
			}
		});
	});

	describe('MaxAge validation', () => {
		test('should accept valid maxAge values', () => {
			const validMaxAges = [
				0, // expire immediately
				3600, // 1 hour
				86400, // 1 day
				31536000, // 1 year
			];

			for (const maxAge of validMaxAges) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain: 'example.com',
					maxAge,
				};

				const errors = CookieValidator.validate(cookie, 1, `maxAge: ${maxAge}`);
				expect(errors).toHaveLength(0);
			}
		});

		test('should reject invalid maxAge values', () => {
			const invalidMaxAges = [
				-1, // negative
				1.5, // not integer
				NaN, // not a number
			];

			for (const maxAge of invalidMaxAges) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain: 'example.com',
					maxAge,
				};

				const errors = CookieValidator.validate(cookie, 1, `maxAge: ${maxAge}`);
				expect(errors.length).toBeGreaterThan(0);
				expect(errors[0]?.error).toContain('Invalid maxAge');
			}
		});
	});

	describe('SameSite validation', () => {
		test('should accept valid sameSite values', () => {
			const validSameSite = ['Strict', 'Lax', 'None'];

			for (const sameSite of validSameSite) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain: 'example.com',
					sameSite: sameSite as 'Strict' | 'Lax' | 'None',
				};

				const errors = CookieValidator.validate(cookie, 1, `sameSite: ${sameSite}`);
				expect(errors).toHaveLength(0);
			}
		});

		test('should reject invalid sameSite values', () => {
			const invalidSameSite = ['strict', 'LAX', 'none', 'Invalid', ''];

			for (const sameSite of invalidSameSite) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain: 'example.com',
					sameSite: sameSite as any,
				};

				const errors = CookieValidator.validate(cookie, 1, `sameSite: ${sameSite}`);
				expect(errors.length).toBeGreaterThan(0);
				expect(errors[0]?.error).toContain('Invalid sameSite');
			}
		});
	});

	describe('Multiple errors', () => {
		test('should return all validation errors', () => {
			const cookie: Partial<CookieRaw> = {
				name: 'invalid=name',
				value: 'invalid;value',
				domain: 'invalid domain!',
				path: 'invalid/path',
				expires: -1,
				maxAge: -1,
				sameSite: 'invalid' as any,
			};

			const errors = CookieValidator.validate(cookie, 1, 'multiple errors');

			// Should have errors for each invalid field
			expect(errors.length).toBeGreaterThanOrEqual(7);

			// Check that we have specific errors
			expect(errors.some((e) => e.error.includes('Invalid cookie name'))).toBe(true);
			expect(errors.some((e) => e.error.includes('Invalid cookie value'))).toBe(true);
			expect(errors.some((e) => e.error.includes('Invalid domain'))).toBe(true);
			expect(errors.some((e) => e.error.includes('Invalid path'))).toBe(true);
			expect(errors.some((e) => e.error.includes('Invalid expires'))).toBe(true);
			expect(errors.some((e) => e.error.includes('Invalid maxAge'))).toBe(true);
			expect(errors.some((e) => e.error.includes('Invalid sameSite'))).toBe(true);
		});

		describe('Error context', () => {
			test('should include line number in error', () => {
				const cookie: Partial<CookieRaw> = {
					name: '',
					value: 'test',
					domain: 'example.com',
				};

				const errors = CookieValidator.validate(cookie, 42, 'test');
				expect(errors[0]?.line).toBe(42);
			});

			test('should include raw data in error', () => {
				const rawData = 'invalid=cookie=data';
				const cookie: Partial<CookieRaw> = {
					name: 'invalid=name',
					value: 'test',
					domain: 'example.com',
				};

				const errors = CookieValidator.validate(cookie, 1, rawData);
				expect(errors[0]?.rawData).toBe(rawData);
			});
		});

		describe('Edge cases', () => {
			test('should handle non-string name gracefully', () => {
				const cookie: any = {
					name: 123,
					value: 'test',
					domain: 'example.com',
				};

				const errors = CookieValidator.validate(cookie, 1, 'test');
				expect(errors.length).toBeGreaterThan(0);
				expect(errors[0]?.error).toContain('name is required and must be a string');
			});

			test('should handle null value gracefully', () => {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: null as any,
					domain: 'example.com',
				};

				const errors = CookieValidator.validate(cookie, 1, 'test');
				expect(errors.length).toBeGreaterThan(0);
				expect(errors[0]?.error).toContain('value is required');
			});

			test('should accept very long but valid cookie name', () => {
				const longName = 'a'.repeat(255); // long but valid
				const cookie: Partial<CookieRaw> = {
					name: longName,
					value: 'test',
					domain: 'example.com',
				};

				const errors = CookieValidator.validate(cookie, 1, 'test');
				expect(errors).toHaveLength(0);
			});
		});
	});

	describe('Boundary value tests', () => {
		test('should accept cookie value at maximum length', () => {
			const maxValue = 'x'.repeat(4096);
			const cookie: Partial<CookieRaw> = {
				name: 'test',
				value: maxValue,
				domain: 'example.com',
			};

			const errors = CookieValidator.validate(cookie, 1, 'test');
			expect(errors).toHaveLength(0);
		});

		test('should reject cookie value over maximum length', () => {
			const tooLongValue = 'x'.repeat(4097);
			const cookie: Partial<CookieRaw> = {
				name: 'test',
				value: tooLongValue,
				domain: 'example.com',
			};

			const errors = CookieValidator.validate(cookie, 1, 'test');
			expect(errors.length).toBeGreaterThan(0);
			expect(errors[0]?.error).toContain('Invalid cookie value');
		});

		test('should handle expires at unix epoch', () => {
			const cookie: Partial<CookieRaw> = {
				name: 'test',
				value: 'value',
				domain: 'example.com',
				expires: 0, // Session cookie
			};

			const errors = CookieValidator.validate(cookie, 1, 'test');
			expect(errors).toHaveLength(0);
		});

		test('should handle various timestamp boundaries', () => {
			const testCases = [
				{ expires: 1, valid: true }, // 1 second after epoch
				{ expires: 2147483647, valid: true }, // Max 32-bit timestamp
				{ expires: 4102444800, valid: false }, // Year 2100
				{ expires: -1, valid: false }, // Negative
			];

			for (const { expires, valid } of testCases) {
				const cookie: Partial<CookieRaw> = {
					name: 'test',
					value: 'value',
					domain: 'example.com',
					expires,
				};

				const errors = CookieValidator.validate(cookie, 1, `expires: ${expires}`);

				if (valid) {
					expect(errors).toHaveLength(0);
				} else {
					expect(errors.length).toBeGreaterThan(0);
					expect(errors[0]?.error).toContain('Invalid expires');
				}
			}
		});
	});

	describe('Empty vs undefined value handling', () => {
		test('should document the difference between empty string and undefined value', () => {
			// undefined/null - отклоняется
			const undefinedValue: Partial<CookieRaw> = {
				name: 'test',
				domain: 'example.com',
				// value отсутствует
			};

			const nullValue: Partial<CookieRaw> = {
				name: 'test',
				value: null as any,
				domain: 'example.com',
			};

			// Пустая строка - принимается
			const emptyValue: Partial<CookieRaw> = {
				name: 'test',
				value: '',
				domain: 'example.com',
			};

			const errorsUndefined = CookieValidator.validate(undefinedValue, 1, 'undefined');
			const errorsNull = CookieValidator.validate(nullValue, 1, 'null');
			const errorsEmpty = CookieValidator.validate(emptyValue, 1, 'empty');

			expect(errorsUndefined.length).toBeGreaterThan(0);
			expect(errorsNull.length).toBeGreaterThan(0);
			expect(errorsEmpty).toHaveLength(0); // Пустая строка валидна
		});
	});
});
