import { CookieFormat } from './types';
import type { FormatDetectionResult } from './types';

export class CookieFormatDetector {
	/**
	 * Определяет формат cookie строки
	 */
	static detect(line: string): FormatDetectionResult | null {
		const trimmed = line.trim();
		if (trimmed.length === 0) return null;

		// Быстрый путь для очевидных случаев
		if (trimmed[0] === '{' || trimmed[0] === '[') {
			return { format: CookieFormat.JSON, lines: [line] };
		}

		// Комментарии раньше fast-path с '=' и ';', иначе закомментированное станет cookie
		if (trimmed.startsWith('#')) {
			if (!trimmed.startsWith('#HttpOnly_')) return null;
		} else if (trimmed.startsWith('//')) {
			return null;
		} else if (trimmed.startsWith('/*')) {
			const closeIndex = trimmed.indexOf('*/', 2);
			if (closeIndex === -1) return null;
			const remainder = trimmed.slice(closeIndex + 2).trim();
			if (remainder.length === 0) return null;
			return this.detect(remainder);
		} else if (trimmed.startsWith('<!--')) {
			const closeIndex = trimmed.indexOf('-->', 2);
			if (closeIndex === -1) return null;
			const remainder = trimmed.slice(closeIndex + 3).trim();
			if (remainder.length === 0) return null;
			return this.detect(remainder);
		}

		// Строгая Netscape-проверка: раньше '='&&';' fast-path, иначе значение с '=' ломает детекцию
		const strictCleanLine = trimmed.startsWith('#HttpOnly_') ? trimmed.slice(10) : trimmed;
		const strictFields = this.splitFields(strictCleanLine);
		if (
			strictFields.length === 7 &&
			(strictFields[1] === 'TRUE' || strictFields[1] === 'FALSE') &&
			(strictFields[3] === 'TRUE' || strictFields[3] === 'FALSE')
		) {
			return { format: CookieFormat.NETSCAPE, lines: [line] };
		}

		// Быстрая проверка: есть = и ; - это Set-Cookie или CookieString
		if (trimmed.includes('=') && trimmed.includes(';')) {
			// Проверяем атрибуты чтобы отличить Set-Cookie от CookieString
			if (this.hasSetCookieAttributes(trimmed)) {
				return { format: CookieFormat.SET_COOKIE, lines: [line] };
			} else {
				return { format: CookieFormat.COOKIE_STRING, lines: [line] };
			}
		}

		return this.detectFallback(trimmed);
	}

	/**
	 * TypeScript fallback — основной путь детекции
	 */
	private static detectFallback(line: string): FormatDetectionResult | null {
		// Быстрое исключение комментариев
		if (this.isComment(line)) return null;

		// 1. Проверяем JSON (самый простой для определения)
		if (this.looksLikeJson(line)) {
			return {
				format: CookieFormat.JSON,
				lines: [line],
			};
		}

		// 2. Проверяем Netscape (строгая структура с 7 полями)
		if (this.looksLikeNetscape(line)) {
			return {
				format: CookieFormat.NETSCAPE,
				lines: [line],
			};
		}

		// 3. Проверяем SetCookie vs CookieString
		if (this.looksLikeSetCookie(line)) {
			// Если нет ; (только одна пара name=value) - это Set-Cookie
			if (!line.includes(';')) {
				return {
					format: CookieFormat.SET_COOKIE,
					lines: [line],
				};
			}
			
			// Если есть атрибуты Set-Cookie (Domain, Path, Expires и т.д.), то это Set-Cookie
			if (this.hasSetCookieAttributes(line)) {
				return {
					format: CookieFormat.SET_COOKIE,
					lines: [line],
				};
			}
			
			// Если нет атрибутов, но строка содержит табы (и не Netscape), 
			// считаем её Set-Cookie по умолчанию
			if (line.includes('\t')) {
				return {
					format: CookieFormat.SET_COOKIE,
					lines: [line],
				};
			}
			
			// Иначе это CookieString (просто name=value; name2=value2)
			return {
				format: CookieFormat.COOKIE_STRING,
				lines: [line],
			};
		}

		return null;
	}

	/**
	 * Проверяет является ли строка комментарием
	 */
	private static isComment(line: string): boolean {
		const firstChar = line.charCodeAt(0);

		// # комментарии (кроме #HttpOnly_)
		if (firstChar === 0x23) {
			// '#'
			return !line.startsWith('#HttpOnly_');
		}

		// // или /* комментарии
		if (firstChar === 0x2f && line.length > 1) {
			// '/'
			const secondChar = line.charCodeAt(1);
			return secondChar === 0x2f || secondChar === 0x2a; // '//' или '/*'
		}

		// HTML комментарии
		return line.startsWith('<!--');
	}

	/**
	 * Быстрая проверка на JSON-подобную структуру
	 */
	private static looksLikeJson(line: string): boolean {
		const firstChar = line.charCodeAt(0);
		const lastChar = line.charCodeAt(line.length - 1);

		return (
			(firstChar === 0x7b && lastChar === 0x7d) || // {...}
			(firstChar === 0x5b && lastChar === 0x5d) // [...]
		);
	}

	/**
	 * Проверка на Netscape формат (7 полей разделенных табами/пробелами)
	 */
	private static looksLikeNetscape(line: string): boolean {
		// Убираем #HttpOnly_ префикс если есть
		const cleanLine = line.startsWith('#HttpOnly_') ? line.slice(10) : line;

		// Считаем поля
		const fields = this.splitFields(cleanLine);

		// Netscape всегда имеет ровно 7 полей
		return fields.length === 7;
	}

	/**
	 * Проверка на SetCookie формат
	 */
	private static looksLikeSetCookie(line: string): boolean {
		// Должен содержать хотя бы один знак =
		return line.includes('=');
	}

	/**
	 * Проверяет есть ли атрибуты Set-Cookie (Domain, Path, Expires и т.д.)
	 */
	static hasSetCookieAttributes(line: string): boolean {
		const lowerLine = line.toLowerCase();
		
		// Разбиваем на части по ; и проверяем каждую часть
		const parts = lowerLine.split(';');
		for (let i = 1; i < parts.length; i++) {
			const part = parts[i]!.trim();
			// Проверяем атрибуты со значением
			if (part.startsWith('domain=')) return true;
			if (part.startsWith('path=')) return true;
			if (part.startsWith('expires=')) return true;
			if (part.startsWith('max-age=')) return true;
			if (part.startsWith('samesite=')) return true;
			// Проверяем флаги
			if (part === 'secure' || part === 'httponly') return true;
			if (part === 'partitioned') return true;
		}
		
		return false;
	}

	/**
	 * Разбивает строку на поля по пробелам/табам
	 */
	private static splitFields(line: string): string[] {
		const fields: string[] = [];
		let fieldStart = 0;
		let inField = false;

		for (let i = 0; i <= line.length; i++) {
			const char = i < line.length ? line.charCodeAt(i) : 0;
			const isWhitespace = char === 0x09 || char === 0x20; // tab или space

			if (!isWhitespace && !inField) {
				fieldStart = i;
				inField = true;
			} else if ((isWhitespace || i === line.length) && inField) {
				fields.push(line.slice(fieldStart, i));
				inField = false;
			}
		}

		return fields;
	}
}
