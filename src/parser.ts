import { CookieFormat } from './types';
import type { CookieRaw, ParserConfig, ParseResult, ValidationError } from './types';
import { FileExtractor } from './file-extractor';
import { CookieValidator } from './cookie-validator';
import { NetscapeParser } from './parsers/netscape-parser';
import { SetCookieParser } from './parsers/setcookie-parser';
import { JsonParser } from './parsers/json-parser';
import { StringParser } from './parsers/string-parser';

export class CookieParser {
	static parse(fileContent: string | object, config?: ParserConfig) {
		if (!config) config = {};
		if (typeof config.chunk === 'undefined') config.chunk = 50000;
		if (!Number.isInteger(config.chunk) || config.chunk <= 0) {
			throw new RangeError('chunk must be a positive integer');
		}

		if (typeof fileContent === 'object') {
			fileContent = JSON.stringify(fileContent);
		}

		if (fileContent.charCodeAt(0) === 0xFEFF) fileContent = fileContent.slice(1);

		// Automatically use chunks for large files // >250KB
		if (config.forceChunks || fileContent.length > config.chunk * 5) {
			return this.parseWithChunks(fileContent, config);
		}

		return this.parseHandler(fileContent, config);
	}

	private static parseHandler(fileContent: string, config?: ParserConfig): ParseResult {
		const result: ParseResult = {
			cookies: [],
			errors: [],
			stats: {
				total: 0,
				valid: 0,
				formats: {
					[CookieFormat.SET_COOKIE]: 0,
					[CookieFormat.NETSCAPE]: 0,
					[CookieFormat.JSON]: 0,
					[CookieFormat.COOKIE_STRING]: 0,
				},
			},
		};

		// Извлекаем потенциальные cookie строки
		const detectedLines = FileExtractor.extractCookieLines(fileContent, {
			includeLineNumbers: true,
			maxJsonSize: config?.maxJsonSize,
			onJsonTooLarge: (dropLineNumber, size) => {
				result.errors.push(`Line ${dropLineNumber}: JSON exceeds maxJsonSize (${size} bytes)`);
			},
		});
		let lineNumber = 0;

		for (const detection of detectedLines) {
			lineNumber++;

			if (!detection || !detection.lines) continue;

			const detectionLineNumber = detection.lineNumber ?? lineNumber;

			try {
				const parsedCookies = this.parseByFormat(detection.format, detection.lines[0]!);
				if (parsedCookies) {
					// Убираем лишнюю аллокацию массива - обрабатываем напрямую
					if (Array.isArray(parsedCookies)) {
						// Обрабатываем массив без промежуточного копирования
						for (let i = 0; i < parsedCookies.length; i++) {
							const parsedCookie = parsedCookies[i];
							// Пропускаем undefined значения из массива
							if (!parsedCookie) continue;
							result.stats.total++;
							const validationErrors = CookieValidator.validate(parsedCookie, detectionLineNumber, detection.lines[0]!);
							if (validationErrors.length === 0) {
								result.cookies.push(parsedCookie as CookieRaw);
								result.stats.valid++;
								result.stats.formats[detection.format as CookieFormat]++;
							} else {
								// Добавляем ошибки без создания промежуточного массива
								for (let j = 0; j < validationErrors.length; j++) {
									const err = validationErrors[j];
									if (err && err.error) {
										result.errors.push(`Line ${detectionLineNumber}: ${err.error}`);
									}
								}
							}
						}
						if (detection.format === CookieFormat.JSON) {
							let rawCount = 0;
							try {
								const rawParsed = JSON.parse(detection.lines[0]!);
								rawCount = Array.isArray(rawParsed) ? rawParsed.length : 1;
							} catch {
								rawCount = 0;
							}
							let nonNullCount = 0;
							for (let i = 0; i < parsedCookies.length; i++) {
								if (parsedCookies[i]) nonNullCount++;
							}
							for (let missing = rawCount - nonNullCount; missing > 0; missing--) {
								result.errors.push(`Line ${detectionLineNumber}: Failed to parse - no valid cookie found`);
							}
						}
					} else {
						// Одиночный объект - обрабатываем без создания массива
						result.stats.total++;
						const validationErrors = CookieValidator.validate(parsedCookies, detectionLineNumber, detection.lines[0]!);
						if (validationErrors.length === 0) {
							result.cookies.push(parsedCookies as CookieRaw);
							result.stats.valid++;
							result.stats.formats[detection.format as CookieFormat]++;
						} else {
							for (let j = 0; j < validationErrors.length; j++) {
								const err = validationErrors[j];
								if (err && err.error) {
									result.errors.push(`Line ${detectionLineNumber}: ${err.error}`);
								}
							}
						}
					}
				} else {
					result.errors.push(`Line ${detectionLineNumber}: Failed to parse - no valid cookie found`);
				}
			} catch (error) {
				result.errors.push(`Line ${detectionLineNumber}: Failed to parse - ${error instanceof Error ? error.message : 'Unknown error'}`);
			}
		}

		return result;
	}

	private static parseWithChunks(content: string, config: ParserConfig): ParseResult {
		const chunks = this.splitChunks(content, config.chunk!);
		const finalResult: ParseResult = {
			cookies: [],
			errors: [],
			stats: {
				total: 0,
				valid: 0,
				formats: {
					[CookieFormat.SET_COOKIE]: 0,
					[CookieFormat.NETSCAPE]: 0,
					[CookieFormat.JSON]: 0,
					[CookieFormat.COOKIE_STRING]: 0,
				},
			},
		};

		let globalLineNumber = 0;

		for (const chunk of chunks) {
			const chunkResult = this.parseHandler(chunk, config);

			// Корректируем номера строк в ошибках
			const adjustedErrors = chunkResult.errors.map((error) =>
				error.replace(/Line (\d+):/, (_, lineNum) => `Line ${globalLineNumber + parseInt(lineNum)}:`),
			);

			// Объединяем результаты
			finalResult.cookies.push(...chunkResult.cookies);
			finalResult.errors.push(...adjustedErrors);
			finalResult.stats.total += chunkResult.stats.total;
			finalResult.stats.valid += chunkResult.stats.valid;

			// Объединяем статистику форматов
			Object.keys(chunkResult.stats.formats).forEach((format) => {
				finalResult.stats.formats[format as CookieFormat] += chunkResult.stats.formats[format as CookieFormat];
			});

			// Подсчитываем строки в текущем чанке для корректного номера:
			// смещение — число символов новой строки в предыдущих чанках
			// (trailing newline не создаёт лишнюю строку).
			let newlineCount = 0;
			for (let i = 0; i < chunk.length; i++) {
				if (chunk.charCodeAt(i) === 10) newlineCount++;
			}
			globalLineNumber += newlineCount;
		}

		return finalResult;
	}

	private static parseByFormat(format: CookieFormat, line: string): Partial<CookieRaw> | Partial<CookieRaw>[] | null {
		switch (format) {
			case CookieFormat.SET_COOKIE:
				return SetCookieParser.parse(line);

			case CookieFormat.NETSCAPE:
				return NetscapeParser.parse(line);

			case CookieFormat.JSON:
				return JsonParser.parse(line);

			case CookieFormat.COOKIE_STRING:
				return StringParser.parseToRawArray(line);

			default:
				return null;
		}
	}

	private static *splitChunks(content: string, chunkSize: number): Generator<string> {
		let position = 0;

		while (position < content.length) {
			let end = Math.min(position + chunkSize, content.length);

			// Если не конец файла, ищем безопасное место для разреза
			if (end < content.length) {
				// Ищем ближайший перенос строки НАЗАД от end
				let newlinePos = content.lastIndexOf('\n', end);

				// Если нашли перенос строки в разумных пределах
				if (newlinePos > position && end - newlinePos < 1000) {
					end = newlinePos + 1; // +1 чтобы включить сам \n
				} else {
					// Нет переноса назад в разумных пределах — не резать посреди строки,
					// искать следующий перенос вперёд (или EOF).
					const fwd = content.indexOf('\n', end);
					end = fwd === -1 ? content.length : fwd + 1;
				}
			}

			// JSON-aware extension (RFC 8259 §2): a JSON text may span newlines,
			// so a boundary inside an incomplete JSON value would split the record.
			if (end < content.length) {
				let depth = 0;
				let inString = false;
				let escaped = false;
				const boundary = end;

				for (let i = position; i < content.length; i++) {
					const ch = content.charAt(i);

					if (inString) {
						if (escaped) {
							escaped = false;
						} else if (ch === '\\') {
							escaped = true;
						} else if (ch === '"') {
							inString = false;
						}
					} else if (ch === '"') {
						inString = true;
					} else if (ch === '{' || ch === '[') {
						depth++;
					} else if (ch === '}' || ch === ']') {
						if (depth > 0) depth--;
					}

					if (i === boundary - 1) {
						if (depth === 0 && !inString) break;
					} else if (i >= boundary) {
						if (depth === 0 && !inString) {
							end = i + 1;
							break;
						}
						if (i === content.length - 1) end = content.length;
					}
				}
			}

			yield content.substring(position, end);
			position = end;
		}
	}
}
