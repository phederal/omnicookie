import type { CookieRaw } from '../types.ts';
import { normalizeDomain } from '../utils';

export class JsonParser {
	static parse(jsonString: string): Partial<CookieRaw & { includeSubdomains: boolean }>[] | null {
		try {
			const parsed = JSON.parse(jsonString);
			const cookieArray = Array.isArray(parsed) ? parsed : [parsed];
			const results: Partial<CookieRaw>[] = [];

			for (const item of cookieArray) {
				if (!item || typeof item !== 'object') continue;
				if (!item.name || item.value === undefined || item.value === null) continue;

				// Минимальная обработка - доверяем JSON структуре (без прототипа для безопасности)
				const cookie = Object.create(null) as Partial<CookieRaw & { includeSubdomains: boolean }>;
				cookie.name = item.name;
				cookie.value = String(item.value);
				if (typeof item.domain === 'string') {
					if (item.domain.trim()) cookie.domain = normalizeDomain(item.domain);
				} else {
					cookie.domain = item.domain;
				}

				// Копируем остальные поля если есть
				if (typeof item.path === 'string' && item.path.length > 0 && item.path.charCodeAt(0) === 0x2f) cookie.path = item.path;
				if (typeof item.expires === 'number') cookie.expires = item.expires;
				else if (typeof item.expires === 'string') {
					const ts = Date.parse(item.expires);
					if (!Number.isNaN(ts)) cookie.expires = Math.floor(ts / 1000);
				}
				if (typeof item.maxAge === 'number') cookie.maxAge = item.maxAge;
				if (typeof item.secure === 'boolean') cookie.secure = item.secure;
				if (typeof item.httpOnly === 'boolean') cookie.httpOnly = item.httpOnly;
				if (typeof item.partitioned === 'boolean') cookie.partitioned = item.partitioned;
				if (typeof item.includeSubdomains === 'boolean') cookie.includeSubdomains = item.includeSubdomains;
				if (typeof item.sameSite === 'string') {
					const lower = item.sameSite.trim().toLowerCase();
					if (lower === 'strict') cookie.sameSite = 'Strict';
					else if (lower === 'lax') cookie.sameSite = 'Lax';
					else if (lower === 'none') cookie.sameSite = 'None';
				}

				results.push(cookie);
			}

			return results.length > 0 ? results : null;
		} catch {
			return null;
		}
	}
}
