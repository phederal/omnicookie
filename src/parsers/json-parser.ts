import type { CookieRaw } from '../types.ts';

export class JsonParser {
	static parse(jsonString: string): Partial<CookieRaw & { includeSubdomains: boolean }>[] | null {
		try {
			const parsed = JSON.parse(jsonString);
			const cookieArray = Array.isArray(parsed) ? parsed : [parsed];
			const results: Partial<CookieRaw>[] = [];

			for (const item of cookieArray) {
				if (!item || typeof item !== 'object') continue;
				if (!item.name || item.value === undefined || item.value === null) continue;

				// Минимальная обработка - доверяем JSON структуре
				const cookie: Partial<CookieRaw & { includeSubdomains: boolean }> = {
					name: item.name,
					value: String(item.value),
					domain: item.domain || 'localhost',
				};

				// Копируем остальные поля если есть
				if (item.path) cookie.path = item.path;
				if (typeof item.expires === 'number') cookie.expires = item.expires;
				if (typeof item.maxAge === 'number') cookie.maxAge = item.maxAge;
				if (typeof item.secure === 'boolean') cookie.secure = item.secure;
				if (typeof item.httpOnly === 'boolean') cookie.httpOnly = item.httpOnly;
				if (typeof item.partitioned === 'boolean') cookie.partitioned = item.partitioned;
				if (typeof item.includeSubdomains === 'boolean') cookie.includeSubdomains = item.includeSubdomains;
				if (item.sameSite) cookie.sameSite = item.sameSite;

				results.push(cookie);
			}

			return results.length > 0 ? results : null;
		} catch {
			return null;
		}
	}
}
