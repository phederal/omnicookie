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
							const maxAge = parseInt(attrValue, 10);
							if (!isNaN(maxAge)) cookie.maxAge = maxAge;
							break;
						case 'expires':
							// Простой парсинг - только unix timestamp
							const num = parseInt(attrValue, 10);
							if (!isNaN(num)) {
								cookie.expires = num;
							} else {
								// Пробуем Date.parse для GMT дат
								const ts = Date.parse(attrValue);
								if (!isNaN(ts)) cookie.expires = Math.floor(ts / 1000);
							}
							break;
						case 'samesite':
							if (attrValue === 'Strict' || attrValue === 'Lax' || attrValue === 'None') {
								cookie.sameSite = attrValue as 'Strict' | 'Lax' | 'None';
							}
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
