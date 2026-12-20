import type { CookieRaw } from '../types';
import { normalizeDomain } from '../utils';

export class NetscapeParser {
	static parse(line: string): Partial<CookieRaw> | null {
		// Быстрое разбиение по табам/пробелам
		const parts: string[] = [];
		let partStart = 0;
		let inPart = false;

		// Проверка на #HttpOnly_
		let offset = 0;
		let httpOnly = false;
		if (line.charCodeAt(0) === 35 && line.charCodeAt(1) === 72) {
			// #H
			httpOnly = true;
			offset = 10; // длина "#HttpOnly_"
		}

		// Разбираем на части
		for (let i = offset; i <= line.length; i++) {
			const char = i < line.length ? line.charCodeAt(i) : 0;
			const isDelim = char === 9 || char === 32 || i === line.length; // tab, space или конец

			if (!isDelim && !inPart) {
				partStart = i;
				inPart = true;
			} else if (isDelim && inPart) {
				parts.push(line.substring(partStart, i));
				inPart = false;
				if (parts.length === 7) break; // У нас есть все 7 полей
			}
		}

		if (parts.length !== 7) return null;

		const [domain, includeSubdomains, path, secure, expires, name, value] = parts;

		const bare = domain!.startsWith('.') ? domain!.slice(1) : domain!;

		// Создаём объект без прототипа для безопасности
		const cookie = Object.create(null) as Partial<CookieRaw>;
		cookie.domain = includeSubdomains === 'TRUE' ? '.' + normalizeDomain(bare) : normalizeDomain(domain!);
		cookie.path = path || '/';
		cookie.secure = secure === 'TRUE';
		cookie.expires = parseInt(expires!, 10) || 0;
		cookie.name = name;
		cookie.value = value;
		cookie.httpOnly = httpOnly;

		return cookie;
	}
}
