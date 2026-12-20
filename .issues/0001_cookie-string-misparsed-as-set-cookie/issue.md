# 0001 — Cookie-String строка парсится как Set-Cookie и теряется целиком

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:54 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `CookieParser.parse("session=abc; user=john; theme=dark")` (формат Cookie header /
cookie-string) возвращает **ноль** cookies и ошибку «Cookie domain is required», хотя ожидаются три
cookie (`session`, `user`, `theme`) со статистикой `formats["cookie-string"]=3`. Строка уходит в
`SetCookieParser`, а не в `StringParser`: первая пара — cookie без `Domain`, остальные пары —
«неизвестные атрибуты», валидатор отбрасывает результат целиком.
Где: `src/file-extractor.ts:253-265` (`processNormalLine` безоговорочно ставит
`CookieFormat.SET_COOKIE` при наличии `=`), следствие — `src/parsers/setcookie-parser.ts:79-106`,
`src/cookie-validator.ts:43-48`.
Как проявляется для пользователя: валидный Cookie header из README не парсится вообще; смешанный
файл из README теряет всю cookie-string часть.

## Доказательство

- **Контракт:** `README.md:93-101` — cookie-string строка в смешанном файле даёт cookie и
  `stats` с `"cookie-string": 1`; `tests/unit/format-detector.test.ts:76-80`, `:204-208`,
  `:326-327` — детектор классифицирует такую строку как `COOKIE_STRING`;
  `src/parser.ts:159-160` — ветка `COOKIE_STRING` → `StringParser.parseToRawArray` существует.
  Класс: `hard` (пример из README не воспроизводится) + `parity` (детектор и экстрактор расходятся).
- **Запуск:** `bun .issues/0001_cookie-string-misparsed-as-set-cookie/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL cookie names: actual=[] expected=["session","user","theme"]
  FAIL cookie-string stats: actual=0 expected=3
  BUG REPRODUCED (2 failing check(s))
  ```
  Ожидалось: 3 cookie и `cookie-string=3`. Факт: 0 cookie, куки потеряны все.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL cookie names: actual=[] expected=["session","user","theme"]
  FAIL cookie values: actual=[] expected=["abc","john","dark"]
  FAIL cookie-string stats: actual=0 expected=3
  ok detector format: actual="cookie-string" expected="cookie-string"
  ok set-cookie count: actual=1 expected=1
  ok set-cookie stats: actual=1 expected=1
  ok set-cookie domain: actual="example.com" expected="example.com"
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; в fixed-пробу до фикса добавлены guards: одиночная пара без `;` остаётся set-cookie, двухпарный cookie-string даёт 2 cookie; существующие проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно, локальная проба без сети и аккаунтов; проверено на
  HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f` (рабочее дерево на момент находки).

## Причина (root cause)

`FileExtractor.processNormalLine` (`src/file-extractor.ts:263-265`) при наличии `=` всегда выбирает
`SET_COOKIE`; ветки, выдающей `COOKIE_STRING`, в экстракторе нет вообще (поиск по файлу:
`CookieFormat.COOKIE_STRING` не встречается). Поэтому `parseByFormat`-ветка
`src/parser.ts:159-160` недостижима через основной путь. Дальше `SetCookieParser` трактует
`user=john` как неизвестный атрибут и молча игнорирует (`src/parsers/setcookie-parser.ts:79-106`),
а cookie без `Domain` отбрасывает валидатор (`src/cookie-validator.ts:43-48`) — итог 0 cookies.

## Возможное решение

- **Предпочтительно:** в `processNormalLine` решать set-cookie vs cookie-string той же эвристикой,
  что у детектора (`hasSetCookieAttributes`, `src/format-detector.ts:151-169`), а не безусловно
  `SET_COOKIE`. Плюс: один источник правды, README-пример заработает. Минус: мелкая цена за вызов
  проверки атрибутов на строку (путь и так не горячий по сравнению с парсингом).
- Альтернатива: продублировать эвристику в экстракторе. Минус: две копии эвристики уже разошлись
  (см. 0002) — риск повторения.
- Радикально: выбросить экстрактор и гонять каждую строку через `CookieFormatDetector`. Минус:
  большой рефактор горячего пути с многострочным JSON.

Связанная задача: 0002 (та же функция, другая ветка классификации).

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором с точной спекой ревью; реализация делегирована исполнителю. Исправлено точной репликацией достижимой семантики детектора: в `src/file-extractor.ts` (`processNormalLine`, после строгого Netscape pre-check) ветка с `=` выбирает SET_COOKIE при `!line.includes(';') || hasSetCookieAttributes(line)`, иначе COOKIE_STRING; `hasSetCookieAttributes` в `src/format-detector.ts` сделан публичным. Реализовано после фикса 0002, с которым связана общая логика классификации.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
