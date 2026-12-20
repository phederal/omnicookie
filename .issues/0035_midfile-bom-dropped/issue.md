# 0035 — BOM в середине файла убивает строку (JSON — молча, Set-Cookie — отравлением имени)

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:15 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: BOM (`\uFEFF`) в начале строки не в начале файла не срезается: JSON-строка с BOM
не распознаётся и не считается вовсе (`total` не вырос), Set-Cookie строка с BOM даёт ошибку
валидации имени. Фикс 0012 срезал BOM только на offset 0 всего содержимого.
Где: `src/parser.ts:22` (только начало), `src/file-extractor.ts:42-43` (trim только SP/TAB),
`:156` (JSON-start без BOM).
Как проявляется для пользователя: файлы, склеенные из нескольких сохранённых кусков (каждый
кусок с BOM), теряют cookie на стыках.

## Доказательство

- **Контракт:** паритет с 0012 (BOM инертен) и с детектором, чей `.trim()` BOM срезает на любой
  строке (`src/format-detector.ts:9`); RFC 8259 §2 — BOM не является `ws`, `JSON.parse` его не
  прощает, поэтому срезать обязан входной слой построчно. Класс: `parity`.
- **Запуск:** `bun .issues/0035_midfile-bom-dropped/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL cookie count: actual=1 expected=2
  FAIL cookie names: actual=["a"] expected=["a","j"]
  BUG REPRODUCED (2 failing check(s))
  ```
  Ожидалось: 2 cookie. Факт: JSON-строка с BOM потеряна даже из статистики.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL BOM JSON line count: actual=1 expected=2
  FAIL BOM JSON line names: actual=["a"] expected=["a","j"]
  FAIL BOM set-cookie count: actual=1 expected=2
  FAIL BOM set-cookie names: actual=["a"] expected=["a","b"]
  FAIL BOM netscape count: actual=1 expected=2
  FAIL BOM netscape names: actual=["a"] expected=["a","s"]
  ok BOM at start count: actual=1 expected=1
  BUG REPRODUCED (6 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0; регрессия 0012 exit=0 (перепроверено оркестратором).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

Trim начала строки в экстракторе знает только пробел и таб (`src/file-extractor.ts:42-43`), а
проверка начала JSON (`{`/`[`) BOM не пропускает (`:156`); строка с BOM+JSON без `=` уходит в
`processNormalLine` и отбрасывается там. Set-Cookie путь после 0012 через offset-0 не проходит,
BOM попадает в имя.

## Возможное решение

- **Предпочтительно:** включить `0xFEFF` в построчный trim экстрактора (начало строки), симметрично
  offset-0 срезу 0012. Плюс: одна правка закрывает JSON/Set-Cookie/Netscape на любой строке.
  Минус: нет значимых.
- Альтернатива: срезать BOM перед каждой строкой в `CookieParser` — дублирует логику экстрактора.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/file-extractor.ts`: `0xFEFF` добавлен в набор построчного trim начала строки — симметрично offset-0 срезу 0012 (тот в `parser.ts` не тронут).

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0, регрессия 0012 exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
Связанная задача: 0012 (BOM только на offset 0).
