// Рабочий экстрактор проходит все тесты
import { CookieFormatDetector } from './format-detector';
import type { FormatDetectionResult } from './types';

interface ExtractorOptions {
	includeLineNumbers?: boolean;
	maxJsonSize?: number;
}

export class FileExtractor {
	private static readonly DEFAULT_MAX_JSON_SIZE = 10 * 1024 * 1024; // 10MB
	private static readonly LF = 0x0a; // \n
	private static readonly CR = 0x0d; // \r
	private static readonly TAB = 0x09;
	private static readonly SPACE = 0x20;
	private static readonly OPEN_BRACE = 0x7b; // {
	private static readonly CLOSE_BRACE = 0x7d; // }
	private static readonly OPEN_BRACKET = 0x5b; // [
	private static readonly CLOSE_BRACKET = 0x5d; // ]
	private static readonly QUOTE = 0x22; // "
	private static readonly BACKSLASH = 0x5c; // \
	private static readonly EQUALS = 0x3d; // =
	private static readonly HASH = 0x23; // #

	/**
	 * Оптимизированный экстрактор - работает с Buffer напрямую
	 */
	static extractCookieLines(fileContent: string, options: ExtractorOptions = {}): FormatDetectionResult[] {
		const { includeLineNumbers = false, maxJsonSize = this.DEFAULT_MAX_JSON_SIZE } = options;

		// Конвертируем в Buffer для эффективной работы
		const buffer = Buffer.from(fileContent);
		const len = buffer.length;
		const results: FormatDetectionResult[] = [];

		let pos = 0;
		let lineNumber = 1;
		let jsonStart = -1;
		let jsonDepth = 0;
		let inString = false;
		let escaped = false;

		while (pos < len) {
			// Находим конец строки
			let lineEnd = pos;
			while (lineEnd < len && buffer[lineEnd] !== this.LF && buffer[lineEnd] !== this.CR) {
				lineEnd++;
			}

			// Обрабатываем строку
			if (jsonStart >= 0) {
				// Продолжаем парсинг JSON
				this.updateJsonState(buffer, pos, lineEnd, { inString, escaped, jsonDepth }, (state) => {
					inString = state.inString;
					escaped = state.escaped;
					jsonDepth = state.jsonDepth;
				});

				// Проверяем завершение JSON
				if (jsonDepth === 0 && !inString) {
					const jsonEnd = lineEnd;
					if (jsonEnd - jsonStart <= maxJsonSize) {
						const jsonStr = buffer.subarray(jsonStart, jsonEnd).toString('utf8');
						const detection = CookieFormatDetector.detect(jsonStr);
						if (detection) {
							this.addResult(detection, results, lineNumber - this.countNewlines(buffer, jsonStart, pos), includeLineNumbers);
						}
					}
					jsonStart = -1;
				}
			} else {
				// Обрабатываем обычную строку
				const result = this.processNormalLine(buffer, pos, lineEnd, lineNumber, includeLineNumbers);
				if (result) {
					if (result.isJsonStart) {
						jsonStart = pos;
						jsonDepth = result.jsonDepth!;
						inString = false;
						escaped = false;
					} else {
						results.push(result.detection!);
					}
				}
			}

			// Переходим на следующую строку
			pos = lineEnd;
			if (pos < len) {
				if (buffer[pos] === this.CR && pos + 1 < len && buffer[pos + 1] === this.LF) {
					pos += 2; // \r\n
				} else {
					pos++; // \n или \r
				}
				lineNumber++;
			}
		}

		// Обработка незавершенного JSON
		if (jsonStart >= 0 && jsonStart < len) {
			const jsonStr = buffer.subarray(jsonStart, len).toString('utf8');
			const detection = CookieFormatDetector.detect(jsonStr);
			if (detection) {
				this.addResult(detection, results, lineNumber - this.countNewlines(buffer, jsonStart, len), includeLineNumbers);
			}
		}

		return results;
	}

	/**
	 * Обработка обычной (не JSON) строки
	 */
	private static processNormalLine(
		buffer: Buffer,
		start: number,
		end: number,
		lineNumber: number,
		includeLineNumbers: boolean,
	): { detection?: FormatDetectionResult; isJsonStart?: boolean; jsonDepth?: number } | null {
		// Пропускаем пустые строки
		const trimmed = this.getTrimmedBounds(buffer, start, end);
		if (trimmed.start >= trimmed.end) return null;

		const firstChar = buffer[trimmed.start];

		// Проверка на комментарий
		if (this.isComment(buffer, trimmed.start, trimmed.end)) return null;

		// Проверка на начало JSON
		if (firstChar === this.OPEN_BRACE || firstChar === this.OPEN_BRACKET) {
			const str = buffer.subarray(trimmed.start, trimmed.end).toString('utf8');

			// Пробуем как однострочный JSON
			const detection = CookieFormatDetector.detect(str);
			if (detection && detection.format === 'json') {
				const result: FormatDetectionResult = { ...detection };
				if (includeLineNumbers) (result as any).lineNumber = lineNumber;
				return { detection: result };
			}

			// Начинаем многострочный JSON
			return { isJsonStart: true, jsonDepth: 1 };
		}

		// Обычная cookie строка
		const str = buffer.subarray(trimmed.start, trimmed.end).toString('utf8');
		const detection = CookieFormatDetector.detect(str);
		if (detection) {
			const result: FormatDetectionResult = { ...detection };
			if (includeLineNumbers) (result as any).lineNumber = lineNumber;
			return { detection: result };
		}

		return null;
	}

	/**
	 * Обновление состояния JSON парсера
	 */
	private static updateJsonState(
		buffer: Buffer,
		start: number,
		end: number,
		state: { inString: boolean; escaped: boolean; jsonDepth: number },
		updateCallback: (state: { inString: boolean; escaped: boolean; jsonDepth: number }) => void,
	): void {
		let { inString, escaped, jsonDepth } = state;

		for (let i = start; i < end; i++) {
			const char = buffer[i];

			if (escaped) {
				escaped = false;
				continue;
			}

			if (char === this.BACKSLASH && inString) {
				escaped = true;
				continue;
			}

			if (char === this.QUOTE) {
				inString = !inString;
				continue;
			}

			if (!inString) {
				if (char === this.OPEN_BRACE || char === this.OPEN_BRACKET) {
					jsonDepth++;
				} else if (char === this.CLOSE_BRACE || char === this.CLOSE_BRACKET) {
					jsonDepth--;
				}
			}
		}

		updateCallback({ inString, escaped, jsonDepth });
	}

	/**
	 * Получение границ строки без пробелов
	 */
	private static getTrimmedBounds(buffer: Buffer, start: number, end: number): { start: number; end: number } {
		// Trim start
		while (start < end) {
			const char = buffer[start];
			if (char !== this.SPACE && char !== this.TAB && char !== this.CR && char !== this.LF) break;
			start++;
		}

		// Trim end
		while (end > start) {
			const char = buffer[end - 1];
			if (char !== this.SPACE && char !== this.TAB && char !== this.CR && char !== this.LF) break;
			end--;
		}

		return { start, end };
	}

	/**
	 * Проверка на комментарий
	 */
	private static isComment(buffer: Buffer, start: number, end: number): boolean {
		if (start >= end) return false;

		const firstChar = buffer[start];

		// # комментарии (кроме #HttpOnly_)
		if (firstChar === this.HASH) {
			if (end - start >= 10) {
				// Проверяем #HttpOnly_
				return !(
					(
						buffer[start + 1] === 0x48 && // H
						buffer[start + 2] === 0x74 && // t
						buffer[start + 3] === 0x74 && // t
						buffer[start + 4] === 0x70 && // p
						buffer[start + 5] === 0x4f && // O
						buffer[start + 6] === 0x6e && // n
						buffer[start + 7] === 0x6c && // l
						buffer[start + 8] === 0x79 && // y
						buffer[start + 9] === 0x5f
					) // _
				);
			}
			return true;
		}

		// // или /* комментарии
		if (firstChar === 0x2f && end - start > 1) {
			const secondChar = buffer[start + 1];
			return secondChar === 0x2f || secondChar === 0x2a;
		}

		// <!-- HTML комментарии
		if (end - start >= 4) {
			return (
				buffer[start] === 0x3c && // <
				buffer[start + 1] === 0x21 && // !
				buffer[start + 2] === 0x2d && // -
				buffer[start + 3] === 0x2d
			); // -
		}

		return false;
	}

	/**
	 * Подсчет переносов строк в диапазоне
	 */
	private static countNewlines(buffer: Buffer, start: number, end: number): number {
		let count = 0;
		for (let i = start; i < end; i++) {
			if (buffer[i] === this.LF) count++;
		}
		return count;
	}

	/**
	 * Добавление результата с опциональным номером строки
	 */
	private static addResult(detection: FormatDetectionResult, results: FormatDetectionResult[], lineNumber: number, includeLineNumbers: boolean): void {
		if (includeLineNumbers) {
			const result = { ...detection };
			(result as any).lineNumber = lineNumber;
			results.push(result);
		} else {
			results.push(detection);
		}
	}
}
