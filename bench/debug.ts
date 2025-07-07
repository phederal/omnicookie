import { CookieFormatDetector } from '../src';

const ITERATIONS = 1000;
const MULTIPLIER = 100;

// ==================== ГЕНЕРАТОРЫ РЕАЛИСТИЧНЫХ ДАННЫХ ====================

const generateJWT = (claims?: any) => {
	const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
	const defaultClaims = {
		sub: '1234567890',
		name: 'John Doe',
		iat: Math.floor(Date.now() / 1000),
		exp: Math.floor(Date.now() / 1000) + 3600,
		roles: ['admin', 'user'],
		permissions: { read: true, write: true, delete: false },
	};
	const payload = btoa(JSON.stringify({ ...defaultClaims, ...claims }));
	const signature = 'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
	return `${header}.${payload}.${signature}`;
};

const generateOAuth2Token = () => {
	const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
	let token = '';
	for (let i = 0; i < 43; i++) {
		token += chars.charAt(Math.floor(Math.random() * chars.length));
	}
	return token;
};

const generateSessionId = (type: 'php' | 'java' | 'dotnet' | 'ruby' | 'python') => {
	const generators = {
		php: () =>
			Array(26)
				.fill(0)
				.map(() => Math.random().toString(36).charAt(2))
				.join(''),
		java: () =>
			Array(32)
				.fill(0)
				.map(() => Math.floor(Math.random() * 16).toString(16))
				.join('')
				.toUpperCase(),
		dotnet: () =>
			`${Array(24)
				.fill(0)
				.map(() => Math.random().toString(36).charAt(2))
				.join('')}`,
		ruby: () =>
			`_session_id=${Array(32)
				.fill(0)
				.map(() => Math.floor(Math.random() * 16).toString(16))
				.join('')}`,
		python: () =>
			Array(32)
				.fill(0)
				.map(() => Math.floor(Math.random() * 16).toString(16))
				.join(''),
	};
	return generators[type]();
};

const generateUUID = () => {
	return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
		const r = (Math.random() * 16) | 0;
		const v = c === 'x' ? r : (r & 0x3) | 0x8;
		return v.toString(16);
	});
};

const generateBase64Data = (data: any) => btoa(JSON.stringify(data));
const generateUrlEncoded = (data: any) => encodeURIComponent(JSON.stringify(data));

// ==================== АНАЛИТИКА И ТРЕКЕРЫ ====================

const analyticsTrackers = {
	// Google Analytics
	googleAnalytics: () => ({
		_ga: `GA1.2.${Math.floor(Math.random() * 1000000000)}.${Math.floor(Date.now() / 1000)}`,
		_gid: `GA1.2.${Math.floor(Math.random() * 1000000000)}.${Math.floor(Date.now() / 1000)}`,
		_gat_gtag: '1',
		_ga_XXXXXXXXXX: `GS1.1.${Math.floor(Date.now() / 1000)}.1.1.${Math.floor(Date.now() / 1000)}.0.0.0`,
	}),

	// Facebook Pixel
	facebookPixel: () => ({
		_fbp: `fb.1.${Date.now()}.${Math.floor(Math.random() * 2000000000)}`,
		_fbc: `fb.1.${Date.now()}.IwAR${generateOAuth2Token().substring(0, 20)}`,
	}),

	// Yandex Metrika
	yandexMetrika: () => ({
		_ym_uid: `${Date.now()}${Math.floor(Math.random() * 1000000)}`,
		_ym_d: Date.now().toString(),
		_ym_isad: '2',
		yandexuid: Math.floor(Math.random() * 10000000000).toString(),
	}),

	// Adobe Analytics
	adobeAnalytics: () => ({
		s_cc: 'true',
		s_sq: `%5B%5BB%5D%5D`,
		AMCV_XXXXXXXXXXXXXXXXXXXXXXXX: `${Math.floor(Math.random() * 1000000000)}|MCIDTS|${Math.floor(Date.now() / 1000)}`,
		AMCVS_XXXXXXXXXXXXXXXXXXXXXXXX: 'MCIDTS|' + Math.floor(Date.now() / 1000),
	}),

	// Hotjar
	hotjar: () => ({
		_hjSessionUser: Math.floor(Math.random() * 1000000000).toString(),
		_hjid: generateUUID(),
		_hjFirstSeen: '1',
		_hjAbsoluteSessionInProgress: '0',
	}),

	// Mixpanel
	mixpanel: () => ({
		mp_: generateBase64Data({
			distinct_id: generateUUID(),
			$device_id: generateUUID(),
			$initial_referrer: '$direct',
			$initial_referring_domain: '$direct',
		}),
	}),
};

// ==================== E-COMMERCE COOKIES ====================

const ecommerceCookies = {
	// Shopify
	shopify: () => ({
		_shopify_s: generateUUID(),
		_shopify_y: generateUUID(),
		_shopify_fs: new Date().toISOString(),
		cart: generateBase64Data({ items: [], currency: 'USD', total: 0 }),
		secure_customer_sig: '',
	}),

	// WooCommerce
	woocommerce: () => ({
		woocommerce_cart_hash: Array(32)
			.fill(0)
			.map(() => Math.floor(Math.random() * 16).toString(16))
			.join(''),
		woocommerce_items_in_cart: '1',
		wp_woocommerce_session: `${Math.floor(Math.random() * 1000000)}||${Math.floor(Date.now() / 1000) + 172800}||${Math.floor(Date.now() / 1000)}||${Array(
			32,
		)
			.fill(0)
			.map(() => Math.floor(Math.random() * 16).toString(16))
			.join('')}`,
	}),

	// Amazon
	amazon: () => ({
		'session-id': `${Math.floor(Math.random() * 1000)}-${Math.floor(Math.random() * 10000000)}-${Math.floor(Math.random() * 10000000)}`,
		'session-id-time': `${Math.floor(Date.now() / 1000) + 2592000}l`,
		ubid: `${Math.floor(Math.random() * 1000)}-${Math.floor(Math.random() * 10000000)}-${Math.floor(Math.random() * 10000000)}`,
		'x-wl-uid': `1.${generateBase64Data({ id: Math.floor(Math.random() * 1000000) })}.${Date.now()}.${Math.floor(Math.random() * 1000)}`,
	}),
};

// ==================== ТЕСТОВЫЕ СЛУЧАИ ====================

const testCases = [
	// ==================== JSON ФОРМАТЫ ====================

	// === Простые JSON объекты ===
	'{"name":"test","value":"123","domain":"example.com"}',
	'{"name":"sessionid","value":"abc123","domain":".example.com","path":"/","expires":1234567890,"secure":true,"httpOnly":true}',

	// === JSON с JWT токенами различных провайдеров ===
	`{"name":"auth0_token","value":"${generateJWT({ iss: 'https://auth0.com/', aud: 'api.example.com' })}","domain":"api.example.com","secure":true}`,
	`{"name":"okta_token","value":"${generateJWT({ iss: 'https://dev-xxxxx.okta.com', scp: ['openid', 'profile', 'email'] })}","domain":".example.com"}`,
	`{"name":"keycloak_token","value":"${generateJWT({ iss: 'https://keycloak.example.com/auth/realms/master' })}","domain":"secure.example.com"}`,
	`{"name":"firebase_token","value":"${generateJWT({ iss: 'https://securetoken.google.com/project-id' })}","domain":"app.example.com"}`,

	// === JSON с OAuth2 токенами ===
	`{"name":"access_token","value":"${generateOAuth2Token()}","domain":"api.example.com","secure":true,"sameSite":"None"}`,
	`{"name":"refresh_token","value":"${generateOAuth2Token()}_refresh","domain":".example.com","httpOnly":true,"path":"/auth"}`,

	// === JSON с аналитическими трекерами ===
	...Object.entries(analyticsTrackers.googleAnalytics()).map(([name, value]) => `{"name":"${name}","value":"${value}","domain":".example.com","path":"/"}`),
	...Object.entries(analyticsTrackers.facebookPixel()).map(
		([name, value]) => `{"name":"${name}","value":"${value}","domain":".example.com","sameSite":"Lax"}`,
	),

	// === Многострочные JSON с комплексными данными ===
	`{
		"name": "user_session",
		"value": "${generateBase64Data({
			user: { id: 123, email: 'user@example.com', roles: ['admin'] },
			session: { created: Date.now(), expires: Date.now() + 3600000 },
			preferences: { theme: 'dark', language: 'en', timezone: 'UTC' },
		})}",
		"domain": "app.example.com",
		"path": "/",
		"secure": true,
		"httpOnly": true,
		"sameSite": "Strict"
	}`,

	// === JSON массивы с e-commerce данными ===
	`[
		${Object.entries(ecommerceCookies.shopify())
			.map(([name, value]) => `{"name":"${name}","value":"${value}","domain":".myshop.com"}`)
			.join(',\n\t\t')}
	]`,

	// === JSON с сериализованными сложными структурами ===
	`{"name":"cart_data","value":"${generateBase64Data({
		items: [
			{ id: 'SKU123', name: 'Product 1', price: 99.99, qty: 2 },
			{ id: 'SKU456', name: 'Product 2', price: 49.99, qty: 1 },
		],
		shipping: { method: 'express', cost: 15.0 },
		discounts: [{ code: 'SAVE10', amount: 10 }],
		total: 154.98,
	})}","domain":"shop.example.com"}`,

	// === JSON с GraphQL запросами в значении ===
	`{"name":"last_query","value":"${generateBase64Data({
		query: 'query GetUser($id: ID!) { user(id: $id) { name email roles } }',
		variables: { id: '123' },
		operationName: 'GetUser',
	})}","domain":"graphql.example.com"}`,

	// === JSON с WebSocket данными ===
	`{"name":"ws_session","value":"${generateBase64Data({
		wsUrl: 'wss://realtime.example.com/socket',
		clientId: generateUUID(),
		channels: ['user:123', 'notifications', 'updates'],
		lastPing: Date.now(),
	})}","domain":"realtime.example.com"}`,

	// ==================== NETSCAPE ФОРМАТЫ ====================

	// === Netscape с сессиями различных фреймворков ===
	`example.com\tTRUE\t/\tFALSE\t0\tPHPSESSID\t${generateSessionId('php')}`,
	`example.com\tTRUE\t/\tTRUE\t0\tJSESSIONID\t${generateSessionId('java')}`,
	`example.com\tTRUE\t/\tTRUE\t0\tASP.NET_SessionId\t${generateSessionId('dotnet')}`,
	`example.com\tTRUE\t/\tFALSE\t0\t_rails_session\t${generateSessionId('ruby')}`,

	// === Netscape с аналитикой ===
	`.google-analytics.com\tTRUE\t/\tFALSE\t${Math.floor(Date.now() / 1000) + 63072000}\t_ga\t${analyticsTrackers.googleAnalytics()._ga}`,
	`.facebook.com\tTRUE\t/\tTRUE\t${Math.floor(Date.now() / 1000) + 7776000}\t_fbp\t${analyticsTrackers.facebookPixel()._fbp}`,

	// === Netscape с OAuth токенами ===
	`oauth.provider.com\tTRUE\t/\tTRUE\t${Math.floor(Date.now() / 1000) + 3600}\taccess_token\t${generateOAuth2Token()}`,
	`api.service.com\tTRUE\t/v2\tTRUE\t0\tBearer\t${generateJWT()}`,

	// === HttpOnly Netscape с критическими данными ===
	`#HttpOnly_secure.bank.com\tTRUE\t/\tTRUE\t0\tsession_token\t${generateUUID()}`,
	`#HttpOnly_admin.panel.com\tTRUE\t/admin\tTRUE\t${Math.floor(Date.now() / 1000) + 1800}\tadmin_auth\t${generateJWT({ role: 'superadmin' })}`,

	// ==================== SET-COOKIE ФОРМАТЫ ====================

	// === SetCookie с различными типами токенов ===
	`auth_token=${generateJWT()}; Domain=api.example.com; Path=/; Secure; HttpOnly; SameSite=Strict`,
	`csrf_token=${generateUUID()}; Domain=example.com; Path=/; SameSite=Strict`,
	`api_key=${generateOAuth2Token()}; Domain=.example.com; Path=/api; Secure; HttpOnly`,

	// === SetCookie с аналитикой Google ===
	`_ga=${analyticsTrackers.googleAnalytics()._ga}; Domain=.example.com; Path=/; Expires=${new Date(Date.now() + 63072000000).toUTCString()}`,
	`_gid=${analyticsTrackers.googleAnalytics()._gid}; Domain=.example.com; Path=/; Expires=${new Date(Date.now() + 86400000).toUTCString()}`,
	`_gat_gtag_UA_XXXXXXXXX_1=1; Domain=.example.com; Path=/; Expires=${new Date(Date.now() + 60000).toUTCString()}`,

	// === SetCookie с Facebook Pixel ===
	`_fbp=${analyticsTrackers.facebookPixel()._fbp}; Domain=.example.com; Path=/; Expires=${new Date(Date.now() + 7776000000).toUTCString()}; SameSite=Lax`,

	// === SetCookie с Yandex Metrika ===
	`_ym_uid=${analyticsTrackers.yandexMetrika()._ym_uid}; Domain=.example.ru; Path=/; Expires=${new Date(Date.now() + 31536000000).toUTCString()}`,
	`_ym_d=${analyticsTrackers.yandexMetrika()._ym_d}; Domain=.example.ru; Path=/; Expires=${new Date(Date.now() + 31536000000).toUTCString()}`,

	// === SetCookie для A/B тестирования ===
	`optimizely_user_id=${generateUUID()}; Domain=.example.com; Path=/; Expires=${new Date(Date.now() + 315360000000).toUTCString()}`,
	`ab_test_group=variant_b; Domain=.example.com; Path=/; Max-Age=2592000`,
	`experiment_${Math.floor(Math.random() * 1000)}=treatment; Domain=.example.com; Path=/`,

	// === SetCookie с e-commerce данными ===
	`cart_id=${generateUUID()}; Domain=shop.example.com; Path=/; Secure; SameSite=Lax`,
	`recently_viewed=${generateBase64Data([123, 456, 789])}; Domain=.shop.example.com; Path=/; Max-Age=604800`,
	`checkout_session=${generateSessionId('php')}; Domain=checkout.example.com; Path=/; Secure; HttpOnly; SameSite=Strict`,

	// === SetCookie с геолокацией и персонализацией ===
	`user_country=US; Domain=.example.com; Path=/; Max-Age=86400`,
	`user_language=en-US; Domain=.example.com; Path=/; Max-Age=31536000`,
	`timezone=America/New_York; Domain=.example.com; Path=/`,
	`currency=USD; Domain=.shop.example.com; Path=/; Max-Age=2592000`,

	// === SetCookie с feature flags ===
	`features=${generateBase64Data({
		darkMode: true,
		betaFeatures: ['newUI', 'advancedSearch'],
		experiments: { checkout: 'v2', homepage: 'control' },
	})}; Domain=.example.com; Path=/; Max-Age=604800`,

	// === SetCookie с безопасностью и CORS ===
	`__Secure-ID=${generateUUID()}; Domain=example.com; Path=/; Secure; HttpOnly; SameSite=Strict`,
	`__Host-session=${generateSessionId('java')}; Path=/; Secure; HttpOnly; SameSite=Lax`,
	`XSRF-TOKEN=${generateUUID()}; Domain=api.example.com; Path=/; SameSite=Strict`,

	// === Реальные примеры из популярных сервисов ===

	// Cloudflare
	`__cf_bm=${generateBase64Data({ ip: '1.1.1.1', timestamp: Date.now() })}; Domain=.cloudflare.com; Path=/; Expires=${new Date(
		Date.now() + 1800000,
	).toUTCString()}; HttpOnly; Secure; SameSite=None`,
	`cf_clearance=${generateUUID()}-${Date.now()}-0-${generateBase64Data({ validated: true })}; Domain=.example.com; Path=/; HttpOnly; Secure`,

	// AWS
	`aws-waf-token=${generateUUID()}:${Math.floor(Math.random() * 1000)}:${generateBase64Data({
		region: 'us-east-1',
	})}; Domain=.amazonaws.com; Path=/; Secure; HttpOnly`,
	`AWSALB=${generateBase64Data({ server: 'us-east-1a', port: 443 })}; Domain=.example.com; Path=/; Secure; HttpOnly`,
	`AWSALBCORS=${generateBase64Data({ server: 'us-east-1a', port: 443 })}; Domain=.example.com; Path=/; Secure; HttpOnly; SameSite=None`,

	// Stripe
	`__stripe_mid=${generateUUID()}; Domain=.stripe.com; Path=/; Expires=${new Date(Date.now() + 31536000000).toUTCString()}; Secure; SameSite=Strict`,
	`__stripe_sid=${generateUUID()}; Domain=.stripe.com; Path=/; Expires=${new Date(Date.now() + 1800000).toUTCString()}; Secure; SameSite=Strict`,

	// GitHub
	`_gh_sess=${generateBase64Data({ user_id: 123, login: 'octocat' })}; Domain=github.com; Path=/; Secure; HttpOnly; SameSite=Lax`,
	`logged_in=yes; Domain=.github.com; Path=/; Secure; HttpOnly; SameSite=Lax`,
	`dotcom_user=octocat; Domain=.github.com; Path=/; Secure; HttpOnly; SameSite=Lax`,

	// ==================== EDGE CASES И СПЕЦИАЛЬНЫЕ ФОРМАТЫ ====================

	// Экстремально длинные значения
	`extreme_jwt=${generateJWT({ data: 'x'.repeat(1000) })}; Domain=example.com`,
	`huge_data=${generateBase64Data({
		array: Array(100)
			.fill(0)
			.map((_, i) => ({ id: i, data: 'x'.repeat(100) })),
	})}; Domain=example.com`,

	// Вложенные и экранированные структуры
	`nested_json={"level1":{"level2":{"level3":"${btoa(JSON.stringify({ deep: true }))}"}}}; Domain=example.com`,
	`escaped_hell="${'\\'.repeat(10)}\"${'\\"'.repeat(5)}\\\""; Domain=example.com`,

	// Международные домены и значения
	'cookie_name=значение; Domain=.сайт.рф',
	'用户标识=你好世界; Domain=.例子.中国',
	'معرف_المستخدم=مرحبا; Domain=.مثال.السعودية',
	'🍪=🎉; Domain=emoji.wtf',

	// Различные timestamp форматы
	`timestamp_unix=${Math.floor(Date.now() / 1000)}; Domain=example.com`,
	`timestamp_iso=${new Date().toISOString()}; Domain=example.com`,
	`timestamp_rfc=${new Date().toUTCString()}; Domain=example.com`,

	// Пустые строки и граничные значения
	'',
	' ',
	'\t',
	'=',
	'a=',
	'=b',

	// Все виды комментариев
	'# Netscape HTTP Cookie File',
	'// Single line comment',
	'/* Block comment */',
	'<!-- HTML comment -->',
	'-- SQL comment',
	'REM DOS comment',

	// Инъекции и вредоносные попытки (для проверки безопасности парсера)
	'xss=<img src=x onerror=alert(1)>; Domain=evil.com',
	"sql='; DROP TABLE users; --; Domain=evil.com",
	'path_traversal=../../../etc/passwd; Domain=evil.com',
	'crlf=value\r\nSet-Cookie: injected=true; Domain=evil.com',
];

// ==================== БЕНЧМАРК С ДЕТАЛЬНОЙ ТАБЛИЦЕЙ ====================

interface BenchmarkResult {
	name: string;
	iterations: number;
	totalTime: number;
	avgTime: number;
	minTime: number;
	maxTime: number;
	opsPerSec: number;
	percentile95: number;
	percentile99: number;
}

// Перед функцией runBenchmark добавьте:
const multiplyTestCases = (testCases: string[], multiplier: number): string[] => {
	const multiplied: string[] = [];
	for (let i = 0; i < multiplier; i++) {
		multiplied.push(...testCases);
	}
	return multiplied;
};

const runBenchmark = async () => {
	// console.log('\n🍪 Ultimate Cookie Format Detector Benchmark');
	// console.log('═'.repeat(80));

	const expandedTestCases = multiplyTestCases(testCases, MULTIPLIER);

	console.log('\n🍪 Cookie Format Detector Benchmark');
	console.log('─'.repeat(80));
	console.log(`Base test cases: ${testCases.length}`);
	console.log(`Multiplier: ${MULTIPLIER}x`);
	console.log(`Total tests per iteration: ${expandedTestCases.length}`);
	console.log(`Iterations: ${ITERATIONS}`);
	console.log(`Total detections: ${expandedTestCases.length * ITERATIONS}`);

	// Детальный анализ тестовых данных
	const analysis = analyzeTestData(testCases);
	printDataAnalysis(analysis);

	// Запуск тестов
	console.log('\n🚀 Running performance tests...\n');

	const results: BenchmarkResult[] = [];

	// 1. Тест без WASM
	console.log('Testing WITHOUT WASM...');
	results.push(await runDetailedTest('No WASM', expandedTestCases, false));

	// 2. Инициализация и тест с WASM
	console.log('\nInitializing WASM...');
	await CookieFormatDetector.wasm();
	console.log('Testing WITH WASM...');
	results.push(await runDetailedTest('WASM', expandedTestCases, true));

	// 3. Тесты по категориям
	console.log('\nRunning category-specific tests...');

	// JSON только
	const jsonOnly = multiplyTestCases(
		testCases.filter((t) => t.trim().startsWith('{') || t.trim().startsWith('[')),
		MULTIPLIER,
	);
	results.push(await runDetailedTest('JSON only', jsonOnly, true));

	// Netscape только
	const netscapeOnly = multiplyTestCases(
		testCases.filter((t) => t.includes('\t') && !t.startsWith('{') && !t.includes('=')),
		MULTIPLIER,
	);
	results.push(await runDetailedTest('Netscape only', netscapeOnly, true));

	// SetCookie только
	const setCookieOnly = multiplyTestCases(
		testCases.filter((t) => t.includes('=') && !t.includes('\t') && !t.startsWith('{')),
		MULTIPLIER,
	);
	results.push(await runDetailedTest('SetCookie only', setCookieOnly, true));

	// Длинные строки (>500 символов)
	const longStrings = multiplyTestCases(
		testCases.filter((t) => t.length > 500),
		MULTIPLIER,
	);
	results.push(await runDetailedTest('Long strings', longStrings, true));

	// Unicode строки
	const unicodeStrings = multiplyTestCases(
		testCases.filter((t) => /[^\x00-\x7F]/.test(t)),
		MULTIPLIER,
	);
	results.push(await runDetailedTest('Unicode strings', unicodeStrings, true));

	// Вывод результатов
	printDetailedResults(results);
	printFormatDistribution(testCases);
};

const analyzeTestData = (testCases: string[]) => {
	return {
		total: testCases.length,
		byLength: {
			short: testCases.filter((t) => t.length < 50).length,
			medium: testCases.filter((t) => t.length >= 50 && t.length < 200).length,
			long: testCases.filter((t) => t.length >= 200 && t.length < 1000).length,
			veryLong: testCases.filter((t) => t.length >= 1000).length,
		},
		byType: {
			json: testCases.filter((t) => t.trim().startsWith('{') || t.trim().startsWith('[')).length,
			netscape: testCases.filter((t) => t.includes('\t') && !t.startsWith('{') && !t.includes('=')).length,
			setCookie: testCases.filter((t) => t.includes('=') && !t.includes('\t') && !t.startsWith('{')).length,
			comments: testCases.filter((t) => t.startsWith('#') || t.startsWith('//') || t.startsWith('/*')).length,
			empty: testCases.filter((t) => t.trim().length === 0).length,
		},
		features: {
			multiline: testCases.filter((t) => t.includes('\n')).length,
			unicode: testCases.filter((t) => /[^\x00-\x7F]/.test(t)).length,
			jwt: testCases.filter((t) => t.includes('eyJ')).length,
			base64: testCases.filter((t) => /[A-Za-z0-9+/]{20,}={0,2}/.test(t)).length,
			analytics: testCases.filter((t) => /_ga|_fbp|_ym|gtag|gtm/i.test(t)).length,
			ecommerce: testCases.filter((t) => /cart|checkout|shop|product/i.test(t)).length,
		},
	};
};

const runDetailedTest = async (name: string, testCases: string[], useWasm: boolean): Promise<BenchmarkResult> => {
	const iterations = ITERATIONS;
	const times: number[] = [];

	// Прогрев
	const warmupIterations = Math.min(10, Math.max(1, Math.floor(100 / MULTIPLIER)));
	for (let i = 0; i < warmupIterations; i++) {
		testCases.forEach((test) => CookieFormatDetector.detect(test));
	}

	// Основные замеры
	for (let i = 0; i < iterations; i++) {
		const start = performance.now();
		testCases.forEach((test) => CookieFormatDetector.detect(test));
		const end = performance.now();
		times.push(end - start);
	}

	// Статистика
	times.sort((a, b) => a - b);
	const totalTime = times.reduce((a, b) => a + b, 0);
	const avgTime = totalTime / iterations;
	const minTime = times[0];
	const maxTime = times[times.length - 1];
	const percentile95 = times[Math.floor(iterations * 0.95)];
	const percentile99 = times[Math.floor(iterations * 0.99)];
	const opsPerSec = Math.round((testCases.length / avgTime) * 1000);

	return {
		name,
		iterations,
		totalTime,
		avgTime,
		minTime: minTime as number,
		maxTime: maxTime as number,
		opsPerSec,
		percentile95: percentile95 as number,
		percentile99: percentile99 as number,
	};
};

const printDataAnalysis = (analysis: any) => {
	console.log('\n📊 Test Data Analysis');
	console.log('─'.repeat(80));
	console.log(`Total test cases: ${analysis.total}`);

	console.log('\n📏 By Length:');
	console.log(`  Short (<50 chars):       ${analysis.byLength.short} (${((analysis.byLength.short / analysis.total) * 100).toFixed(1)}%)`);
	console.log(`  Medium (50-200 chars):   ${analysis.byLength.medium} (${((analysis.byLength.medium / analysis.total) * 100).toFixed(1)}%)`);
	console.log(`  Long (200-1000 chars):   ${analysis.byLength.long} (${((analysis.byLength.long / analysis.total) * 100).toFixed(1)}%)`);
	console.log(`  Very Long (>1000 chars): ${analysis.byLength.veryLong} (${((analysis.byLength.veryLong / analysis.total) * 100).toFixed(1)}%)`);

	console.log('\n🏷️  By Type:');
	console.log(`  JSON:      ${analysis.byType.json} (${((analysis.byType.json / analysis.total) * 100).toFixed(1)}%)`);
	console.log(`  Netscape:  ${analysis.byType.netscape} (${((analysis.byType.netscape / analysis.total) * 100).toFixed(1)}%)`);
	console.log(`  SetCookie: ${analysis.byType.setCookie} (${((analysis.byType.setCookie / analysis.total) * 100).toFixed(1)}%)`);
	console.log(`  Comments:  ${analysis.byType.comments} (${((analysis.byType.comments / analysis.total) * 100).toFixed(1)}%)`);
	console.log(`  Empty:     ${analysis.byType.empty} (${((analysis.byType.empty / analysis.total) * 100).toFixed(1)}%)`);

	console.log('\n✨ Special Features:');
	console.log(`  Multiline:  ${analysis.features.multiline}`);
	console.log(`  Unicode:    ${analysis.features.unicode}`);
	console.log(`  JWT tokens: ${analysis.features.jwt}`);
	console.log(`  Base64:     ${analysis.features.base64}`);
	console.log(`  Analytics:  ${analysis.features.analytics}`);
	console.log(`  E-commerce: ${analysis.features.ecommerce}`);
};

const printDetailedResults = (results: BenchmarkResult[]) => {
	console.log('\n📈 Performance Results');
	// console.log('═'.repeat(130));

	// Header
	console.log(
		'Test Name'.padEnd(20) +
			'│' +
			'Ops/sec'.padStart(12) +
			' │' +
			'Avg (ms)'.padStart(10) +
			' │' +
			'Min (ms)'.padStart(10) +
			' │' +
			'Max (ms)'.padStart(10) +
			' │' +
			'P95 (ms)'.padStart(10) +
			' │' +
			'P99 (ms)'.padStart(10) +
			' │' +
			'Iterations'.padStart(11),
	);
	console.log(
		'─'.repeat(20) +
			'┼' +
			'─'.repeat(13) +
			'┼' +
			'─'.repeat(11) +
			'┼' +
			'─'.repeat(11) +
			'┼' +
			'─'.repeat(11) +
			'┼' +
			'─'.repeat(11) +
			'┼' +
			'─'.repeat(11) +
			'┼' +
			'─'.repeat(11),
	);

	// Data rows
	results.forEach((r) => {
		console.log(
			r.name.padEnd(20) +
				'│' +
				r.opsPerSec.toLocaleString().padStart(12) +
				' │' +
				r.avgTime.toFixed(3).padStart(10) +
				' │' +
				r.minTime.toFixed(3).padStart(10) +
				' │' +
				r.maxTime.toFixed(3).padStart(10) +
				' │' +
				r.percentile95.toFixed(3).padStart(10) +
				' │' +
				r.percentile99.toFixed(3).padStart(10) +
				' │' +
				r.iterations.toString().padStart(11),
		);
	});

	// console.log('═'.repeat(130));

	// Performance comparison
	const noWasm = results.find((r) => r.name === 'No WASM');
	const withWasm = results.find((r) => r.name === 'WASM');

	if (noWasm && withWasm) {
		console.log('\n🏁 WASM Performance Impact:');
		const improvement = (((noWasm.avgTime - withWasm.avgTime) / noWasm.avgTime) * 100).toFixed(1);
		const speedup = (noWasm.avgTime / withWasm.avgTime).toFixed(2);

		console.log(`  Performance improvement: ${improvement}%`);
		console.log(`  Speed multiplier: ${speedup}x`);
		console.log(`  Ops/sec increase: ${(withWasm.opsPerSec - noWasm.opsPerSec).toLocaleString()}`);
	}
};

const printFormatDistribution = (testCases: string[]) => {
	console.log('\n📊 Format Detection Results');
	console.log('─'.repeat(80));

	const results = {
		json: 0,
		netscape: 0,
		setCookie: 0,
		unknown: 0,
	};

	// const netscapes: string[] = [];
	// const setcookies: string[] = [];

	testCases.forEach((test) => {
		const result = CookieFormatDetector.detect(test);
		if (result) {
			switch (result.format) {
				case 'json':
					results.json++;
					break;
				case 'netscape':
					// netscapes.push(test);
					results.netscape++;
					break;
				case 'set-cookie':
					// setcookies.push(test);
					results.setCookie++;
					break;
			}
		} else {
			results.unknown++;
		}
	});

	// Bun.write('./data2.json', JSON.stringify([...netscapes, ...setcookies]));

	const total = testCases.length;
	console.log(`  JSON:      ${results.json} (${((results.json / total) * 100).toFixed(1)}%)`);
	console.log(`  Netscape:  ${results.netscape} (${((results.netscape / total) * 100).toFixed(1)}%)`);
	console.log(`  SetCookie: ${results.setCookie} (${((results.setCookie / total) * 100).toFixed(1)}%)`);
	console.log(`  Unknown:   ${results.unknown} (${((results.unknown / total) * 100).toFixed(1)}%)`);
	console.log(`  Detection rate: ${(((total - results.unknown) / total) * 100).toFixed(1)}%`);
};

// Запуск бенчмарка
runBenchmark().catch(console.error);
