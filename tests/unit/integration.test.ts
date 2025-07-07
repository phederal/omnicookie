import { describe, test, expect } from 'bun:test';
import { CookieParser, CookieFormatDetector, FileExtractor } from '../../src';
import { SetCookieParser } from '../../src/parsers/setcookie-parser';
import { NetscapeParser } from '../../src/parsers/netscape-parser';
import { JsonParser } from '../../src/parsers/json-parser';
import { CookieValidator } from '../../src/cookie-validator';
import { CookieFormat } from '../../src/types';

describe('Pipelines', () => {
	test('should handle invalid boolean in Netscape format', () => {
		const line = 'example.com\tINVALID\t/\tNOTBOOL\t1234567890\tsessionid\tabc123';

		// Детектор определяет формат
		const detected = CookieFormatDetector.detect(line);
		expect(detected?.format).toBe(CookieFormat.NETSCAPE);

		// Парсер обрабатывает (не проверяет валидность boolean)
		const parsed = NetscapeParser.parse(line);
		expect(parsed).not.toBeNull();
		expect(parsed?.secure).toBe(false); // NOTBOOL !== 'TRUE'

		// Валидатор принимает
		const errors = CookieValidator.validate(parsed!, 1, line);
		expect(errors).toHaveLength(0);
	});

	test('should reject multiple cookies in SetCookie format', () => {
		const line = 'cookie1=value1; cookie2=value2; Domain=example.com';

		// Полный парсинг
		const result = CookieParser.parse(line);

		// Должен найти только первый cookie
		expect(result.cookies).toHaveLength(1);
		expect(result.cookies[0]?.name).toBe('cookie1');
		expect(result.cookies[0]?.value).toBe('value1');
		// cookie2=value2 интерпретируется как атрибут и игнорируется
	});

	test('should handle empty JSON objects through full pipeline', () => {
		const testCases = ['{}', '[]', '[{}, {}]', '{"not_a_cookie": "field"}'];

		for (const testCase of testCases) {
			const result = CookieParser.parse(testCase);
			expect(result.cookies).toHaveLength(0);
			expect(result.errors.length).toBeGreaterThanOrEqual(0);
		}
	});
});

describe('Errors', () => {
	test('should collect all validation errors', () => {
		const content = `
                =noname; Domain=example.com
                validcookie=value; Domain=
                name=value; Domain=invalid domain!
                good=cookie; Domain=example.com
            `;
		const result = CookieParser.parse(content);
		expect(result.cookies).toHaveLength(1);
		expect(result.cookies[0]?.name).toBe('good');
		expect(result.errors.length).toBeGreaterThanOrEqual(2);
	});
});
