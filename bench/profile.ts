// bench/profile.ts
import { CookieParser } from '../src/parser';
import { CookieFormatDetector } from '../src/format-detector';
import { FileExtractor } from '../src/file-extractor';
import { CookieFactory } from './cookie-factory';

// Профилирование конкретных операций
async function profileOperations() {
	console.log('🔍 Profiling Cookie Parser Operations\n');

	// Инициализация
	await CookieFormatDetector.wasm();

	// Генерация тестовых данных
	const smallFile = CookieFactory.generateMixedFile({ totalLines: 100 });
	const mediumFile = CookieFactory.generateMixedFile({ totalLines: 10000 });
	const largeFile = CookieFactory.generateMixedFile({ totalLines: 100000 });

	// 1. Профилирование FileExtractor по этапам
	console.log('=== FileExtractor Profiling ===');
	profileFileExtractor(largeFile);

	// 2. Профилирование Parser
	console.log('\n=== Parser Profiling ===');
	profileParser(largeFile);

	// 3. Профилирование Detector
	console.log('\n=== Detector Profiling ===');
	profileDetector();

	// 4. Анализ памяти
	console.log('\n=== Memory Analysis ===');
	analyzeMemory(largeFile);
}

function profileFileExtractor(content: string) {
	console.time('FileExtractor.extractCookieLines');

	// Добавляем промежуточные замеры
	const lines = content.split('\n');
	console.log(`Total lines: ${lines.length}`);

	console.time('  - Line scanning');
	let validLines = 0;
	let comments = 0;
	let empty = 0;

	for (const line of lines) {
		const trimmed = line.trim();
		if (!trimmed) {
			empty++;
		} else if (trimmed.startsWith('#') || trimmed.startsWith('//')) {
			comments++;
		} else {
			validLines++;
		}
	}
	console.timeEnd('  - Line scanning');
	console.log(`  Valid: ${validLines}, Comments: ${comments}, Empty: ${empty}`);

	console.time('  - Format detection');
	const results = FileExtractor.extractCookieLines(content);
	console.timeEnd('  - Format detection');

	console.timeEnd('FileExtractor.extractCookieLines');
	console.log(`  Results: ${results.length}`);

	// Анализ распределения форматов
	const formats = results.reduce((acc, r) => {
		acc[r.format] = (acc[r.format] || 0) + 1;
		return acc;
	}, {} as Record<string, number>);
	console.log('  Format distribution:', formats);
}

function profileParser(content: string) {
	console.time('CookieParser.parse');

	// Замеряем отдельные этапы
	console.time('  - Extraction phase');
	const detected = FileExtractor.extractCookieLines(content);
	console.timeEnd('  - Extraction phase');

	console.time('  - Parsing phase');
	let parsed = 0;
	let errors = 0;

	// Симулируем работу парсера
	for (const detection of detected) {
		try {
			// Здесь был бы вызов соответствующего парсера
			parsed++;
		} catch (e) {
			errors++;
		}
	}
	console.timeEnd('  - Parsing phase');

	console.time('  - Validation phase');
	// Симуляция валидации
	const validationTime = parsed * 0.01; // примерное время на валидацию
	console.timeEnd('  - Validation phase');

	const result = CookieParser.parse(content);
	console.timeEnd('CookieParser.parse');

	console.log(`  Total: ${result.stats.total}`);
	console.log(`  Valid: ${result.stats.valid}`);
	console.log(`  Errors: ${result.errors.length}`);
}

function profileDetector() {
	const testCases = [
		'sessionid=abc123; Domain=example.com',
		'example.com\tTRUE\t/\tFALSE\t0\tname\tvalue',
		'{"name":"test","value":"123","domain":"example.com"}',
	];

	for (const testCase of testCases) {
		console.time(`  Detect: ${testCase.substring(0, 30)}...`);
		for (let i = 0; i < 10000; i++) {
			CookieFormatDetector.detect(testCase);
		}
		console.timeEnd(`  Detect: ${testCase.substring(0, 30)}...`);
	}
}

function analyzeMemory(content: string) {
	const before = process.memoryUsage();

	// Создаем много временных объектов
	const results = CookieParser.parse(content);

	const after = process.memoryUsage();

	console.log('Memory usage:');
	console.log(`  Heap used: ${((after.heapUsed - before.heapUsed) / 1024 / 1024).toFixed(2)} MB`);
	console.log(`  External: ${((after.external - before.external) / 1024 / 1024).toFixed(2)} MB`);
	console.log(`  Array buffers: ${((after.arrayBuffers - before.arrayBuffers) / 1024 / 1024).toFixed(2)} MB`);

	// Анализ объектов
	if (global.gc) {
		global.gc();
		const afterGC = process.memoryUsage();
		console.log(`  After GC: ${((afterGC.heapUsed - before.heapUsed) / 1024 / 1024).toFixed(2)} MB`);
	}
}

// Запуск профилирования
if (import.meta.main) {
	profileOperations().catch(console.error);
}
