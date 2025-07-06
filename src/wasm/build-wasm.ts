import { $ } from 'bun';

try {
	await $`wat2wasm src/wasm/wasm-detector.wat -o src/wasm/wasm-detector.wasm --enable-relaxed-simd --enable-gc`;
	console.log('✅ WASM модуль скомпилирован: src/wasm/wasm-detector.wasm');
} catch (error) {
	console.error('❌ Ошибка компиляции:', error);
	process.exit(1);
}
