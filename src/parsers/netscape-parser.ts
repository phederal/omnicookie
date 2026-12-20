import type { CookieRaw } from '../types';
import { normalizeDomain } from '../utils';

export class NetscapeParser {
	static parse(line: string): Partial<CookieRaw> | null {
		// Проверка на #HttpOnly_
		let offset = 0;
		let httpOnly = false;
		if (line.charCodeAt(0) === 35 && line.charCodeAt(1) === 72) {
			// #H
			httpOnly = true;
			offset = 10; // длина "#HttpOnly_"
		}

		// Разбиваем с сохранением пустых полей (пустой value/path не сдвигает остальные):
		// табы — основной разделитель, пробелы — только fallback для строк без табов.
		// Поля сверх семи отбрасываем.
		const stripped = offset > 0 ? line.slice(offset) : line;
		const rawParts = stripped.includes('\t') ? stripped.split('\t') : stripped.split(' ');
		if (rawParts.length < 7) return null;

		const [domain, includeSubdomains, path, secure, expires, name, value] = rawParts.slice(0, 7);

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
