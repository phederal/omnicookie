// tests/benchmark/benchmark.ts

import { CookieParser } from '../src/parser';
import { CookieFormatDetector } from '../src/format-detector';
import { FileExtractor } from '../src/file-extractor';
import { CookieFactory } from './cookie-factory';
import { BenchmarkRunner } from './benchmark-runner';
import * as fs from 'fs';
import * as path from 'path';

// Генерация тестовых данных
const generateTestFiles = () => {
	const dataDir = path.join(__dirname, 'data');
	if (!fs.existsSync(dataDir)) {
		fs.mkdirSync(dataDir, { recursive: true });
	}

	// 1. Маленький файл (100 cookies)
	const smallFile = CookieFactory.generateMixedFile({
		totalLines: 100,
		includeComments: true,
		includeEmptyLines: true,
	});
	fs.writeFileSync(path.join(dataDir, 'small.txt'), smallFile);

	// 2. Средний файл (10,000 cookies)
	const mediumFile = CookieFactory.generateMixedFile({
		totalLines: 10000,
		distribution: {
			setCookie: 0.6,
			netscape: 0.3,
			json: 0.1,
		},
	});
	fs.writeFileSync(path.join(dataDir, 'medium.txt'), mediumFile);

	// 3. Большой файл (100,000 cookies)
	const largeFile = CookieFactory.generateMixedFile({
		totalLines: 100000,
		distribution: {
			setCookie: 0.7,
			netscape: 0.2,
			json: 0.1,
		},
	});
	fs.writeFileSync(path.join(dataDir, 'large.txt'), largeFile);

	// 4. JSON-heavy файл
	const jsonHeavy = Array(1000)
		.fill(null)
		.map(() =>
			CookieFactory.generateJSON({
				asArray: true,
				count: 10,
				includeOptionalFields: true,
			}),
		)
		.join('\n');
	fs.writeFileSync(path.join(dataDir, 'json-heavy.txt'), jsonHeavy);

	// 5. Стресс-тест файл
	const stressData = CookieFactory.generateStressTestData();
	const stressFile = [
		stressData.veryLongValue,
		stressData.deeplyNestedJSON,
		stressData.hugeJSONArray,
		stressData.malformedData,
		stressData.unicodeHeavy,
	].join('\n');
	fs.writeFileSync(path.join(dataDir, 'stress.txt'), stressFile);

	return {
		small: smallFile,
		medium: mediumFile,
		large: largeFile,
		jsonHeavy,
		stress: stressFile,
	};
};

// Основная функция бенчмарка
async function runBenchmarks() {
	console.log('🚀 Cookie Parser Benchmark Suite');
	console.log('================================\n');

	// Инициализация WASM
	console.log('Initializing WASM module...');
	await CookieFormatDetector.wasm();
	console.log('WASM initialized ✓\n');

	// Генерация тестовых данных
	console.log('Generating test data...');
	const testData = generateTestFiles();
	console.log('Test files generated ✓\n');

	const runner = new BenchmarkRunner();

	// === 1. Бенчмарк форматов детектора ===
	console.log('Running Format Detector benchmarks...');

	await runner.runSuite([
		{
			fn: () => {
				CookieFormatDetector.detect('sessionid=abc123; Domain=example.com; Path=/; Secure');
			},
			options: {
				name: 'Detector: SetCookie',
				iterations: 100000,
			},
		},
		{
			fn: () => {
				CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t1234567890\tsessionid\tabc123');
			},
			options: {
				name: 'Detector: Netscape',
				iterations: 100000,
			},
		},
		{
			fn: () => {
				CookieFormatDetector.detect('{"name":"test","value":"123","domain":"example.com"}');
			},
			options: {
				name: 'Detector: JSON',
				iterations: 100000,
			},
		},
		{
			fn: () => {
				const jwt = CookieFactory.generateJWT();
				CookieFormatDetector.detect(`auth=${jwt}; Domain=example.com`);
			},
			options: {
				name: 'Detector: JWT value',
				iterations: 50000,
			},
		},
	]);

	// === 2. Бенчмарк FileExtractor ===
	console.log('Running FileExtractor benchmarks...');

	await runner.runSuite([
		{
			fn: () => {
				FileExtractor.extractCookieLines(testData.small);
			},
			options: {
				name: 'FileExtractor: Small (100)',
				iterations: 1000,
				measureMemory: true,
			},
		},
		{
			fn: () => {
				FileExtractor.extractCookieLines(testData.medium);
			},
			options: {
				name: 'FileExtractor: Medium (10k)',
				iterations: 100,
				measureMemory: true,
			},
		},
		{
			fn: () => {
				FileExtractor.extractCookieLines(testData.large);
			},
			options: {
				name: 'FileExtractor: Large (100k)',
				iterations: 10,
				measureMemory: true,
			},
		},
	]);

	// === 3. Бенчмарк полного парсинга ===
	console.log('Running full parsing benchmarks...');

	await runner.runSuite([
		{
			fn: () => {
				CookieParser.parse(testData.small);
			},
			options: {
				name: 'Parser: Small file',
				iterations: 100,
				measureMemory: true,
			},
		},
		{
			fn: () => {
				CookieParser.parse(testData.medium);
			},
			options: {
				name: 'Parser: Medium file',
				iterations: 10,
				measureMemory: true,
			},
		},
		{
			fn: () => {
				CookieParser.parse(testData.large, { chunk: 50000 });
			},
			options: {
				name: 'Parser: Large file (chunked)',
				iterations: 5,
				measureMemory: true,
			},
		},
	]);

	// === 4. Стресс-тесты ===
	console.log('Running stress tests...');

	await runner.runSuite([
		{
			fn: () => {
				// Очень длинное значение cookie
				const longCookie = CookieFactory.generateSetCookie({ valueType: 'long' });
				CookieParser.parse(longCookie);
			},
			options: {
				name: 'Stress: Long value (4KB)',
				iterations: 1000,
			},
		},
		{
			fn: () => {
				// Глубоко вложенный JSON
				const deepJSON = CookieFactory.generateStressTestData().deeplyNestedJSON;
				CookieParser.parse(deepJSON);
			},
			options: {
				name: 'Stress: Deep JSON',
				iterations: 1000,
			},
		},
		{
			fn: () => {
				// Unicode-heavy content
				const unicode = CookieFactory.generateStressTestData().unicodeHeavy;
				CookieParser.parse(unicode);
			},
			options: {
				name: 'Stress: Unicode content',
				iterations: 1000,
			},
		},
	]);

	// === 5. Сравнение с/без WASM ===
	console.log('Comparing WASM vs non-WASM performance...');

	// Временно отключаем WASM
	(CookieFormatDetector as any).wasmAvailable = false;

	await runner.run(
		() => {
			for (let i = 0; i < 100; i++) {
				CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t0\tname\tvalue');
			}
		},
		{
			name: 'Detector: Without WASM',
			iterations: 1000,
		},
	);

	// Включаем обратно
	(CookieFormatDetector as any).wasmAvailable = true;

	await runner.run(
		() => {
			for (let i = 0; i < 100; i++) {
				CookieFormatDetector.detect('example.com\tTRUE\t/\tFALSE\t0\tname\tvalue');
			}
		},
		{
			name: 'Detector: With WASM',
			iterations: 1000,
		},
	);

	// === Вывод результатов ===
	console.log('\n📊 RESULTS:');
	runner.printResults();

	// Сравнение производительности
	runner.printComparisons('Parser: Small file');

	// Статистика по большому файлу
	console.log('\n📈 Large file processing stats:');
	const largeResult = CookieParser.parse(testData.large, { chunk: 50000 });
	console.log(`Total cookies found: ${largeResult.stats.total}`);
	console.log(`Valid cookies: ${largeResult.stats.valid}`);
	console.log(`Errors: ${largeResult.errors.length}`);
	console.log(`Distribution:`);
	console.log(`  - SetCookie: ${largeResult.stats.formats['set-cookie']}`);
	console.log(`  - Netscape: ${largeResult.stats.formats['netscape']}`);
	console.log(`  - JSON: ${largeResult.stats.formats['json']}`);

	// Очистка тестовых файлов
	console.log('\nCleaning up test files...');
	const dataDir = path.join(__dirname, 'data');
	fs.rmSync(dataDir, { recursive: true, force: true });
	console.log('Done! ✓');
}

// Запуск бенчмарков
if (require.main === module) {
	runBenchmarks().catch(console.error);
}

export { runBenchmarks };
