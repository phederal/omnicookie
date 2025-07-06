// tests/benchmark/benchmark-runner.ts

export interface BenchmarkResult {
	name: string;
	iterations: number;
	totalTime: number;
	avgTime: number;
	opsPerSec: number;
	memoryUsed?: number;
}

export interface BenchmarkOptions {
	name: string;
	iterations?: number;
	warmup?: boolean;
	measureMemory?: boolean;
}

export class BenchmarkRunner {
	private results: BenchmarkResult[] = [];

	async run(fn: () => void | Promise<void>, options: BenchmarkOptions): Promise<BenchmarkResult> {
		const iterations = options.iterations || 1000;

		// Прогрев
		if (options.warmup !== false) {
			for (let i = 0; i < Math.min(100, iterations / 10); i++) {
				await fn();
			}
		}

		// Сборка мусора перед замером
		if (global.gc) {
			global.gc();
		}

		const memBefore = options.measureMemory ? process.memoryUsage().heapUsed : 0;
		const startTime = performance.now();

		// Основной цикл
		for (let i = 0; i < iterations; i++) {
			await fn();
		}

		const endTime = performance.now();
		const memAfter = options.measureMemory ? process.memoryUsage().heapUsed : 0;

		const totalTime = endTime - startTime;
		const avgTime = totalTime / iterations;
		const opsPerSec = 1000 / avgTime;

		const result: BenchmarkResult = {
			name: options.name,
			iterations,
			totalTime,
			avgTime,
			opsPerSec,
			memoryUsed: options.measureMemory ? memAfter - memBefore : undefined,
		};

		this.results.push(result);
		return result;
	}

	async runSuite(
		suite: Array<{
			fn: () => void | Promise<void>;
			options: BenchmarkOptions;
		}>,
	): Promise<BenchmarkResult[]> {
		const results: BenchmarkResult[] = [];

		for (const { fn, options } of suite) {
			const result = await this.run(fn, options);
			results.push(result);

			// Пауза между тестами
			await new Promise((resolve) => setTimeout(resolve, 100));
		}

		return results;
	}

	// Сравнение производительности
	compare(
		baseline: string,
		target: string,
	): {
		baseline: BenchmarkResult;
		target: BenchmarkResult;
		speedup: number;
		percentDiff: number;
	} | null {
		const baselineResult = this.results.find((r) => r.name === baseline);
		const targetResult = this.results.find((r) => r.name === target);

		if (!baselineResult || !targetResult) {
			return null;
		}

		const speedup = baselineResult.avgTime / targetResult.avgTime;
		const percentDiff = ((baselineResult.avgTime - targetResult.avgTime) / baselineResult.avgTime) * 100;

		return {
			baseline: baselineResult,
			target: targetResult,
			speedup,
			percentDiff,
		};
	}

	// Форматированный вывод результатов
	printResults(): void {
		console.log('\n' + '='.repeat(80));
		console.log('BENCHMARK RESULTS');
		console.log('='.repeat(80));

		// Заголовок таблицы
		console.log(
			this.padRight('Test Name', 40) +
				this.padLeft('Iterations', 12) +
				this.padLeft('Total (ms)', 12) +
				this.padLeft('Avg (ms)', 12) +
				this.padLeft('Ops/sec', 12),
		);
		console.log('-'.repeat(80));

		// Сортируем по скорости (ops/sec)
		const sorted = [...this.results].sort((a, b) => b.opsPerSec - a.opsPerSec);

		for (const result of sorted) {
			console.log(
				this.padRight(result.name, 40) +
					this.padLeft(result.iterations.toLocaleString(), 12) +
					this.padLeft(result.totalTime.toFixed(2), 12) +
					this.padLeft(result.avgTime.toFixed(4), 12) +
					this.padLeft(Math.round(result.opsPerSec).toLocaleString(), 12),
			);
		}

		// Вывод использования памяти если измерялось
		const memResults = this.results.filter((r) => r.memoryUsed !== undefined);
		if (memResults.length > 0) {
			console.log('\n' + '='.repeat(80));
			console.log('MEMORY USAGE');
			console.log('='.repeat(80));

			console.log(this.padRight('Test Name', 40) + this.padLeft('Memory (MB)', 15));
			console.log('-'.repeat(80));

			for (const result of memResults) {
				console.log(this.padRight(result.name, 40) + this.padLeft((result.memoryUsed! / 1024 / 1024).toFixed(2), 15));
			}
		}

		console.log('='.repeat(80) + '\n');
	}

	// Сравнительная таблица
	printComparisons(baseline: string): void {
		console.log('\n' + '='.repeat(80));
		console.log(`PERFORMANCE COMPARISON (baseline: ${baseline})`);
		console.log('='.repeat(80));

		const baselineResult = this.results.find((r) => r.name === baseline);
		if (!baselineResult) {
			console.log('Baseline not found!');
			return;
		}

		console.log(this.padRight('Test Name', 40) + this.padLeft('Speedup', 12) + this.padLeft('% Diff', 12) + this.padLeft('Status', 12));
		console.log('-'.repeat(80));

		for (const result of this.results) {
			if (result.name === baseline) continue;

			const comparison = this.compare(baseline, result.name);
			if (!comparison) continue;

			const status = comparison.speedup > 1 ? '✓ Faster' : '✗ Slower';
			const speedupStr = comparison.speedup > 1 ? `${comparison.speedup.toFixed(2)}x` : `${(1 / comparison.speedup).toFixed(2)}x slower`;

			console.log(
				this.padRight(result.name, 40) +
					this.padLeft(speedupStr, 12) +
					this.padLeft(`${comparison.percentDiff.toFixed(1)}%`, 12) +
					this.padLeft(status, 12),
			);
		}

		console.log('='.repeat(80) + '\n');
	}

	// Утилиты форматирования
	private padRight(str: string, len: number): string {
		return str.padEnd(len, ' ');
	}

	private padLeft(str: string, len: number): string {
		return str.padStart(len, ' ');
	}

	// Очистка результатов
	clear(): void {
		this.results = [];
	}
}
