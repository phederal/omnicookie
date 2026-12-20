export function normalizeDomain(domain: string): string {
	if (!domain || typeof domain !== 'string') return domain;

	// Убираем лишние пробелы, срезаем одну хвостовую точку и приводим к нижнему регистру (RFC 6265 §5.2.3)
	let cleanDomain = domain.trim();
	if (cleanDomain.endsWith('.')) cleanDomain = cleanDomain.slice(0, -1);
	cleanDomain = cleanDomain.toLowerCase();

	// Если домен начинается с точки
	if (cleanDomain.charCodeAt(0) === 46) {
		// '.'
		const withoutDot = cleanDomain.slice(1);

		// Быстрый подсчет точек
		let dotCount = 0;
		for (let i = 0; i < withoutDot.length; i++) {
			if (withoutDot.charCodeAt(i) === 46) dotCount++;
		}

		// Если больше 1 точки - это субдомен, убираем ведущую точку
		return dotCount > 1 ? withoutDot : cleanDomain;
	}

	return cleanDomain;
}
