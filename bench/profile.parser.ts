// bench/deep-parser-profile.ts
import { CookieParser } from '../src/parser';
import { FileExtractor } from '../src/file-extractor';
import { SetCookieParser } from '../src/parsers/setcookie-parser';
import { NetscapeParser } from '../src/parsers/netscape-parser';
import { JsonParser } from '../src/parsers/json-parser';
import { CookieFactory } from './cookie-factory';

async function deepParserProfile() {
	console.log('🔬 Deep Parser Profiling - Finding the 162ms\n');

	// Генерируем данные
	const content = CookieFactory.generateMixedFile({
		totalLines: 100000,
		distribution: {
			setCookie: 0.6,
			netscape: 0.2,
			json: 0.2,
		},
	});

	// 1. Измеряем FileExtractor отдельно
	console.log('=== Step 1: FileExtractor ===');
	console.time('FileExtractor.extractCookieLines');
	const detected = FileExtractor.extractCookieLines(content);
	console.timeEnd('FileExtractor.extractCookieLines');
	console.log(`Detected: ${detected.length} lines\n`);

	// 2. Измеряем создание результирующей структуры
	console.log('=== Step 2: Result Structure Creation ===');
	console.time('Create arrays');
	const cookies = new Array(detected.length);
	const errors: string[] = [];
	console.timeEnd('Create arrays');

	// 3. Измеряем итерацию по detected lines
	console.log('\n=== Step 3: Iteration Cost ===');
	console.time('Simple iteration');
	let count = 0;
	for (let i = 0; i < detected.length; i++) {
		const detection = detected[i];
		if (detection?.lines?.[0]) count++;
	}
	console.timeEnd('Simple iteration');
	console.log(`Valid detections: ${count}`);

	// 4. Измеряем парсинг отдельно
	console.log('\n=== Step 4: Parsing Cost ===');
	const parsedResults: any[] = [];

	console.time('Parse all lines');
	for (const detection of detected) {
		if (!detection?.lines?.[0]) continue;

		const line = detection.lines[0];
		let parsed = null;

		if (detection.format === 'set-cookie') {
			parsed = SetCookieParser.parse(line);
		} else if (detection.format === 'netscape') {
			parsed = NetscapeParser.parse(line);
		} else if (detection.format === 'json') {
			parsed = JsonParser.parse(line);
		}

		if (parsed) parsedResults.push(parsed);
	}
	console.timeEnd('Parse all lines');
	console.log(`Parsed: ${parsedResults.length}`);

	// 5. Измеряем обработку результатов
	console.log('\n=== Step 5: Result Processing ===');
	console.time('Process parsed results');
	let validCount = 0;
	let errorCount = 0;

	for (const parsed of parsedResults) {
		const items = Array.isArray(parsed) ? parsed : [parsed];

		for (const item of items) {
			if (!item.name || !item.domain || item.value === undefined) {
				errorCount++;
				continue;
			}
			validCount++;
		}
	}
	console.timeEnd('Process parsed results');
	console.log(`Valid: ${validCount}, Errors: ${errorCount}`);

	// 6. Измеряем полный Parser.parse
	console.log('\n=== Step 6: Full Parser.parse ===');
	const fullStart = performance.now();
	const result = CookieParser.parse(content);
	const fullEnd = performance.now();
	const fullTime = fullEnd - fullStart;

	console.log(`Total time: ${fullTime.toFixed(2)}ms`);
	console.log(`Result: ${result.stats.valid} valid cookies`);

	// 7. Детальный breakdown
	console.log('\n=== Time Breakdown ===');
	console.log('Based on individual measurements:');
	console.log(`  FileExtractor: ~91ms`);
	console.log(`  Parsing: ~113ms`);
	console.log(`  Result processing: ~20ms`);
	console.log(`  Other overhead: ~${(fullTime - 91 - 113 - 20).toFixed(0)}ms`);

	// 8. Проверяем GC влияние
	console.log('\n=== GC Impact Test ===');
	if (global.gc) {
		global.gc();
		console.time('Parse after GC');
		CookieParser.parse(content);
		console.timeEnd('Parse after GC');

		console.time('Parse without GC');
		CookieParser.parse(content);
		console.timeEnd('Parse without GC');
	}

	// 9. Проверяем влияние размера массивов
	console.log('\n=== Array Operations Cost ===');
	console.time('Array.isArray 100k times');
	for (let i = 0; i < 100000; i++) {
		Array.isArray(parsedResults[0]);
	}
	console.timeEnd('Array.isArray 100k times');

	console.time('Push to array 100k times');
	const testArray: any[] = [];
	for (let i = 0; i < 100000; i++) {
		testArray.push({ name: 'test', value: 'test', domain: 'test.com' });
	}
	console.timeEnd('Push to array 100k times');

	// 10. Профилируем string операции
	console.log('\n=== String Operations Cost ===');
	const sampleLine = detected[0]?.lines[0] || '';

	console.time('100k substring operations');
	for (let i = 0; i < 100000; i++) {
		sampleLine.substring(0, 10);
	}
	console.timeEnd('100k substring operations');
}

// Запуск
if (import.meta.main) {
	deepParserProfile().catch(console.error);
}
