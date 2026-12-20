import type { CookieRaw } from './types';
import type { ValidationError } from './types';

export class CookieValidator {
	// RFC 6265 regex для валидации
	private static readonly COOKIE_NAME_REGEX = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
	private static readonly COOKIE_VALUE_REGEX = /^[\u0021-\u003A\u003C-\u007E]*$/;
	private static readonly DOMAIN_REGEX = /^\.?[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
	private static readonly PATH_REGEX = /^[\u0020-\u003A\u003D-\u007E]+$/;
	private static readonly SAMESITE_VALUES = new Set(['Strict', 'Lax', 'None']);
	static validate(cookie: Partial<CookieRaw>, lineNumber: number, rawData: string): ValidationError[] {
		const errors: ValidationError[] = [];

		// Проверяем обязательные поля
		if (!cookie.name || typeof cookie.name !== 'string') {
			errors.push({
				line: lineNumber,
				error: 'Cookie name is required and must be a string',
				rawData,
			});
		} else if (!this.isValidCookieName(cookie.name)) {
			errors.push({
				line: lineNumber,
				error: `Invalid cookie name: "${cookie.name}". Must be a valid RFC 9110 token (tchar only, no separators, whitespace, or controls)`,
				rawData,
			});
		}

		if (cookie.value === undefined || cookie.value === null) {
			errors.push({
				line: lineNumber,
				error: 'Cookie value is required',
				rawData,
			});
		} else if (!this.isValidCookieValue(cookie.value)) {
			errors.push({
				line: lineNumber,
				error: `Invalid cookie value: contains prohibited characters`,
				rawData,
			});
		}

		if (cookie.domain !== undefined && (typeof cookie.domain !== 'string' || !this.isValidDomain(cookie.domain))) {
			errors.push({
				line: lineNumber,
				error: `Invalid domain: "${cookie.domain}"`,
				rawData,
			});
		}

		// Проверяем необязательные поля
		if (cookie.path !== undefined && !this.isValidPath(cookie.path)) {
			errors.push({
				line: lineNumber,
				error: `Invalid path: "${cookie.path}"`,
				rawData,
			});
		}

		if (cookie.expires !== undefined && !this.isValidTimestamp(cookie.expires)) {
			errors.push({
				line: lineNumber,
				error: `Invalid expires timestamp: "${cookie.expires}"`,
				rawData,
			});
		}

		if (cookie.maxAge !== undefined && !this.isValidMaxAge(cookie.maxAge)) {
			errors.push({
				line: lineNumber,
				error: `Invalid maxAge: "${cookie.maxAge}"`,
				rawData,
			});
		}

		if (cookie.sameSite !== undefined && !this.isValidSameSite(cookie.sameSite)) {
			errors.push({
				line: lineNumber,
				error: `Invalid sameSite: "${cookie.sameSite}". Must be Strict, Lax, or None`,
				rawData,
			});
		}

		if (cookie.sameSite === 'None' && cookie.secure !== true) {
			errors.push({
				line: lineNumber,
				error: 'SameSite=None requires Secure',
				rawData,
			});
		}

		return errors;
	}

	private static isValidCookieValue(value: string): boolean {
		if (value.length > 4096) return false;

		// Value в кавычках — проверяем содержимое без кавычек (пробелы разрешены)
		if (value.length >= 2 && value.charCodeAt(0) === 0x22 && value.charCodeAt(value.length - 1) === 0x22) {
			const inner = value.slice(1, -1);
			// cookie-octet: %x21 / %x23-2B / %x2D-3A / %x3C-5B / %x5D-7E + space (0x20)
			for (let i = 0; i < inner.length; i++) {
				const c = inner.charCodeAt(i);
				if (
					c !== 0x20 &&
					c !== 0x21 &&
					!(c >= 0x23 && c <= 0x2b) &&
					!(c >= 0x2d && c <= 0x3a) &&
					!(c >= 0x3c && c <= 0x5b) &&
					!(c >= 0x5d && c <= 0x7e)
				) {
					return false;
				}
			}
			return true;
		}

		// Value без кавычек — строгая RFC проверка (без пробелов)
		return this.COOKIE_VALUE_REGEX.test(value);
	}

	private static isValidCookieName(name: string): boolean {
		return name.length > 0 && this.COOKIE_NAME_REGEX.test(name);
	}

	private static isValidDomain(domain: string): boolean {
		return this.DOMAIN_REGEX.test(domain);
	}

	private static isValidPath(path: string): boolean {
		if (typeof path !== 'string' || path.length === 0 || path.charCodeAt(0) !== 0x2f) return false;
		if (path.includes(' ') || path.includes('\t') || path.includes(';')) return false;
		for (let i = 0; i < path.length; i++) {
			const c = path.charCodeAt(i);
			if (c < 0x20 || c === 0x7f) return false;
		}
		return true;
	}

	private static isValidTimestamp(timestamp: number): boolean {
		// Любой целый timestamp, представимый JS Date (±8.64e12 мс); 0 = session cookie
		return Number.isInteger(timestamp) && Math.abs(timestamp) <= 8640000000;
	}

	private static isValidMaxAge(maxAge: number): boolean {
		return Number.isInteger(maxAge);
	}

	private static isValidSameSite(sameSite: string): boolean {
		// Используем кэшированный Set вместо создания массива каждый раз
		return this.SAMESITE_VALUES.has(sameSite);
	}
}
