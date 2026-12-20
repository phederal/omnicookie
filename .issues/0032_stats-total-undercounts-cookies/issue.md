# 0032 — stats.total считает детекции, а не cookie: valid > total

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:14 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: для детекций с несколькими cookie `stats.total=1`, а `stats.valid=2` и
`formats[...] = 2` — инвариант `valid ≤ total` нарушен, `total` не является ни числом попыток,
ни числом cookie.
Где: `src/parser.ts:49` (`total++` на детекцию) против `:66-67`, `:83-84` (valid/formats на cookie).
Как проявляется для пользователя: статистика парсинга врёт именно на много-cookie строках
(JSON-массивы, cookie-string, склейки Set-Cookie) — доверять `total` нельзя.

## Доказательство

- **Контракт:** `src/types.ts:32-36` — `total`, `valid`, `formats` в одном блоке статистики;
  инвариант `valid ≤ total` следует из смысла полей. Класс: `hard`.
- **Запуск:** `bun .issues/0032_stats-total-undercounts-cookies/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL total counts both cookies: actual=1 expected=2
  FAIL valid <= total invariant: actual=false expected=true
  BUG REPRODUCED (2 failing check(s))
  ```
  Ожидалось: `total=2`. Факт: `total=1` при `valid=2`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL json array total: actual=1 expected=2
  ok json array valid: actual=2 expected=2
  ok json array formats.json: actual=2 expected=2
  FAIL cookie-string total: actual=1 expected=2
  ok cookie-string valid: actual=2 expected=2
  FAIL joined set-cookie total: actual=1 expected=2
  ok joined set-cookie valid: actual=2 expected=2
  ok single-per-line total: actual=2 expected=2
  ok single-per-line valid: actual=2 expected=2
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

`src/parser.ts:49` инкрементирует `total` один раз на детекцию (строку), а `valid`/`formats` —
на каждую cookie результата (`:66-67`, `:83-84`); массивы результатов (JSON, cookie-string,
склейки) поэтому недосчитываются в `total`.

## Возможное решение

- **Предпочтительно:** считать `total` на уровне cookie: инкремент на каждый элемент результата
  парсера (включая невалидные), синхронно с `valid`. Плюс: инвариант восстанавливается для всех
  форматов. Минус: для `null`-результатов см. 0034 (их учёт — отдельная задача).
- Альтернатива: переименовать/документировать `total` как «число строк-детекций». Минус: поле
  тогда бесполезно рядом с `valid`, а существующие потребители ожидают cookie-счёт.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/parser.ts`: `total` инкрементируется на каждую cookie-попытку (элемент массива/одиночный объект) синхронно с `valid`; чанковый путь суммирует как раньше. Учёт `null`-потерь — отдельная задача 0034.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
