import { CookieFormat } from './types';
import type { FormatDetectionResult } from './types';
import { CookieFormatDetector } from './format-detector';

interface ExtractorOptions {
	includeLineNumbers?: boolean;
	maxJsonSize?: number;
	onJsonTooLarge?: (lineNumber: number, size: number) => void;
}

export class FileExtractor {
	private static readonly DEFAULT_MAX_JSON_SIZE = 10 * 1024 * 1024;

	/**
	 * Ультра-быстрый экстрактор
	 * Минимум операций, максимум скорости
	 */
	static extractCookieLines(fileContent: string, options: ExtractorOptions = {}): FormatDetectionResult[] {
		const { includeLineNumbers = false, maxJsonSize = this.DEFAULT_MAX_JSON_SIZE, onJsonTooLarge } = options;

		const results: FormatDetectionResult[] = [];
		const len = fileContent.length;

		let lineStart = 0;
		let lineNumber = 1;
		let jsonStart = -1;
		let jsonStartLine = 1;
		let jsonBraceCount = 0;
		let jsonBracketCount = 0;
		let inJsonString = false;
		let jsonEscaped = false;
		let lookaheadJsonStart = -1;
		let lookaheadCompletes = false;
		let inBlockComment = false;
		let inHtmlComment = false;

		// Один проход по всему контенту
		for (let i = 0; i <= len; i++) {
			// Проверяем конец строки или файла
			if (i === len || fileContent.charCodeAt(i) === 10 || fileContent.charCodeAt(i) === 13) {
				// Обрабатываем строку только если она не пустая
				if (i > lineStart) {
					// Быстрый trim
					let start = lineStart;
					let end = i;

					while (start < end && (fileContent.charCodeAt(start) === 32 || fileContent.charCodeAt(start) === 9 || fileContent.charCodeAt(start) === 65279)) start++;
					while (end > start && (fileContent.charCodeAt(end - 1) === 32 || fileContent.charCodeAt(end - 1) === 9)) end--;

					// Конец без обрезки хвостовых табов (только пробелы): завершающий таб
					// задаёт пустое поле value в Netscape-строке.
					let endWithTabs = i;
					while (endWithTabs > start && fileContent.charCodeAt(endWithTabs - 1) === 32) endWithTabs--;

					if (start < end) {
						let firstChar = fileContent.charCodeAt(start);

						// Быстрая проверка на наличие =
						let hasEquals = false;
						for (let j = start; j < end; j++) {
							if (fileContent.charCodeAt(j) === 61) {
								// =
								hasEquals = true;
								break;
							}
						}

						// Комментарии: состояния блочного/HTML-комментария и остаток в той же строке
						let skipLine = false;
						if (jsonStart < 0) {
							let checkingComment = true;
							while (checkingComment && start < end) {
								checkingComment = false;
								if (inBlockComment) {
									let closeIndex = -1;
									for (let j = start; j + 1 < end; j++) {
										if (fileContent.charCodeAt(j) === 42 && fileContent.charCodeAt(j + 1) === 47) {
											closeIndex = j;
											break;
										}
									}
									if (closeIndex === -1) {
										skipLine = true;
										break;
									}
									inBlockComment = false;
									start = closeIndex + 2;
								} else if (inHtmlComment) {
									let closeIndex = -1;
									for (let j = start; j + 2 < end; j++) {
										if (
											fileContent.charCodeAt(j) === 45 &&
											fileContent.charCodeAt(j + 1) === 45 &&
											fileContent.charCodeAt(j + 2) === 62
										) {
											closeIndex = j;
											break;
										}
									}
									if (closeIndex === -1) {
										skipLine = true;
										break;
									}
									inHtmlComment = false;
									start = closeIndex + 3;
								} else if (end - start >= 2 && fileContent.charCodeAt(start) === 47 && fileContent.charCodeAt(start + 1) === 42) {
									let closeIndex = -1;
									for (let j = start + 2; j + 1 < end; j++) {
										if (fileContent.charCodeAt(j) === 42 && fileContent.charCodeAt(j + 1) === 47) {
											closeIndex = j;
											break;
										}
									}
									if (closeIndex === -1) {
										inBlockComment = true;
										skipLine = true;
										break;
									}
									start = closeIndex + 2;
								} else if (
									end - start >= 4 &&
									fileContent.charCodeAt(start) === 60 &&
									fileContent.charCodeAt(start + 1) === 33 &&
									fileContent.charCodeAt(start + 2) === 45 &&
									fileContent.charCodeAt(start + 3) === 45
								) {
									let closeIndex = -1;
									for (let j = start + 2; j + 2 < end; j++) {
										if (
											fileContent.charCodeAt(j) === 45 &&
											fileContent.charCodeAt(j + 1) === 45 &&
											fileContent.charCodeAt(j + 2) === 62
										) {
											closeIndex = j;
											break;
										}
									}
									if (closeIndex === -1) {
										inHtmlComment = true;
										skipLine = true;
										break;
									}
									start = closeIndex + 3;
								} else {
									break;
								}

								while (start < end && (fileContent.charCodeAt(start) === 32 || fileContent.charCodeAt(start) === 9 || fileContent.charCodeAt(start) === 65279)) start++;
								if (start >= end) {
									skipLine = true;
									break;
								}
								checkingComment = true;
							}
							if (!skipLine && start < end) firstChar = fileContent.charCodeAt(start);
						}

						// Обработка продолжения JSON
						if (jsonStart >= 0) {
							// Проверяем, не выглядит ли эта строка как обычная cookie
							let looksLikeCookie = false;
							let interruptsAsSingleLineJson = false;
							if (hasEquals) {
								// Если есть = и нет JSON символов в начале, вероятно это cookie
								looksLikeCookie =
									firstChar !== 123 &&
									firstChar !== 125 && // не { }
									firstChar !== 91 &&
									firstChar !== 93 && // не [ ]
									firstChar !== 34 &&
									firstChar !== 44; // не " ,
							}

							if (!looksLikeCookie) {
								// Строгая Netscape-строка без '=' тоже прерывает усечённый JSON.
								if (this.isStrictNetscape(fileContent.substring(start, endWithTabs))) {
									looksLikeCookie = true;
								} else if ((firstChar === 123 || firstChar === 91) && fileContent.charCodeAt(end - 1) !== 44) {
									// Завершённая однострочная JSON-запись: баланс {}/[] возвращается в 0
									// вне строки (с учётом экранирования), и строка не заканчивается запятой.
									let braces = 0;
									let brackets = 0;
									let inStr = false;
									let escaped = false;
									for (let j = start; j < end; j++) {
										const char = fileContent.charCodeAt(j);
										if (escaped) {
											escaped = false;
											continue;
										}
										if (char === 92 && inStr) {
											escaped = true;
											continue;
										}
										if (char === 34) {
											inStr = !inStr;
											continue;
										}
										if (!inStr) {
											if (char === 123) braces++;
											else if (char === 125) braces--;
											else if (char === 91) brackets++;
											else if (char === 93) brackets--;
										}
									}
									if (!inStr && braces === 0 && brackets === 0) {
										// Не прерывать валидное продолжение: после ':'/'[' '{'/'[' — значение/элемент,
										// после ',' — только если это следующий элемент массива (верх стека '[').
										// Такое продолжение прерывать лишь если открытый JSON так и не закроется.
										let prevChar = 0;
										for (let p = start - 1; p >= jsonStart; p--) {
											const prev = fileContent.charCodeAt(p);
											if (prev !== 32 && prev !== 9 && prev !== 10 && prev !== 13) {
												prevChar = prev;
												break;
											}
										}
										let legitimateContinuation = false;
										if (!inJsonString) {
											if (prevChar === 58 || prevChar === 91) {
												legitimateContinuation = true;
											} else if (prevChar === 44) {
												const stack: number[] = [];
												let scanInStr = false;
												let scanEscaped = false;
												for (let j = jsonStart; j < start; j++) {
													const scanChar = fileContent.charCodeAt(j);
													if (scanEscaped) {
														scanEscaped = false;
														continue;
													}
													if (scanChar === 92 && scanInStr) {
														scanEscaped = true;
														continue;
													}
													if (scanChar === 34) {
														scanInStr = !scanInStr;
														continue;
													}
													if (!scanInStr) {
														if (scanChar === 123 || scanChar === 91) stack.push(scanChar);
														else if ((scanChar === 125 || scanChar === 93) && stack.length > 0) stack.pop();
													}
												}
												legitimateContinuation = stack[stack.length - 1] === 91;
											}
										}

										let interrupt = !legitimateContinuation;
										if (legitimateContinuation) {
											let completes: boolean;
											if (lookaheadJsonStart === jsonStart) {
												completes = lookaheadCompletes;
											} else {
												completes = false;
												let depthBrace = jsonBraceCount + braces;
												let depthBracket = jsonBracketCount + brackets;
												if (depthBrace === 0 && depthBracket === 0) {
													completes = true;
												} else {
													let scanInStr = false;
													let scanEscaped = false;
													for (let j = end; j < len; j++) {
														const scanChar = fileContent.charCodeAt(j);
														if (scanEscaped) {
															scanEscaped = false;
															continue;
														}
														if (scanChar === 92 && scanInStr) {
															scanEscaped = true;
															continue;
														}
														if (scanChar === 34) {
															scanInStr = !scanInStr;
															continue;
														}
														if (!scanInStr) {
															if (scanChar === 123) depthBrace++;
															else if (scanChar === 125) depthBrace--;
															else if (scanChar === 91) depthBracket++;
															else if (scanChar === 93) depthBracket--;
															if (depthBrace === 0 && depthBracket === 0) {
																completes = true;
																break;
															}
														}
													}
												}
												lookaheadJsonStart = jsonStart;
												lookaheadCompletes = completes;
											}
											interrupt = !completes;
										}

										if (interrupt) {
											looksLikeCookie = true;
											interruptsAsSingleLineJson = true;
										}
									}
								}
							}

							if (looksLikeCookie) {
								// Прерываем JSON парсинг, добавляем то что есть
								if (jsonStart < lineStart) {
									const jsonSize = lineStart - 1 - jsonStart;
									if (jsonSize <= maxJsonSize) {
										const jsonStr = fileContent.substring(jsonStart, lineStart - 1);
										this.addResult(results, CookieFormat.JSON, jsonStr, jsonStartLine, includeLineNumbers);
									} else {
										onJsonTooLarge?.(jsonStartLine, jsonSize);
									}
								}
								jsonStart = -1;
								jsonBraceCount = 0;
								jsonBracketCount = 0;
								inJsonString = false;
								jsonEscaped = false;

								if (interruptsAsSingleLineJson) {
									// Свежая строка по обычному пути для JSON-начала: завершённый однострочный JSON.
									const singleLineJsonSize = end - start;
									if (singleLineJsonSize <= maxJsonSize) {
										const line = fileContent.substring(start, end);
										this.addResult(results, CookieFormat.JSON, line, lineNumber, includeLineNumbers);
									} else {
										onJsonTooLarge?.(lineNumber, singleLineJsonSize);
									}
								} else {
									// Обрабатываем текущую строку как обычную
									this.processNormalLine(fileContent, start, end, endWithTabs, results, lineNumber, includeLineNumbers);
								}
							} else {
								// Обновляем счетчики JSON для текущей строки
								for (let j = start; j < end; j++) {
									const char = fileContent.charCodeAt(j);

									if (jsonEscaped) {
										jsonEscaped = false;
										continue;
									}

									if (char === 92 && inJsonString) {
										// \
										jsonEscaped = true;
										continue;
									}

									if (char === 34) {
										// "
										inJsonString = !inJsonString;
										continue;
									}

									if (!inJsonString) {
										if (char === 123) jsonBraceCount++; // {
										else if (char === 125) jsonBraceCount--; // }
										else if (char === 91) jsonBracketCount++; // [
										else if (char === 93) jsonBracketCount--; // ]
									}
								}

								// Проверяем завершение JSON
								if (!inJsonString && jsonBraceCount === 0 && jsonBracketCount === 0) {
									if (end - jsonStart <= maxJsonSize) {
										const jsonStr = fileContent.substring(jsonStart, end);
										this.addResult(results, CookieFormat.JSON, jsonStr, jsonStartLine, includeLineNumbers);
									} else {
										onJsonTooLarge?.(jsonStartLine, end - jsonStart);
									}
									jsonStart = -1;
								}
							}
						}
						// Проверка на комментарий
						else if (skipLine) {
							// Строка целиком внутри комментария или после закрывающего маркера пуста
						} else if (firstChar === 35) {
							// #
							// Проверяем точный префикс #HttpOnly_
							if (fileContent.startsWith('#HttpOnly_', start)) {
								// Это Netscape с HttpOnly только при строгой Netscape-форме
								// (с завершающим табом — пустой value)
								const line = fileContent.substring(start, endWithTabs);
								// splitFields в хелпере схлопывает завершающий таб (пустое поле
								// value, 0008): для такой строки проверяем хелпер с плейсхолдером
								// вместо пустого поля, только если tab-split даёт ровно 7 полей.
								const isStrict =
									this.isStrictNetscape(line) ||
									(line.endsWith('\t') &&
										line.slice(10).split('\t').length === 7 &&
										this.isStrictNetscape(line + 'x'));
								if (isStrict) {
									this.addResult(results, CookieFormat.NETSCAPE, line, lineNumber, includeLineNumbers);
								}
							}
							// Иначе это комментарий - пропускаем
						} else if (firstChar === 47) {
							// / в начале строки: комментарий или путь, cookie так не начинается
						}
						// JSON начало
						else if (firstChar === 123 || firstChar === 91) {
							// { или [
							const lastChar = fileContent.charCodeAt(end - 1);

							// Проверяем однострочный JSON
							let isComplete = false;
							let braces = 0;
							let brackets = 0;
							let inStr = false;
							let escaped = false;

							for (let j = start; j < end; j++) {
								const char = fileContent.charCodeAt(j);

								if (escaped) {
									escaped = false;
									continue;
								}

								if (char === 92 && inStr) {
									// \
									escaped = true;
									continue;
								}

								if (char === 34) {
									// "
									inStr = !inStr;
									continue;
								}

								if (!inStr) {
									if (char === 123) braces++;
									else if (char === 125) braces--;
									else if (char === 91) brackets++;
									else if (char === 93) brackets--;
								}
							}

							isComplete = !inStr && braces === 0 && brackets === 0;

							if (isComplete) {
								// Однострочный JSON
								const jsonSize = end - start;
								if (jsonSize <= maxJsonSize) {
									const line = fileContent.substring(start, end);
									this.addResult(results, CookieFormat.JSON, line, lineNumber, includeLineNumbers);
								} else {
									onJsonTooLarge?.(lineNumber, jsonSize);
								}
							} else {
								// Начало многострочного JSON
								jsonStart = start;
								jsonStartLine = lineNumber;
								jsonBraceCount = braces;
								jsonBracketCount = brackets;
								inJsonString = inStr;
								jsonEscaped = false;
							}
						}
						// Обычная строка
						else {
							this.processNormalLine(fileContent, start, end, endWithTabs, results, lineNumber, includeLineNumbers);
						}
					}
				}

				// Переход на следующую строку
				if (i < len - 1 && fileContent.charCodeAt(i) === 13 && fileContent.charCodeAt(i + 1) === 10) {
					i++; // Skip \n in \r\n
				}
				lineNumber++;
				lineStart = i + 1;
			}
		}

		// Незавершенный JSON - пробуем его все равно добавить
		if (jsonStart >= 0 && jsonStart < len) {
			const jsonSize = len - jsonStart;
			if (jsonSize <= maxJsonSize) {
				const jsonStr = fileContent.substring(jsonStart, len);
				// Даже если JSON не завершен, добавляем его для попытки парсинга
				this.addResult(results, CookieFormat.JSON, jsonStr, jsonStartLine, includeLineNumbers);
			} else {
				onJsonTooLarge?.(jsonStartLine, jsonSize);
			}
		}

		return results;
	}

	/**
	 * Быстрая обработка обычной строки
	 * Оптимизировано: используем indexOf вместо charCodeAt циклов
	 */
	private static processNormalLine(
		content: string,
		start: number,
		end: number,
		endWithTabs: number,
		results: FormatDetectionResult[],
		lineNumber: number,
		includeLineNumbers: boolean,
	): void {
		const line = content.substring(start, end);
		// Та же строка с завершающим табом: нужна Netscape-детекции и парсеру (пустой value).
		const lineWithTrailingTabs = content.substring(start, endWithTabs);
		
		// Используем indexOf вместо цикла charCodeAt для поиска '='
		const hasEquals = line.indexOf('=') !== -1;
		
		// Определяем формат
		let format: CookieFormat | null = null;

		// splitFields схлопывает завершающий таб (пустое последнее поле): для такой строки
		// проверяем хелпер с плейсхолдером вместо пустого поля, как в ветке #HttpOnly_.
		const isStrictNetscape =
			this.isStrictNetscape(line) ||
			(lineWithTrailingTabs.endsWith('\t') && this.isStrictNetscape(lineWithTrailingTabs + 'x'));

		if (isStrictNetscape) {
			format = CookieFormat.NETSCAPE;
		} else if (hasEquals) {
			format =
				!line.includes(';') || CookieFormatDetector.hasSetCookieAttributes(line)
					? CookieFormat.SET_COOKIE
					: CookieFormat.COOKIE_STRING;
		}

		if (format) {
			// Netscape-строке нужен завершающий таб (пустой value); остальные форматы — как раньше.
			const resultLine = format === CookieFormat.NETSCAPE ? lineWithTrailingTabs : line;
			this.addResult(results, format, resultLine, lineNumber, includeLineNumbers);
		}
	}

	/**
	 * Строгая проверка Netscape: 7 полей, поля [1] и [3] — TRUE/FALSE
	 */
	private static isStrictNetscape(line: string): boolean {
		const cleanLine = line.startsWith('#HttpOnly_') ? line.slice(10) : line;
		const fields = this.splitFields(cleanLine);
		return (
			fields.length === 7 &&
			(fields[1] === 'TRUE' || fields[1] === 'FALSE') &&
			(fields[3] === 'TRUE' || fields[3] === 'FALSE')
		);
	}

	/**
	 * Разбивает строку на поля по пробелам/табам
	 */
	private static splitFields(line: string): string[] {
		const fields: string[] = [];
		let fieldStart = 0;
		let inField = false;

		for (let i = 0; i <= line.length; i++) {
			const char = i < line.length ? line.charCodeAt(i) : 0;
			const isWhitespace = char === 0x09 || char === 0x20; // tab или space

			if (!isWhitespace && !inField) {
				fieldStart = i;
				inField = true;
			} else if ((isWhitespace || i === line.length) && inField) {
				fields.push(line.slice(fieldStart, i));
				inField = false;
			}
		}

		return fields;
	}

	/**
	 * Добавление результата
	 */
	private static addResult(results: FormatDetectionResult[], format: CookieFormat, line: string, lineNumber: number, includeLineNumbers: boolean): void {
		const result: FormatDetectionResult = {
			format,
			lines: [line],
		};

		if (includeLineNumbers) {
			result.lineNumber = lineNumber;
		}

		results.push(result);
	}
}
