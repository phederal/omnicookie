# 0008 — Пустые поля Netscape (value/path) не парсятся, свой toNetscape не читается обратно

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:56 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `NetscapeParser.parse("example.com\tTRUE\t/\tFALSE\t0\tname\t")` (пустое значение)
и строка с пустым path (`...\tTRUE\t\tFALSE\t...`) возвращают `null`. Собственный вывод
`Cookie.from("name","",{domain}).toNetscape()` своим же парсером обратно не читается.
Где: `src/parsers/netscape-parser.ts:21-35`; на полном пути — также
`src/file-extractor.ts:41-42` (trim хвостового таба) и `:256-262` (подсчёт полей).
Как проявляется для пользователя: сессии с пустым значением (удаление cookie, пустые
placeholder-куки) и куки с пустым path молча выпадают из импорта; round-trip
Netscape→Cookie→Netscape→Cookie для пустого значения невозможен.

## Доказательство

- **Контракт:** `tests/unit/edge-cases.test.ts:55-61` — TODO-тест фиксирует ожидаемое поведение:
  пустые `path` и `value` должны парситься как `""` (тест закомментирован именно потому, что не
  реализован); паритет сериализатора и парсера (свой вывод должен читаться). Класс: `hard`
  (TODO-контракт в тестах) + `parity` (round-trip).
- **Запуск:** `bun .issues/0008_netscape-empty-fields/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL empty value: parsed is not null: actual=false expected=true
  FAIL empty value: value: actual=undefined expected=""
  BUG REPRODUCED (2 failing check(s))
  ```
  Ожидалось: объект с `value=""`. Факт: `null`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL empty value: not null: actual=false expected=true
  FAIL empty value: value: actual=undefined expected=""
  FAIL empty value: name: actual=undefined expected="name"
  FAIL empty path: not null: actual=false expected=true
  FAIL empty path: path: actual=undefined expected=""
  FAIL empty path: secure unshifted: actual=undefined expected=false
  FAIL empty path: name unshifted: actual=undefined expected="name"
  FAIL empty path: value unshifted: actual=undefined expected="value"
  FAIL own toNetscape output re-parses (not null): actual=false expected=true
  FAIL own toNetscape output value: actual=undefined expected=""
  FAIL CookieParser empty value count: actual=0 expected=1
  FAIL CookieParser empty value: actual=undefined expected=""
  BUG REPRODUCED (12 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; fixed-проба до фикса дополнена проверкой `#HttpOnly_` пустого значения на полном пути, а ожидание пустого path изменено оркестратором с `''` на `'/'` — RFC 6265 default-path, см. «Решение»; существующие проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

Стейт-машина деления в `NetscapeParser.parse` (`src/parsers/netscape-parser.ts:21-33`) никогда
не порождает пустое поле: подряд идущие разделители и завершающий таб просто пропускаются, полей
становится < 7, возвращается `null` (`:35`). На полном пути добавляется trim хвостового таба в
`FileExtractor` (`src/file-extractor.ts:41-42`) и подсчёт `tabs+spaces+1 === 7` в
`processNormalLine` (`:256-262`) — пустая последняя колонка невидима уже там. Примечание по объёму:
пустой `path` на полном пути всё равно отклонит валидатор (`src/cookie-validator.ts:130-132`,
тест `:239` в валидаторе), поэтому fixed-проба проверяет пустой path только на прямом парсере —
семантику пустого path в `CookieParser` выбирает владелец (TODO-тест ожидает `path: ''` от
парсера, но не от валидатора).

## Возможное решение

- **Предпочтительно:** делить с сохранением пустых полей. Формат — tab-separated
  (`README.md:224`), поэтому основной путь: `split('\t')` без схлопывания; space-разделение
  оставить только как fallback для строк без табов (такой вариант ожидает тест
  `tests/unit/edge-cases.test.ts:63-67`). В экстракторе не срезать хвостовой таб до подсчёта полей
  и считать поля тем же tab-split. Плюс: поля не «сдвигаются», round-trip замыкается. Минус:
  аккуратно надо сохранить поведение для строк с пробелами-разделителями.
- Валидатор для пустого path на полном пути не трогать без отдельного решения владельца
  (см. «Причина»).

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение
  в объёме прямого парсера, round-trip и пустого значения на полном пути).

## Решение (итоговое)

Принято оркестратором с правками ревью и RFC-развилкой владельца («следуй всем принятым RFC»); реализация делегирована исполнителю. Исправлено в `src/parsers/netscape-parser.ts` (split с сохранением пустых полей: tab-split при наличии табов, space-split как fallback, обрезка до 7 полей; нормализация `path || '/'` сохранена) и `src/file-extractor.ts` (хвостовой таб доходит до парсера в обычной и `#HttpOnly_` ветках; подсчёт полей для tab-строк — `tabCount+1`). Решение по пустому path: RFC 6265 default-path — пустой path нормализуется в `'/'`, ожидание TODO-теста (`tests/unit/edge-cases.test.ts:59`) в `''` этим решением superseded; пустое значение сохраняется как `''` на всех путях.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail (включая `edge-cases`, `file-extractor`, `parser`); `tsc --noEmit` exit=0.
