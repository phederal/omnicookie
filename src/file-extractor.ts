import { CookieFormatDetector } from './format-detector';
import type { FormatDetectionResult } from './types';

export class FileExtractor {
	static extractCookieLines(fileContent: string): FormatDetectionResult[] {
		const results: FormatDetectionResult[] = [];
		const seenContent = new Set<string>(); // Дедупликация по контенту

		// 1. Ищем однострочные JSON в любом месте текста
		this.extractInlineJson(fileContent, results, seenContent);

		// 2. Ищем многострочные JSON блоки
		this.extractMultilineJson(fileContent, results, seenContent);

		// 3. Ищем Set-Cookie и Netscape форматы построчно
		this.extractLineFormats(fileContent, results, seenContent);

		return results;
	}

	private static extractInlineJson(content: string, results: FormatDetectionResult[], seenContent: Set<string>): void {
		// console.log(
		// 	'Content lines:',
		// 	content.split(/\r?\n/).map((line) => line.trim()),
		// );

		let lineStart = 0;

		for (let i = 0; i <= content.length; i++) {
			if (i === content.length || content[i] === '\n' || content[i] === '\r') {
				if (i > lineStart) {
					// Проверяем первый непробельный символ без trim
					let firstChar = -1;
					for (let j = lineStart; j < i; j++) {
						const char = content.charCodeAt(j);
						if (char !== 0x20 && char !== 0x09) {
							// не пробел и не таб
							firstChar = char;
							break;
						}
					}

					if (firstChar === 0x7b || firstChar === 0x5b) {
						// { или [
						const line = content.slice(lineStart, i).trim();
						if (line.length > 0) {
							this.tryParseJson(line, results, seenContent);
						}
					}
				}

				// Пропускаем \r\n
				if (i < content.length - 1 && content[i] === '\r' && content[i + 1] === '\n') {
					i++;
				}
				lineStart = i + 1;
			}
		}
	}

	private static extractMultilineJson(content: string, results: FormatDetectionResult[], seenContent: Set<string>): void {
		const lines = content.split(/\r?\n/);
		let jsonBuffer = '';
		let braceLevel = 0;
		let bracketLevel = 0;
		let inJson = false;
		let inString = false;
		let escaped = false;

		for (const line of lines) {
			for (let i = 0; i < line.length; i++) {
				const char = line[i];

				if (escaped) {
					escaped = false;
					jsonBuffer += char;
					continue;
				}

				if (char === '\\' && inString) {
					escaped = true;
					jsonBuffer += char;
					continue;
				}

				if (char === '"' && !escaped) {
					inString = !inString;
					jsonBuffer += char;
					continue;
				}

				if (inString) {
					jsonBuffer += char;
					continue;
				}

				if (char === '{') {
					if (!inJson) {
						inJson = true;
						jsonBuffer = char;
					} else {
						jsonBuffer += char;
					}
					braceLevel++;
				} else if (char === '[') {
					if (!inJson) {
						inJson = true;
						jsonBuffer = char;
					} else {
						jsonBuffer += char;
					}
					bracketLevel++;
				} else if (char === '}') {
					jsonBuffer += char;
					braceLevel--;
					if (braceLevel === 0 && bracketLevel === 0 && inJson) {
						this.tryParseJson(jsonBuffer, results, seenContent);
						inJson = false;
						jsonBuffer = '';
					}
				} else if (char === ']') {
					jsonBuffer += char;
					bracketLevel--;
					if (braceLevel === 0 && bracketLevel === 0 && inJson) {
						this.tryParseJson(jsonBuffer, results, seenContent);
						inJson = false;
						jsonBuffer = '';
					}
				} else if (inJson) {
					jsonBuffer += char;
				}
			}

			if (inJson) {
				jsonBuffer += '\n';
			}
		}
	}

	private static extractLineFormats(content: string, results: FormatDetectionResult[], seenContent: Set<string>): void {
		const lines = content.split(/\r?\n/);

		for (const line of lines) {
			const trimmed = line.trim();
			if (!trimmed) continue;

			// Проверяем дублирование
			if (!seenContent.has(trimmed)) {
				const detection = CookieFormatDetector.detect(trimmed);
				if (detection && (detection.format === 'set-cookie' || detection.format === 'netscape')) {
					seenContent.add(trimmed);
					results.push({
						...detection,
						lines: [trimmed],
					});
				}
			}
		}
	}

	private static tryParseJson(jsonString: string, results: FormatDetectionResult[], seenContent: Set<string>): void {
		try {
			JSON.parse(jsonString);

			// Проверяем дублирование
			if (!seenContent.has(jsonString)) {
				const detection = CookieFormatDetector.detect(jsonString);
				if (detection) {
					seenContent.add(jsonString);
					results.push({
						...detection,
						lines: [jsonString],
					});
				}
			}
		} catch {
			// Не валидный JSON
		}
	}
}
