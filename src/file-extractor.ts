import { CookieFormatDetector } from './format-detector';
import type { FormatDetectionResult } from './types';

interface ExtractorOptions {
	includeLineNumbers?: boolean;
	maxJsonSize?: number;
}

interface ExtractorState {
	// JSON parsing state
	jsonChunks: string[];
	jsonStartIndex: number;
	jsonStartLine: number;
	jsonLineCount: number;
	braceLevel: number;
	bracketLevel: number;
	inJson: boolean;
	inString: boolean;
	escaped: boolean;

	// Line tracking
	currentLine: number;
	currentIndex: number;
}

export class FileExtractor {
	// Константы
	private static readonly DEFAULT_MAX_JSON_SIZE = 10 * 1024 * 1024; // 10MB для больших JSON массивов

	/**
	 * Извлекает cookie строки из содержимого файла
	 * Оптимизирован для больших файлов до 100MB
	 */
	static extractCookieLines(fileContent: string, options: ExtractorOptions = {}): FormatDetectionResult[] {
		const { includeLineNumbers = false, maxJsonSize = this.DEFAULT_MAX_JSON_SIZE } = options;

		const results: FormatDetectionResult[] = [];
		const state: ExtractorState = {
			jsonChunks: [],
			jsonStartIndex: 0,
			jsonStartLine: 1,
			jsonLineCount: 0,
			braceLevel: 0,
			bracketLevel: 0,
			inJson: false,
			inString: false,
			escaped: false,
			currentLine: 1,
			currentIndex: 0,
		};

		// Единый проход по контенту
		this.processContent(fileContent, results, state, {
			includeLineNumbers,
			maxJsonSize,
		});

		return results;
	}

	/**
	 * Обработка всего контента за один проход
	 */
	private static processContent(
		content: string,
		results: FormatDetectionResult[],
		state: ExtractorState,
		options: { includeLineNumbers: boolean; maxJsonSize: number },
	): void {
		let lineStart = 0;

		for (let i = 0; i <= content.length; i++) {
			state.currentIndex = i;

			if (i === content.length || content[i] === '\n' || content[i] === '\r') {
				const lineEnd = i;

				this.processLine(content, lineStart, lineEnd, results, state, options);

				// Переход на следующую строку
				if (i < content.length - 1 && content[i] === '\r' && content[i + 1] === '\n') {
					i++; // Skip \n in \r\n
				}
				state.currentLine++;
				lineStart = i + 1;
			}
		}

		// Обработка незакрытых JSON
		if (state.inJson && state.jsonChunks.length > 0) {
			this.tryCompleteJson(results, state, options);
		}
	}

	/**
	 * Обработка одной строки
	 */
	private static processLine(
		content: string,
		lineStart: number,
		lineEnd: number,
		results: FormatDetectionResult[],
		state: ExtractorState,
		options: { includeLineNumbers: boolean; maxJsonSize: number },
	): void {
		// Находим границы без пробелов без создания новой строки
		let trimStart = lineStart;
		let trimEnd = lineEnd;

		// Пропускаем пробелы в начале
		while (trimStart < trimEnd) {
			const code = content.charCodeAt(trimStart);
			if (code !== 0x20 && code !== 0x09 && code !== 0x0d && code !== 0x0a) break;
			trimStart++;
		}

		// Пропускаем пробелы в конце
		while (trimEnd > trimStart) {
			const code = content.charCodeAt(trimEnd - 1);
			if (code !== 0x20 && code !== 0x09 && code !== 0x0d && code !== 0x0a) break;
			trimEnd--;
		}

		// Пустые строки пропускаем
		if (trimStart === trimEnd) return;

		// Обработка многострочного JSON
		if (state.inJson) {
			this.continueJsonParsing(content, lineStart, lineEnd, results, state, options);
			return;
		}

		// Быстрая проверка на начало JSON
		const firstChar = content.charCodeAt(trimStart);
		if (firstChar === 0x7b || firstChar === 0x5b) {
			// { или [
			// Создаем строку только если нужно для проверки
			const trimmed = content.slice(trimStart, trimEnd);

			// Пробуем как однострочный JSON
			const detection = CookieFormatDetector.detect(trimmed);
			if (detection && detection.format === 'json') {
				this.addResult(trimmed, detection, results, state, options);
				return;
			}

			// Начинаем многострочный JSON
			this.startJsonParsing(content, lineStart, lineEnd, state);

			// Проверяем, не завершился ли JSON на этой же строке
			if (!state.inJson) {
				// JSON завершился, обрабатываем результат
				this.tryCompleteJson(results, state, options);
			}
			return;
		}

		// Обычная строка - проверяем как SetCookie или Netscape
		const trimmed = content.slice(trimStart, trimEnd);
		const detection = CookieFormatDetector.detect(trimmed);
		if (detection && (detection.format === 'set-cookie' || detection.format === 'netscape')) {
			this.addResult(trimmed, detection, results, state, options);
		}
	}

	/**
	 * Начало парсинга многострочного JSON
	 */
	private static startJsonParsing(content: string, lineStart: number, lineEnd: number, state: ExtractorState): void {
		state.inJson = true;
		state.jsonChunks = [];
		state.jsonStartLine = state.currentLine;
		state.jsonStartIndex = state.currentIndex;
		state.braceLevel = 0;
		state.bracketLevel = 0;
		state.inString = false;
		state.escaped = false;

		// Парсим первую строку
		for (let i = lineStart; i < lineEnd; i++) {
			this.processJsonChar(content[i]!, state);
		}

		// Проверяем завершение JSON только если были открывающие скобки
		if (
			!state.inString &&
			state.braceLevel === 0 &&
			state.bracketLevel === 0 &&
			(state.braceLevel > 0 || state.bracketLevel > 0 || state.jsonChunks.join('').trim().length === 0)
		) {
			// JSON пустой или не начался
			state.inJson = false;
			return;
		}

		// Добавляем перенос строки только если JSON не завершен
		if (state.inJson) {
			state.jsonChunks.push('\n');
		}
	}

	/**
	 * Продолжение парсинга многострочного JSON
	 */
	private static continueJsonParsing(
		content: string,
		lineStart: number,
		lineEnd: number,
		results: FormatDetectionResult[],
		state: ExtractorState,
		options: { includeLineNumbers: boolean; maxJsonSize: number },
	): void {
		state.jsonLineCount++;

		// Ограничение на количество строк в JSON (защита от зависания)
		if (state.jsonLineCount > 1000) {
			if (process.env.NODE_ENV === 'development') {
				console.warn(`JSON parsing exceeded 1000 lines at line ${state.jsonStartLine}`);
			}
			this.resetJsonState(state);
			return;
		}

		// Проверка размера буфера (приблизительная для массива)
		const estimatedSize = state.jsonChunks.length * 2; // средний размер символа
		if (estimatedSize > options.maxJsonSize) {
			if (process.env.NODE_ENV === 'development') {
				console.warn(`JSON buffer exceeded ${options.maxJsonSize} bytes at line ${state.jsonStartLine}`);
			}
			this.resetJsonState(state);
			return;
		}

		// Проверяем, не является ли эта строка очевидно не-JSON контентом
		// Если строка выглядит как cookie (содержит = но не внутри строки JSON)
		let hasEquals = false;
		let checkForCookie = true;

		for (let i = lineStart; i < lineEnd; i++) {
			const char = content[i];
			if (char === '"' && !state.escaped) {
				checkForCookie = false; // Мы внутри строки, не проверяем на cookie
				break;
			}
			if (char === '=' && checkForCookie) {
				hasEquals = true;
			}
		}

		// Если строка содержит = и не начинается с пробелов/табов (вероятно cookie)
		if (hasEquals && checkForCookie) {
			const firstNonWhitespace = this.findFirstNonWhitespace(content, lineStart, lineEnd);
			if (firstNonWhitespace < lineEnd) {
				const firstChar = content.charCodeAt(firstNonWhitespace);
				// Не JSON символы в начале строки
				if (firstChar !== 0x22 && firstChar !== 0x7b && firstChar !== 0x5b && firstChar !== 0x5d && firstChar !== 0x7d) {
					// Вероятно это cookie, прерываем JSON парсинг
					this.resetJsonState(state);
					// Обрабатываем эту строку заново не как JSON
					this.processLine(content, lineStart, lineEnd, results, state, options);
					return;
				}
			}
		}

		// Для строк внутри JSON пропускаем ведущие пробелы/табы
		let start = lineStart;
		while (start < lineEnd) {
			const code = content.charCodeAt(start);
			if (code !== 0x20 && code !== 0x09) break; // не пробел и не таб
			start++;
		}

		// Парсим строку
		for (let i = start; i < lineEnd; i++) {
			this.processJsonChar(content[i]!, state);

			// Проверяем завершение JSON
			if (!state.inString && state.braceLevel === 0 && state.bracketLevel === 0 && state.jsonChunks.length > 0) {
				this.tryCompleteJson(results, state, options);
				return;
			}
		}

		// Добавляем перенос строки если JSON не завершен
		if (state.inJson) {
			state.jsonChunks.push('\n');
		}
	}

	/**
	 * Находит первый не-пробельный символ
	 */
	private static findFirstNonWhitespace(content: string, start: number, end: number): number {
		for (let i = start; i < end; i++) {
			const code = content.charCodeAt(i);
			if (code !== 0x20 && code !== 0x09 && code !== 0x0d && code !== 0x0a) {
				return i;
			}
		}
		return end;
	}

	/**
	 * Обработка символа в JSON контексте
	 */
	private static processJsonChar(char: string, state: ExtractorState): void {
		if (state.escaped) {
			state.escaped = false;
			state.jsonChunks.push(char);
			return;
		}

		if (char === '\\' && state.inString) {
			state.escaped = true;
			state.jsonChunks.push(char);
			return;
		}

		if (char === '"' && !state.escaped) {
			state.inString = !state.inString;
			state.jsonChunks.push(char);
			return;
		}

		if (state.inString) {
			state.jsonChunks.push(char);
			return;
		}

		// Вне строк считаем скобки
		switch (char) {
			case '{':
				state.braceLevel++;
				state.jsonChunks.push(char);
				break;
			case '}':
				state.braceLevel--;
				state.jsonChunks.push(char);
				break;
			case '[':
				state.bracketLevel++;
				state.jsonChunks.push(char);
				break;
			case ']':
				state.bracketLevel--;
				state.jsonChunks.push(char);
				break;
			default:
				state.jsonChunks.push(char);
		}
	}

	/**
	 * Попытка завершить JSON парсинг
	 */
	private static tryCompleteJson(results: FormatDetectionResult[], state: ExtractorState, options: { includeLineNumbers: boolean }): void {
		if (state.jsonChunks.length > 0) {
			// Собираем JSON из частей
			const jsonString = state.jsonChunks.join('').trim();
			if (jsonString) {
				const detection = CookieFormatDetector.detect(jsonString);
				if (detection && detection.format === 'json') {
					this.addResult(jsonString, detection, results, state, options);
				}
			}
		}
		this.resetJsonState(state);
	}

	/**
	 * Сброс JSON состояния
	 */
	private static resetJsonState(state: ExtractorState): void {
		state.inJson = false;
		state.jsonChunks = [];
		state.jsonLineCount = 0;
		state.braceLevel = 0;
		state.bracketLevel = 0;
		state.inString = false;
		state.escaped = false;
	}

	/**
	 * Добавление результата
	 */
	private static addResult(
		content: string,
		detection: FormatDetectionResult,
		results: FormatDetectionResult[],
		state: ExtractorState,
		options: { includeLineNumbers: boolean },
	): void {
		// Добавляем номер строки если нужно
		if (options.includeLineNumbers) {
			const result = { ...detection };
			(result as any).lineNumber = state.currentLine;
			results.push(result);
		} else {
			// Без копирования если номер строки не нужен
			results.push(detection);
		}
	}
}
