import type { CookieRaw } from '../types';
import { normalizeDomain } from '../utils';

export class SetCookieParser {
	static parse(line: string): Partial<CookieRaw> | Partial<CookieRaw>[] | null {
		// Быстрый путь: нет запятой — одна cookie
		if (line.indexOf(',') === -1) return SetCookieParser.parseLine(line);

		const parts = SetCookieParser.splitCookiesString(line);
		if (parts.length === 0) return null;
		if (parts.length === 1) return SetCookieParser.parseLine(parts[0]!);

		const result: Partial<CookieRaw>[] = [];
		for (let i = 0; i < parts.length; i++) {
			const cookie = SetCookieParser.parseLine(parts[i]!);
			if (cookie) result.push(cookie);
		}
		return result.length > 0 ? result : null;
	}

	private static parseLine(line: string): Partial<CookieRaw> | null {
		const len = line.length;
		if (len < 3) return null;

		// Находим первый = без trim
		let nameStart = 0;
		while (nameStart < len && (line.charCodeAt(nameStart) === 32 || line.charCodeAt(nameStart) === 9)) nameStart++;

		let eqPos = line.indexOf('=', nameStart);
		if (eqPos === -1) return null;
		const firstSemi = line.indexOf(';', nameStart);
		if (firstSemi !== -1 && eqPos > firstSemi) return null;

		// Извлекаем name
		let nameEnd = eqPos;
		while (nameEnd > nameStart && (line.charCodeAt(nameEnd - 1) === 32 || line.charCodeAt(nameEnd - 1) === 9)) nameEnd--;

		if (nameEnd <= nameStart) return null;
		const name = line.substring(nameStart, nameEnd);

		// Находим конец value
		let valueStart = eqPos + 1;
		let valueEnd = line.indexOf(';', valueStart);
		if (valueEnd === -1) valueEnd = len;

		// Trim value
		while (valueStart < valueEnd && (line.charCodeAt(valueStart) === 32 || line.charCodeAt(valueStart) === 9)) valueStart++;
		while (valueEnd > valueStart && (line.charCodeAt(valueEnd - 1) === 32 || line.charCodeAt(valueEnd - 1) === 9)) valueEnd--;

		// Базовый cookie объект (без прототипа для безопасности)
		const cookie = Object.create(null) as Partial<CookieRaw>;
		cookie.name = name;
		cookie.value = line.substring(valueStart, valueEnd);

		// Быстрый парсинг атрибутов если есть
		if (valueEnd < len) {
			let pos = valueEnd + 1;

			while (pos < len) {
				// Пропускаем пробелы и ;
				while (pos < len && (line.charCodeAt(pos) === 32 || line.charCodeAt(pos) === 59 || line.charCodeAt(pos) === 9)) pos++;
				if (pos >= len) break;

				// Находим конец атрибута
				let attrEnd = line.indexOf(';', pos);
				if (attrEnd === -1) attrEnd = len;

				// Проверяем на =
				let eqIdx = line.indexOf('=', pos);

				if (eqIdx === -1 || eqIdx >= attrEnd) {
					// Флаг атрибут
					const flag = line.substring(pos, attrEnd).trim().toLowerCase();
					if (flag === 'secure') cookie.secure = true;
					else if (flag === 'httponly') cookie.httpOnly = true;
					else if (flag === 'partitioned') cookie.partitioned = true;
				} else {
					// Атрибут со значением
					const attrName = line.substring(pos, eqIdx).trim().toLowerCase();
					const attrValue = line.substring(eqIdx + 1, attrEnd).trim();

					switch (attrName) {
						case 'domain':
							if (attrValue) cookie.domain = normalizeDomain(attrValue);
							break;
						case 'path':
							if (attrValue && attrValue.charCodeAt(0) === 0x2f) cookie.path = attrValue;
							break;
						case 'max-age':
							if (/^-?\d+$/.test(attrValue)) cookie.maxAge = parseInt(attrValue, 10);
							break;
						case 'expires': {
							// Bare unix timestamp — pinned library extension (full match only)
							if (/^-?\d+$/.test(attrValue)) {
								cookie.expires = parseInt(attrValue, 10);
								break;
							}
							// RFC 6265 §5.1.1 cookie-date token algorithm
							const tokens = attrValue.split(/[^0-9A-Za-z:]+/).filter(Boolean);
							const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
							let day: number | undefined;
							let monthIdx: number | undefined;
							let year: number | undefined;
							let hour: number | undefined;
							let minute: number | undefined;
							let second: number | undefined;
							let invalid = false;
							for (const token of tokens) {
								const timeMatch = /^\d{1,2}:\d{1,2}:\d{1,2}$/.exec(token);
								if (hour === undefined && timeMatch) {
									const parts = timeMatch[0].split(':');
									hour = parseInt(parts[0]!, 10);
									minute = parseInt(parts[1]!, 10);
									second = parseInt(parts[2]!, 10);
									if (hour > 23 || minute > 59 || second > 59) {
										invalid = true;
										break;
									}
								} else if (day === undefined && /^\d{1,2}$/.test(token)) {
									day = parseInt(token, 10);
								} else if (monthIdx === undefined && monthNames.indexOf(token.substring(0, 3).toLowerCase()) !== -1) {
									monthIdx = monthNames.indexOf(token.substring(0, 3).toLowerCase());
								} else if (year === undefined && /^\d{2,4}$/.test(token)) {
									let y = parseInt(token, 10);
									if (y >= 70 && y <= 99) y += 1900;
									else if (y < 70) y += 2000;
									year = y;
								}
							}
							if (invalid || day === undefined || monthIdx === undefined || year === undefined || hour === undefined || minute === undefined || second === undefined) {
								break;
							}
							if (day < 1 || day > 31) break;
							const date = new Date(Date.UTC(year, monthIdx, day, hour, minute, second));
							if (
								isNaN(date.getTime()) ||
								date.getUTCFullYear() !== year ||
								date.getUTCMonth() !== monthIdx ||
								date.getUTCDate() !== day ||
								date.getUTCHours() !== hour ||
								date.getUTCMinutes() !== minute ||
								date.getUTCSeconds() !== second
							) {
								break;
							}
							cookie.expires = Math.floor(date.getTime() / 1000);
							break;
						}
						case 'samesite':
							if (attrValue.toLowerCase() === 'strict') cookie.sameSite = 'Strict';
							else if (attrValue.toLowerCase() === 'lax') cookie.sameSite = 'Lax';
							else if (attrValue.toLowerCase() === 'none') cookie.sameSite = 'None';
							break;
						case 'secure':
							cookie.secure = true;
							break;
						case 'httponly':
							cookie.httpOnly = true;
							break;
						case 'partitioned':
							cookie.partitioned = true;
							break;
					}
				}

				pos = attrEnd;
			}
		}

		return cookie;
	}

	/**
	 * Разделяет строку с множественными cookies через запятые
	 *
	 * Проблема: Set-Cookie заголовки часто приходят как несколько cookies
	 * в одной строке, разделённых запятыми. Но запятые могут быть и внутри
	 * значения Expires (например "Wed, 01 Jan 2025 00:00:00 GMT").
	 *
	 * Алгоритм: ищем запятую, после которой идёт валидное имя cookie (не ; и не =)
	 */
	static splitCookiesString(cookiesString: string): string[] {
		const len = cookiesString.length;
		if (len === 0) return [];

		const result: string[] = [];
		let pos = 0;
		let start = 0;
		let lastComma = -1;

		while (pos < len) {
			const ch = cookiesString.charCodeAt(pos);

			if (ch === 44) {
				// ','
				lastComma = pos;
				pos++;

				while (pos < len && (cookiesString.charCodeAt(pos) === 32 || cookiesString.charCodeAt(pos) === 9)) pos++;

				let foundEquals = false;
				let scanPos = pos;
				while (scanPos < len) {
					const c = cookiesString.charCodeAt(scanPos);
					if (c === 61) {
						foundEquals = true;
						break;
					}
					if (c === 59 || c === 44) break;
					scanPos++;
				}

				if (foundEquals && pos < len) {
					let splitEnd = lastComma;
					while (splitEnd > start && (cookiesString.charCodeAt(splitEnd - 1) === 32 || cookiesString.charCodeAt(splitEnd - 1) === 9)) splitEnd--;
					result.push(cookiesString.substring(start, splitEnd));
					start = pos;
				} else {
					pos = lastComma + 1;
				}
			} else {
				pos++;
			}
		}

		if (start < len) result.push(cookiesString.substring(start));

		return result;
	}
}
