import { describe, test, expect } from 'bun:test';
import { FileExtractor } from '../../src/file-extractor';
import { CookieFormat } from '../../src/types';

describe('FileExtractor', () => {
	describe('Basic functionality', () => {
		test('should extract simple SetCookie format', () => {
			const content = 'sessionid=abc123; Domain=example.com; Path=/; Secure';
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]).toEqual({
				format: CookieFormat.SET_COOKIE,
				lines: ['sessionid=abc123; Domain=example.com; Path=/; Secure'],
			});
		});

		test('should extract simple Netscape format', () => {
			const content = 'example.com\tTRUE\t/\tFALSE\t1234567890\tsessionid\tabc123';
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should extract simple JSON format', () => {
			const content = '{"name":"test","value":"123","domain":"example.com"}';
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.JSON);
		});

		test('should handle empty content', () => {
			const result = FileExtractor.extractCookieLines('');
			expect(result).toHaveLength(0);
		});

		test('should handle content with only whitespace', () => {
			const result = FileExtractor.extractCookieLines('   \n\t\r\n   ');
			expect(result).toHaveLength(0);
		});
	});

	describe('Mixed formats', () => {
		test('should extract multiple formats from single file', () => {
			const content = `
sessionid=abc123; Domain=example.com; Path=/
example.com\tTRUE\t/\tFALSE\t0\tauth\ttoken123
{"name":"pref","value":"dark","domain":"app.com"}
`;
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(3);
			expect(result[0]?.format).toBe(CookieFormat.SET_COOKIE);
			expect(result[1]?.format).toBe(CookieFormat.NETSCAPE);
			expect(result[2]?.format).toBe(CookieFormat.JSON);
		});

		test('should handle comments and invalid lines', () => {
			const content = `
# This is a comment
sessionid=abc123; Domain=example.com
# Another comment
invalid line without format
auth=token; Path=/
`;
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(2);
			expect(result[0]?.lines[0]).toContain('sessionid=abc123');
			expect(result[1]?.lines[0]).toContain('auth=token');
		});
	});

	describe('Multiline JSON', () => {
		test('should handle multiline JSON objects', () => {
			const content = `
{
	"domain": "example.com",
	"name": "multiline",
	"value": "test",
	"secure": true
}
`;
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.JSON);
			expect(result[0]?.lines[0]).toContain('"multiline"');
		});

		test('should handle JSON arrays', () => {
			const content = `
[
	{
		"name": "cookie1",
		"value": "value1",
		"domain": "example.com"
	},
	{
		"name": "cookie2",
		"value": "value2",
		"domain": "example.com"
	}
]
`;
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.JSON);
			expect(result[0]?.lines[0]).toContain('cookie1');
			expect(result[0]?.lines[0]).toContain('cookie2');
		});

		test('should handle invalid JSON gracefully', () => {
			const content = `
{"invalid": json}
sessionid=abc123; Domain=example.com; Path=/
`;
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(2);
			expect(result[0]?.format).toBe(CookieFormat.JSON); // невалидный, но определен как JSON
			expect(result[1]?.format).toBe(CookieFormat.SET_COOKIE);
			expect(result[1]?.lines[0]).toContain('sessionid=abc123');
		});

		test('should handle JSON with cookie-like content inside', () => {
			const content = `
{
	"name": "data",
	"value": "user=test; path=/api",
	"domain": "example.com"
}
`;
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.JSON);
		});
	});

	describe('Edge cases', () => {
		test('should handle different line endings', () => {
			const contentLF = 'cookie1=value1\ncookie2=value2';
			const contentCRLF = 'cookie1=value1\r\ncookie2=value2';
			const contentCR = 'cookie1=value1\rcookie2=value2';

			const resultLF = FileExtractor.extractCookieLines(contentLF);
			const resultCRLF = FileExtractor.extractCookieLines(contentCRLF);
			const resultCR = FileExtractor.extractCookieLines(contentCR);

			expect(resultLF).toHaveLength(2);
			expect(resultCRLF).toHaveLength(2);
			expect(resultCR).toHaveLength(2);
		});

		test('should handle lines with only whitespace correctly', () => {
			const content = `
cookie1=value1

   \t

cookie2=value2
`;
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(2);
		});

		test('should handle #HttpOnly_ prefix for Netscape', () => {
			const content = '#HttpOnly_.secure.com\tTRUE\t/\tTRUE\t0\tsession\ttoken123';
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.NETSCAPE);
		});

		test('should handle SetCookie with JSON-like values', () => {
			const content = 'data={"user":"john","role":"admin"}; Domain=example.com';
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.SET_COOKIE);
		});
	});

	describe('Options', () => {
		test('should include line numbers when requested', () => {
			const content = `
cookie1=value1
cookie2=value2
`;
			const result = FileExtractor.extractCookieLines(content, { includeLineNumbers: true });

			expect(result).toHaveLength(2);
			expect((result[0] as any).lineNumber).toBe(2);
			expect((result[1] as any).lineNumber).toBe(3);
		});

		test('should respect maxJsonSize option', () => {
			// Создаем большой JSON
			const bigValue = 'x'.repeat(1000);
			const content = `{
				"name": "test",
				"value": "${bigValue}"
			}`;

			const result = FileExtractor.extractCookieLines(content, { maxJsonSize: 100 });

			// JSON должен быть отклонен из-за размера
			expect(result).toHaveLength(0);
		});
	});

	describe('Performance optimizations', () => {
		test('should handle large files efficiently', () => {
			// Создаем файл с 1000 cookies
			const cookies = [];
			for (let i = 0; i < 1000; i++) {
				cookies.push(`cookie${i}=value${i}; Domain=example.com`);
			}
			const content = cookies.join('\n');

			const start = performance.now();
			const result = FileExtractor.extractCookieLines(content);
			const duration = performance.now() - start;

			expect(result).toHaveLength(1000);
			expect(duration).toBeLessThan(100); // Должно обработать за < 100ms
		});

		test('should handle very long lines', () => {
			const longValue = 'a'.repeat(10000);
			const content = `sessionid=${longValue}; Domain=example.com`;

			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.lines[0]).toContain(longValue);
		});
	});

	describe('JSON parsing state machine', () => {
		test('should handle nested JSON structures', () => {
			const content = `
{
	"name": "complex",
	"value": "test",
	"metadata": {
		"nested": true,
		"array": [1, 2, 3]
	},
	"domain": "example.com"
}
`;
			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.JSON);
		});

		test('should handle escaped characters in JSON', () => {
			const content = `{
				"name": "escaped",
				"value": "test\\"quote\\nline",
				"domain": "example.com"
			}`;

			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.JSON);
		});

		test('should not be confused by JSON-like content in strings', () => {
			const content = `{
				"name": "tricky",
				"value": "contains { and } and [ and ]",
				"domain": "example.com"
			}`;

			const result = FileExtractor.extractCookieLines(content);

			expect(result).toHaveLength(1);
			expect(result[0]?.format).toBe(CookieFormat.JSON);
		});
	});

	describe('Error recovery', () => {
		test('should recover from truncated JSON', () => {
			const content = `
{
	"name": "incomplete",
	"value": "test"
cookie=value; Domain=example.com
`;
			const result = FileExtractor.extractCookieLines(content);

			// Должен найти SetCookie после прерванного JSON
			expect(result.length).toBeGreaterThan(0);
			expect(result.find((r) => r.format === CookieFormat.SET_COOKIE)).toBeTruthy();
		});

		test('should handle malformed Netscape lines', () => {
			const content = `
example.com\tTRUE\t/\tFALSE
cookie=value
.domain.com\tFALSE\t/path\tTRUE\t1234567890\tname\tvalue
`;
			const result = FileExtractor.extractCookieLines(content);

			// Должен найти валидную Netscape строку и SetCookie
			expect(result.length).toBeGreaterThanOrEqual(2);
		});
	});
});
