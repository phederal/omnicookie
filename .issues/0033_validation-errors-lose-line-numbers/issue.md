# 0033 — Ошибки валидации теряют номер строки (и считают не ту строку)

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:16 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: плохая cookie на строке 5 файла даёт ошибку без номера строки вообще
(`Invalid domain: …`). Номер, который валидатор получает (`src/parser.ts:49` — порядковый номер
детекции, не строка файла), в результат не попадает: в `errors` кладётся только `err.error`.
Единственная ветка с префиксом `Line N:` (catch, `src/parser.ts:101`) недостижима — парсеры не
бросают, поэтому и chunk-корректировка номеров (`src/parser.ts:131-133`) правит мёртвый путь.
Где: `src/parser.ts:49`, `:68`, `:78`, `:101`, `:131-133`; `src/types.ts:46-50`.
Как проявляется для пользователя: на файлах куки из сотен строк ошибку не локализовать —
приходится вручную искать битую строку.

## Доказательство

- **Контракт:** `ValidationError` несёт `line` и `rawData` (`src/types.ts:46-50`,
  заполняется в `src/cookie-validator.ts:11`); экстрактор умеет настоящие номера строк
  (`includeLineNumbers`, проверено охотником: для этой же строки даёт 5) — парсер их не запрашивает.
  Класс: `hard`.
- **Запуск:** `bun .issues/0033_validation-errors-lose-line-numbers/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  ok error count: actual=1 expected=1
  FAIL error carries Line 5: actual=false expected=true
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: ошибка с `Line 5:`. Факт: голый текст ошибки без номера.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  ok two errors: actual=2 expected=2
  FAIL first error is Line 5: actual=false expected=true
  FAIL second error is Line 7: actual=false expected=true
  ok good cookie kept: actual=["ok"] expected=["ok"]
  FAIL chunked first error is Line 5: actual=false expected=true
  FAIL chunked second error is Line 7: actual=false expected=true
  BUG REPRODUCED (4 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`;
  одинаково с чанками и без (chunk-путь проверен в fixed-пробе).

## Причина (root cause)

`CookieParser.parseHandler` не запрашивает `includeLineNumbers` у `FileExtractor`
(`src/parser.ts:49`), ведёт собственный счётчик детекций, передаёт его валидатору и затем
выбрасывает `ValidationError.line`/`rawData`, пушая только `err.error` (`src/parser.ts:78,94`).
Catch-ветка с `Line N:` (`:101`) мертва: ни один парсер формата не бросает (`JsonParser` глотает
ошибку в `null`).

## Возможное решение

- **Предпочтительно:** запрашивать у экстрактора настоящие номера строк (типизировать
  `lineNumber` в `FormatDetectionResult` вместо `(result as any)` в `src/file-extractor.ts:348`),
  ошибки валидации формировать как `Line {n}: {error}` тем же форматом, что catch-ветка;
  chunk-смещение считать по фактическому числу строк (сейчас `chunk.split('\n').length`
  ошибается на trailing newline и не работает для CR). Плюс: ошибки локализуемы в обоих режимах.
  Минус: формат строк `errors` меняется (добавляется префикс) — это и есть фикс, но потребители,
  парсящие сообщения, заметят.
- Альтернатива: не менять формат, а вернуть структурированные ошибки. Минус: `ParseResult.errors: string[]`
  — публичный тип, менять больнее.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено: `lineNumber` типизирован в `FormatDetectionResult` (`src/types.ts`, `src/file-extractor.ts`); `parseHandler` запрашивает настоящие номера строк экстрактора и форматирует все ошибки как `Line {n}: …`; chunk-смещение считается по числу `\n` в предшествующих чанках. Учёт null-потерь — отдельная задача 0034.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0 (включая chunked-путь); `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
Связанная задача: 0034 (тихие потери без ошибок вообще).
