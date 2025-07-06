// tests/benchmark/cookie-factory.ts

export class CookieFactory {
	// Заготовки данных
	private static domains = [
		//
		'example.com',
		'.example.com',
		'sub.example.com',
		'api.example.com',
		'secure.example.com',
		'localhost',
		'192.168.1.1',
		'test-domain.com',
		'very-long-subdomain.with.multiple.parts.example.com',
	];

	private static paths = [
		//
		'/',
		'/api',
		'/api/v1',
		'/user/profile',
		'/admin/dashboard',
		'/very/long/path/with/many/segments',
		'/path-with-special-chars_123',
	];

	private static names = [
		//
		'sessionid',
		'auth_token',
		'user_id',
		'csrf_token',
		'preferences',
		'__Secure-ID',
		'__Host-token',
		'PHPSESSID',
		'ASP.NET_SessionId',
		'very_long_cookie_name_with_many_underscores',
	];

	private static sameSiteValues = ['Strict', 'Lax', 'None'];

	// Генерация различных типов значений
	static generateShortValue(): string {
		return Math.random().toString(36).substring(2, 15);
	}

	static generateJWT(): string {
		const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
		const payload = btoa(
			JSON.stringify({
				sub: '1234567890',
				name: 'John Doe',
				iat: Math.floor(Date.now() / 1000),
				exp: Math.floor(Date.now() / 1000) + 3600,
			}),
		);
		const signature = this.generateShortValue();
		return `${header}.${payload}.${signature}`;
	}

	static generateSerializedJSON(): string {
		const data = {
			user: 'john_doe',
			role: 'admin',
			permissions: ['read', 'write', 'delete'],
			metadata: {
				lastLogin: new Date().toISOString(),
				ip: '192.168.1.1',
				userAgent: 'Mozilla/5.0',
			},
		};
		return encodeURIComponent(JSON.stringify(data));
	}

	static generateBase64Data(): string {
		const data = 'Some binary data with special chars: !@#$%^&*()';
		return btoa(data);
	}

	static generateLongValue(length: number = 1000): string {
		const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
		let result = '';
		for (let i = 0; i < length; i++) {
			result += chars.charAt(Math.floor(Math.random() * chars.length));
		}
		return result;
	}

	// Генерация дат
	static generateExpires(): { timestamp: number; gmtString: string } {
		const future = new Date();
		future.setFullYear(future.getFullYear() + 1);
		return {
			timestamp: Math.floor(future.getTime() / 1000),
			gmtString: future.toUTCString(),
		};
	}

	static generatePastExpires(): { timestamp: number; gmtString: string } {
		const past = new Date();
		past.setFullYear(past.getFullYear() - 1);
		return {
			timestamp: Math.floor(past.getTime() / 1000),
			gmtString: past.toUTCString(),
		};
	}

	// Генерация SetCookie формата
	static generateSetCookie(
		options: {
			valueType?: 'short' | 'jwt' | 'json' | 'base64' | 'long';
			includeAllAttributes?: boolean;
			useGMTDate?: boolean;
		} = {},
	): string {
		const name = this.randomFrom(this.names);
		let value: string;

		switch (options.valueType) {
			case 'jwt':
				value = this.generateJWT();
				break;
			case 'json':
				value = this.generateSerializedJSON();
				break;
			case 'base64':
				value = this.generateBase64Data();
				break;
			case 'long':
				value = this.generateLongValue();
				break;
			default:
				value = this.generateShortValue();
		}

		let cookie = `${name}=${value}`;

		if (options.includeAllAttributes) {
			cookie += `; Domain=${this.randomFrom(this.domains)}`;
			cookie += `; Path=${this.randomFrom(this.paths)}`;

			const expires = this.generateExpires();
			cookie += options.useGMTDate ? `; Expires=${expires.gmtString}` : `; Max-Age=${expires.timestamp}`;

			if (Math.random() > 0.5) cookie += '; Secure';
			if (Math.random() > 0.5) cookie += '; HttpOnly';
			cookie += `; SameSite=${this.randomFrom(this.sameSiteValues)}`;
		}

		return cookie;
	}

	// Генерация Netscape формата
	static generateNetscape(
		options: {
			httpOnly?: boolean;
			includeSubdomains?: boolean;
			sessionCookie?: boolean;
		} = {},
	): string {
		let domain = this.randomFrom(this.domains);
		if (domain && domain.startsWith('.')) {
			domain = domain.substring(1);
		}

		const includeSubdomains = options.includeSubdomains ?? Math.random() > 0.5;
		const secure = Math.random() > 0.5;
		const expires = options.sessionCookie ? 0 : this.generateExpires().timestamp;
		const name = this.randomFrom(this.names);
		const value = this.randomFrom([this.generateShortValue(), this.generateJWT(), this.generateBase64Data()]);

		const line = `${domain}\t${includeSubdomains ? 'TRUE' : 'FALSE'}\t${this.randomFrom(this.paths)}\t${
			secure ? 'TRUE' : 'FALSE'
		}\t${expires}\t${name}\t${value}`;

		return options.httpOnly ? `#HttpOnly_${line}` : line;
	}

	// Генерация JSON формата
	static generateJSON(
		options: {
			asArray?: boolean;
			count?: number;
			includeOptionalFields?: boolean;
		} = {},
	): string {
		const generateSingleCookie = () => {
			const cookie: any = {
				name: this.randomFrom(this.names),
				value: this.randomFrom([
					this.generateShortValue(),
					this.generateJWT(),
					this.generateSerializedJSON(),
					null, // JSON поддерживает null значения
				]),
				domain: this.randomFrom(this.domains),
			};

			if (options.includeOptionalFields) {
				cookie.path = this.randomFrom(this.paths);
				cookie.expires = this.generateExpires().timestamp;
				cookie.secure = Math.random() > 0.5;
				cookie.httpOnly = Math.random() > 0.5;
				cookie.sameSite = this.randomFrom(this.sameSiteValues);
			}

			return cookie;
		};

		if (options.asArray) {
			const cookies = [];
			const count = options.count || 5;
			for (let i = 0; i < count; i++) {
				cookies.push(generateSingleCookie());
			}
			return JSON.stringify(cookies, null, 2);
		}

		return JSON.stringify(generateSingleCookie(), null, 2);
	}

	// Генерация смешанного файла
	static generateMixedFile(
		options: {
			totalLines: number;
			includeComments?: boolean;
			includeEmptyLines?: boolean;
			distribution?: {
				setCookie: number;
				netscape: number;
				json: number;
			};
		} = { totalLines: 1000 },
	): string {
		const lines: string[] = [];
		const distribution = options.distribution || {
			setCookie: 0.5,
			netscape: 0.3,
			json: 0.2,
		};

		for (let i = 0; i < options.totalLines; i++) {
			// Добавляем пустые строки
			if (options.includeEmptyLines && Math.random() < 0.1) {
				lines.push('');
				continue;
			}

			// Добавляем комментарии
			if (options.includeComments && Math.random() < 0.05) {
				lines.push('# This is a comment');
				continue;
			}

			// Генерируем cookie по распределению
			const rand = Math.random();
			if (rand < distribution.setCookie) {
				lines.push(
					this.generateSetCookie({
						valueType: this.randomFrom(['short', 'jwt', 'json', 'base64']),
						includeAllAttributes: Math.random() > 0.3,
					}),
				);
			} else if (rand < distribution.setCookie + distribution.netscape) {
				lines.push(
					this.generateNetscape({
						httpOnly: Math.random() > 0.7,
					}),
				);
			} else {
				// JSON может быть многострочным
				if (Math.random() > 0.5) {
					lines.push(
						this.generateJSON({
							asArray: Math.random() > 0.5,
							count: Math.floor(Math.random() * 10) + 1,
						}),
					);
				} else {
					// Однострочный JSON
					const json = this.generateJSON();
					lines.push(json.replace(/\n/g, '').replace(/\s+/g, ' '));
				}
			}
		}

		return lines.join('\n');
	}

	// Утилиты
	private static randomFrom<T>(array: T[]): T | undefined {
		return array.length > 0 ? array[Math.floor(Math.random() * array.length)] : undefined;
	}

	// Генерация экстремальных случаев для стресс-тестов
	static generateStressTestData(): {
		veryLongValue: string;
		deeplyNestedJSON: string;
		hugeJSONArray: string;
		malformedData: string;
		unicodeHeavy: string;
	} {
		return {
			// Очень длинное значение (близко к лимиту 4096)
			veryLongValue: `extreme_cookie=${this.generateLongValue(4000)}; Domain=example.com`,

			// Глубоко вложенный JSON
			deeplyNestedJSON: JSON.stringify({
				level1: {
					level2: {
						level3: {
							level4: {
								level5: {
									name: 'deep_cookie',
									value: 'nested_value',
									domain: 'example.com',
								},
							},
						},
					},
				},
			}),

			// Огромный JSON массив
			hugeJSONArray: JSON.stringify(
				Array(1000)
					.fill(null)
					.map((_, i) => ({
						name: `cookie_${i}`,
						value: this.generateShortValue(),
						domain: 'example.com',
					})),
			),

			// Некорректные данные
			malformedData: ['broken=cookie; Domain=', '=no_name; Path=/', 'name_only', 'multiple===equals===signs', 'special!@#$%^&*()chars=value'].join('\n'),

			// Unicode-heavy
			unicodeHeavy: [
				'emoji_cookie=🍪🎉🔥; Domain=example.com',
				'russian=привет_мир; Domain=example.рф',
				'chinese=你好世界; Domain=example.cn',
				'arabic=مرحبا; Domain=example.sa',
				'mixed=hello_世界_🌍; Domain=example.com',
			].join('\n'),
		};
	}
}
