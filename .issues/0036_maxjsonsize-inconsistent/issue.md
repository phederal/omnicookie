# 0036 — maxJsonSize применяется на одном из трёх путей; на уровне CookieParser невидим и не настраивается

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:18 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: лимит размера JSON (`maxJsonSize`, дефолт 10 MiB) проверяется только на пути
завершённого многострочного JSON; однострочный JSON сверх лимита принимается, прерванный
(flush при прерывании) — тоже. Через `CookieParser` лимит не настраивается (`ParserConfig`
его не содержит, опции экстрактору не передаются), а превышение на многострочном пути молча
теряет запись: ни cookie, ни ошибки.
Где: `src/file-extractor.ts:11` (дефолт), `:124-127` и `:230-233` (проверки на 2 путях из 3);
`src/types.ts:57-60`, `src/parser.ts:49`.
Как проявляется для пользователя: граница в 10 MiB применяется непредсказуемо в зависимости
от форматирования JSON; на уровне публичного парсера громадный pretty-JSON просто исчезает.

## Доказательство

- **Контракт:** паритет путей внутри одного экстрактора; пин `tests/unit/file-extractor.test.ts:202-214`
  фиксирует отказ многострочного сверх лимита — баг не сам лимит, а несогласованность и невидимость.
  Класс: `parity` + `hard` для тихой потери на уровне парсера.
- **Запуск:** `bun .issues/0036_maxjsonsize-inconsistent/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL single-line JSON over limit is dropped like multiline: actual=1 expected=0
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: однострочный сверх лимита отброшен как многострочный. Факт: принят.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL single-line over limit dropped: actual=1 expected=0
  ok multiline over limit dropped: actual=0 expected=0
  FAIL interrupted over-limit JSON not emitted: actual=true expected=false
  ok interrupted: following cookie still detected: actual=true expected=true
  ok under-limit single-line kept: actual=1 expected=1
  FAIL parser: over-limit multiline yields no cookies: actual=1 expected=0
  FAIL parser: over-limit drop is visible: actual=false expected=true
  ok parser: under-limit still works: actual=1 expected=1
  BUG REPRODUCED (4 failing check(s))
  ```
  Примечание: проверка «parser multiline» сейчас показывает `actual=1` ещё и потому, что
  `ParserConfig.maxJsonSize` не существует и опция не доходит до экстрактора.
- **После фикса:** prove exit=0, fixed exit=0; регрессии 0033/0015/0007 exit=0 (перепроверено оркестратором).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`;
  охотник дополнительно воспроизводил на 11 MiB через `CookieParser` (pretty — тихая потеря,
  single-line — ошибка валидатора).

## Причина (root cause)

Проверка размера есть только при завершении многострочного JSON (`src/file-extractor.ts:118-123`)
и на EOF-пути (`:230`); однострочный путь (`:191-194`) и flush при прерывании (`:74-77`) лимит не
проверяют. `CookieParser.parseHandler` вызывает `extractCookieLines` без опций
(`src/parser.ts:44`, в текущей нумерации — вызов без второго аргумента), а `ParserConfig` поля
`maxJsonSize` не имеет.

## Возможное решение

- **Предпочтительно:** применять лимит на всех трёх путях экстрактора, добавить `maxJsonSize` в
  `ParserConfig` с пробросом в экстрактор, а превышение фиксировать ошибкой результата (не тихая
  потеря — канал ошибок экстрактору придётся расширить или считать отброшенное в парсере).
  Плюс: предсказуемо и настраиваемо. Минус: расширение внутреннего контракта экстрактора.
- Альтернатива: убрать лимит совсем (вход уже целиком в памяти). Минус: single-line 11 MiB JSON
  парсится целиком — тот самый расход, от которого лимит защищал; плюс меняет пин `:202-214`.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено: лимит применяется на всех четырёх путях эмиссии JSON в `src/file-extractor.ts` с колбэком `onJsonTooLarge`; `ParserConfig.maxJsonSize` добавлен в `src/types.ts` и проброшен в `src/parser.ts`, отбросы фиксируются ошибками `Line {n}: JSON exceeds maxJsonSize (…)` (chunk-корректировка 0033 применяется и к ним).

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0, регрессии 0033/0015/0007 exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
