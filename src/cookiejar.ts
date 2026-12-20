import { Cookie } from './cookie';

export class CookieJar {
	private _cookies: Cookie[];

	constructor(cookies?: Cookie[] | Cookie | CookieJar | CookieJar[]) {
		this._cookies = [];

		if (cookies === undefined) {
			return;
		}

		if (Array.isArray(cookies)) {
			for (const cookie of cookies as unknown[]) {
				if (cookie instanceof Cookie) {
					this.add(cookie);
				} else if (cookie instanceof CookieJar) {
					cookie.cookies.forEach((c) => this.add(c));
				} else {
					throw new TypeError('CookieJar constructor expects a Cookie, CookieJar, or an array of Cookie and CookieJar instances, or no argument');
				}
			}
			return;
		}

		if (cookies instanceof CookieJar) {
			cookies.cookies.forEach((cookie) => this.add(cookie));
			return;
		}

		if (cookies instanceof Cookie) {
			this.add(cookies);
			return;
		}

		throw new TypeError('CookieJar constructor expects a Cookie, CookieJar, or an array of Cookie and CookieJar instances, or no argument');
	}

	get cookies() {
		return this._cookies.slice(0);
	}

	private static domainsEqual(a?: string, b?: string): boolean {
		if (a === undefined || b === undefined) return a === b;
		return a.toLowerCase() === b.toLowerCase();
	}

	add(cookie: Cookie | string): void {
		if (typeof cookie == 'string') {
			cookie = Cookie.parse(cookie);
		}

		let cookieObj: Cookie = cookie;

		// If this matches an existing cookie by name, domain and path (RFC 6265 identity), delete that old one
		let matchingCookie = this._cookies.findIndex((c) => c.name == cookieObj.name && CookieJar.domainsEqual(c.domain, cookieObj.domain) && (c.path || '/') == (cookieObj.path || '/'));
		if (matchingCookie != -1) {
			this._cookies.splice(matchingCookie, 1);
		}

		this._cookies.push(cookie);
	}

	remove(cookieName: string, domain?: string, path?: string): boolean {
		let matchingCookie = this._cookies.findIndex((c) => c.name == cookieName && CookieJar.domainsEqual(c.domain, domain) && (path === undefined || (c.path || '/') == (path || '/')));
		if (matchingCookie != -1) {
			this._cookies.splice(matchingCookie, 1);
			return true;
		}

		return false;
	}

	/**
	 * Convert all cookies to Cookie header format (name=value; name2=value2)
	 */
	toCookieString(): string {
		return this._cookies.map((c) => c.toCookieString()).join('; ');
	}

	/**
	 * Convert all cookies to Netscape format (one per line)
	 */
	toNetscape(): string {
		return this._cookies.map((c) => c.toNetscape()).join('\n');
	}

	/**
	 * Get all cookies as Set-Cookie header strings
	 */
	toSetCookie(): string[] {
		return this._cookies.map((c) => c.toSetCookie());
	}

	/**
	 * Convert all cookies to array of plain objects
	 */
	toJSON(): ReturnType<Cookie['toJSON']>[] {
		return this._cookies.map((c) => c.toJSON());
	}

	/**
	 * Remove all expired cookies
	 */
	removeExpired(): void {
		this._cookies = this._cookies.filter((c) => !c.isExpired());
	}

	/**
	 * Clear all cookies
	 */
	clear(): void {
		this._cookies = [];
	}

	stringify(): string {
		return JSON.stringify(this._cookies.map((c: Cookie) => c.stringify()));
	}

	static parse(stringifiedJar: string): CookieJar {
		let jar = new CookieJar();
		const parsed = JSON.parse(stringifiedJar);
		
		if (Array.isArray(parsed)) {
			// Массив JSON-объектов или строк
			parsed
				.map((item: unknown) => {
					try {
						if (typeof item === 'string') {
							// Проверяем похожа ли строка на JSON (используем charCodeAt для производительности)
							const code = item.charCodeAt(0);
							if (code === 0x7b /* { */ || code === 0x5b /* [ */) {
								// Пытаемся распарсить как JSON
								try {
									const obj = JSON.parse(item);
									return new Cookie(obj);
								} catch {
									// Не валидный JSON, пробуем как Set-Cookie строку
									return new Cookie(item);
								}
							} else {
								// Не похоже на JSON, пробуем как Set-Cookie строку
								return new Cookie(item);
							}
						} else if (typeof item === 'object' && item !== null) {
							return new Cookie(item);
						}
						return null;
					} catch {
						return null;
					}
				})
				.filter((v: Cookie | null): v is Cookie => v !== null)
				.forEach((cookie: Cookie) => jar.add(cookie));
		} else if (typeof parsed === 'object' && parsed !== null) {
			// Один JSON-объект
			try {
				const cookie = new Cookie(parsed);
				jar.add(cookie);
			} catch {
				// Игнорируем невалидные
			}
		}

		return jar;
	}
}
