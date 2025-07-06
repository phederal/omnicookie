import { CookieFormat } from './types';
import type { FormatDetectionResult } from './types';
import { WasmCookieDetector } from './wasm/wasm-detector';

export class CookieFormatDetector {
	private static wasmInitialized = false;
	private static wasmAvailable = false;
	private static initStarted = false;

	/**
	 * Инициализация WASM модуля (опционально для производительности)
	 */
	static async wasm(): Promise<void> {
		if (!this.wasmInitialized) {
			await WasmCookieDetector.init();
			this.wasmInitialized = true;
			this.wasmAvailable = WasmCookieDetector.isAvailable();
		}
	}

	/**
	 * Определяет формат cookie строки
	 * Упрощенная версия - только определение формата без валидации
	 */
	static detect(line: string): FormatDetectionResult | null {
		const trimmed = line.trim();
		if (trimmed.length === 0) return null;

		// Быстрый путь для очевидных случаев
		if (trimmed[0] === '{' || trimmed[0] === '[') {
			return { format: CookieFormat.JSON, lines: [line] };
		}

		// Быстрая проверка SetCookie
		if (trimmed.includes('=') && trimmed.includes(';')) {
			return { format: CookieFormat.SET_COOKIE, lines: [line] };
		}

		// Инициализация WASM при первом вызове (фоновая)
		if (!this.initStarted) {
			this.initStarted = true;
			queueMicrotask(async () => {
				try {
					await WasmCookieDetector.init();
					this.wasmInitialized = true;
					this.wasmAvailable = WasmCookieDetector.isAvailable();
				} catch (error) {
					console.warn('WASM background init failed:', error);
				}
			});
		}

		// WASM путь если доступен
		if (this.wasmAvailable) {
			const wasmResult = WasmCookieDetector.detect(trimmed);
			if (wasmResult) return wasmResult;
		}

		return this.detectFallback(trimmed);
	}

	/**
	 * TypeScript fallback - упрощенная версия
	 */
	private static detectFallback(line: string): FormatDetectionResult | null {
		// Быстрое исключение комментариев
		if (this.isComment(line)) return null;

		// 1. Проверяем JSON (самый простой для определения)
		if (this.looksLikeJson(line)) {
			return {
				format: CookieFormat.JSON,
				lines: [line],
			};
		}

		// 2. Проверяем Netscape (строгая структура с 7 полями)
		if (this.looksLikeNetscape(line)) {
			return {
				format: CookieFormat.NETSCAPE,
				lines: [line],
			};
		}

		// 3. Проверяем SetCookie (содержит = и не подходит под другие форматы)
		if (this.looksLikeSetCookie(line)) {
			return {
				format: CookieFormat.SET_COOKIE,
				lines: [line],
			};
		}

		return null;
	}

	/**
	 * Проверяет является ли строка комментарием
	 */
	private static isComment(line: string): boolean {
		const firstChar = line.charCodeAt(0);

		// # комментарии (кроме #HttpOnly_)
		if (firstChar === 0x23) {
			// '#'
			return !line.startsWith('#HttpOnly_');
		}

		// // или /* комментарии
		if (firstChar === 0x2f && line.length > 1) {
			// '/'
			const secondChar = line.charCodeAt(1);
			return secondChar === 0x2f || secondChar === 0x2a; // '//' или '/*'
		}

		// HTML комментарии
		return line.startsWith('<!--');
	}

	/**
	 * Быстрая проверка на JSON-подобную структуру
	 */
	private static looksLikeJson(line: string): boolean {
		const firstChar = line.charCodeAt(0);
		const lastChar = line.charCodeAt(line.length - 1);

		return (
			(firstChar === 0x7b && lastChar === 0x7d) || // {...}
			(firstChar === 0x5b && lastChar === 0x5d) // [...]
		);
	}

	/**
	 * Проверка на Netscape формат (7 полей разделенных табами/пробелами)
	 */
	private static looksLikeNetscape(line: string): boolean {
		// Убираем #HttpOnly_ префикс если есть
		const cleanLine = line.startsWith('#HttpOnly_') ? line.slice(10) : line;

		// Считаем поля
		const fields = this.splitFields(cleanLine);

		// Netscape всегда имеет ровно 7 полей
		return fields.length === 7;
	}

	/**
	 * Проверка на SetCookie формат
	 */
	private static looksLikeSetCookie(line: string): boolean {
		// Должен содержать хотя бы один знак =
		return line.includes('=');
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
}
