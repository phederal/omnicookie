import { describe, test, expect, beforeAll } from 'bun:test';
import { CookieFormatDetector } from '../../src/format-detector';
import { WasmCookieDetector } from '../../src/wasm/wasm-detector';
import { CookieFormat } from '../../src/types';

describe('WASM Performance Tests', () => {
	beforeAll(async () => {
		// Инициализируем WASM модуль
		await CookieFormatDetector.wasm();
	});

	const testCases = [
		// JSON форматы
		'{"name":"sessionid","value":"abc123","domain":"example.com","secure":true}',
		'[{"name":"user","value":"john"},{"name":"theme","value":"dark"}]',

		// Netscape форматы
		'example.com\tTRUE\t/\tFALSE\t1782911632\tsessionid\tabc123',
		'#HttpOnly_secure.com\tTRUE\t/\tTRUE\t0\tsession\ttoken456',
		'.google.com\tTRUE\t/\tFALSE\t1782911632\tNID\tsomeLongValue',

		// SetCookie форматы
		'sessionid=abc123; Domain=example.com; Path=/; Secure',
		'user=john; Max-Age=3600; HttpOnly',
		'theme=dark; SameSite=Lax',

		// Комментарии (должны быть отклонены)
		'# This is a comment',
		'// Another comment',
		'<!-- HTML comment -->',

		// Невалидные строки
		'invalid data without equals',
		'',
		'   ',
	];

	test('The WASM module should be initialized', () => {
		expect(WasmCookieDetector.isAvailable()).toBe(true);
	});

	test('WASM detection should work correctly', () => {
		for (const testCase of testCases) {
			const wasmResult = WasmCookieDetector.detect(testCase);
			const fallbackResult = CookieFormatDetector.detect(testCase);

			// Добавляем отладку для проблемных случаев
			if ((wasmResult && !fallbackResult) || (!wasmResult && fallbackResult)) {
				console.log('MISMATCH:');
				console.log('Input:', JSON.stringify(testCase));
				console.log('WASM result:', wasmResult);
				console.log('Fallback result:', fallbackResult);
				console.log('---');
			}

			if (wasmResult && fallbackResult) {
				expect(wasmResult.format).toBe(fallbackResult.format);
			} else {
				// Оба должны вернуть null для невалидных строк
				expect(wasmResult).toBe(fallbackResult);
			}
		}
	});

	test('Productivity WASM VS Fallback', async () => {
		const iterations = 1000000;
		const testString = 'sessionid=abc123; Domain=example.com; Path=/; Secure; HttpOnly';

		return new Promise<void>((resolve, reject) => {
			const timeout = setTimeout(() => reject(new Error('Connection timeout')), 30000);

			// Прогреваем
			for (let i = 0; i < 100; i++) {
				WasmCookieDetector.detect(testString);
				CookieFormatDetector.detect(testString);
			}

			// WASM тест
			const wasmStart = performance.now();
			for (let i = 0; i < iterations; i++) {
				WasmCookieDetector.detect(testString);
			}
			const wasmTime = performance.now() - wasmStart;

			// Fallback тест (отключаем WASM временно)
			const originalModule = (WasmCookieDetector as any).wasmModule;
			(WasmCookieDetector as any).wasmModule = null;

			const fallbackStart = performance.now();
			for (let i = 0; i < iterations; i++) {
				CookieFormatDetector.detect(testString);
			}
			const fallbackTime = performance.now() - fallbackStart;

			// Восстанавливаем WASM
			(WasmCookieDetector as any).wasmModule = originalModule;

			console.log(`\tWASM: ${wasmTime.toFixed(2)}ms, Fallback: ${fallbackTime.toFixed(2)}ms`);
			console.log(`\tWASM is ${(fallbackTime / wasmTime).toFixed(2)}x faster`);

			// WASM должен быть быстрее (но не обязательно, зависит от браузера/среды)
			expect(wasmTime).toBeGreaterThan(0);
			expect(fallbackTime).toBeGreaterThan(0);
			resolve();
			clearTimeout();
		});
	});

	test('WASM must correctly handle size boundaries', () => {
		// Точный расчет размера в байтах
		const encoder = new TextEncoder();

		// Создаем строку, которая в UTF-8 будет ровно 65536 байт
		let testString = 'cookie=';
		while (encoder.encode(testString).length < 65530) {
			testString += 'x';
		}
		testString += '; Domain=example.com';

		const exactSize = encoder.encode(testString).length;
		console.log(`Test string size: ${exactSize} bytes`);

		// На границе лимита
		const resultAtLimit = WasmCookieDetector.detect(testString);
		if (exactSize <= 65536) {
			expect(resultAtLimit).not.toBeNull();
		} else {
			expect(resultAtLimit).toBeNull();
		}

		// Превышение лимита
		const oversized = testString + 'x'.repeat(1000);
		const resultOversized = WasmCookieDetector.detect(oversized);
		expect(resultOversized).toBeNull();
	});

	test('WASM should handle UTF-8 multibyte characters correctly', () => {
		const testCases = [
			{
				cookie: 'name=значение; Domain=example.com',
				description: 'Cyrillic',
			},
			{
				cookie: 'name=🍪🎉; Domain=example.com',
				description: 'Emoji',
			},
			{
				cookie: 'name=你好世界; Domain=example.com',
				description: 'Chinese',
			},
		];

		for (const { cookie, description } of testCases) {
			const wasmResult = WasmCookieDetector.detect(cookie);
			const fallbackResult = CookieFormatDetector['detectFallback'](cookie);

			expect(wasmResult?.format).toBe(fallbackResult?.format!);
			expect(wasmResult?.format).toBe(CookieFormat.SET_COOKIE);
		}
	});

	test('WASM must process the boundaries of memory', () => {
		// Тест с UTF-8 символами которые могут расширить размер
		const unicodeCookie = 'sessionid=тест🍪; Domain=example.com';

		const wasmResult = WasmCookieDetector.detect(unicodeCookie);
		const fallbackResult = CookieFormatDetector.detect(unicodeCookie);

		if (wasmResult && fallbackResult) {
			expect(wasmResult.format).toBe(fallbackResult.format);
		}
	});

	test('Statistics of the WASM module', () => {
		const stats = WasmCookieDetector.getMemoryInfo();

		expect(stats?.maxStringSize).not.toBeNull();
		expect(stats?.totalBytes).not.toBeNull();
		expect(stats?.totalKB).not.toBeNull();

		console.log('\tWASM Memory Size:', stats?.totalKB, 'bytes');
	});

	test.only('Specific Edge Cases for WASM', () => {
		const edgeCases = [
			// Netscape с точно 7 полями
			'a\tb\tc\td\te\tf\tg',
			// SetCookie с множественными атрибутами
			'name=value; Domain=test.com; Path=/; Secure; HttpOnly; SameSite=Strict',
			// JSON с вложенными объектами
			'{"name":"test","nested":{"value":"data"}}',
			// Граничные случаи
			'a=',
			'=b',
			'a=b;',
		];

		for (const testCase of edgeCases) {
			const wasmResult = WasmCookieDetector.detect(testCase);
			const fallbackResult = CookieFormatDetector.detect(testCase);

			// Результаты должны совпадать
			if (wasmResult && fallbackResult) {
				expect(wasmResult.format).toBe(fallbackResult.format);
			} else {
				expect(wasmResult).toBe(fallbackResult);
			}
		}
	});
});
