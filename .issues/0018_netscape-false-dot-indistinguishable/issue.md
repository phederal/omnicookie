# 0018 — Netscape: FALSE с ведущей точкой неотличим от TRUE и переворачивается при экспорте

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:14 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `.example.com\tFALSE\t…` и `.example.com\tTRUE\t…` парсятся одинаково
(`domain=".example.com"`), а обратный экспорт выводит `TRUE` в обоих случаях. Host-only
семантика поля 2 теряется; для поддоменов точка при FALSE срезается только из-за правила
количества точек в `normalizeDomain` — поведение зависит от глубины домена.
Где: `src/parsers/netscape-parser.ts:28` (FALSE-ветка делегирует голый домен в `normalizeDomain`),
`src/utils.ts:18-19`, зеркально `src/cookie.ts:193` (TRUE выводится из ведущей точки).
Как проявляется для пользователя: host-only куки из Netscape-файлов превращаются в доменные
и при пересохранении меняют флаг.

## Доказательство

- **Контракт:** паритет внутри формата: поле 2 — флаг includeSubdomains; кодировка библиотеки —
  ведущая точка (`src/cookie.ts:193` выводит TRUE ровно из неё), фикс 0009 починил только
  TRUE-сторону, FALSE оставлен «без изменений» осознанно тогда — эта задача закрывает вторую
  половину. Класс: `parity`.
- **Запуск:** `bun .issues/0018_netscape-false-dot-indistinguishable/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL FALSE dotted apex domain: actual=".example.com" expected="example.com"
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `example.com` (host-only). Факт: `.example.com` — неотличим от TRUE.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL FALSE dotted apex: actual=".example.com" expected="example.com"
  ok FALSE dotted subdomain: actual="sub.example.com" expected="sub.example.com"
  ok FALSE plain (regression): actual="example.com" expected="example.com"
  ok TRUE dotted apex (regression, 0009): actual=".example.com" expected=".example.com"
  ok TRUE plain subdomain (regression, 0009): actual=".secure.example.com" expected=".secure.example.com"
  FAIL FALSE round-trip stays FALSE: actual=false expected=true
  BUG REPRODUCED (2 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0; регрессия 0009 (`fixed.probe.ts` exit=0) — TRUE-сторона не изменилась (перепроверено оркестратором).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

FALSE-ветка `NetscapeParser` отдаёт домен как есть в `normalizeDomain`, чьё правило («срезать
точку, если после неё больше одной точки», `src/utils.ts:18-19`) случайно сохраняет её для apex
и срезает для поддоменов. Флаг при этом игнорируется.

## Возможное решение

- **Предпочтительно:** в FALSE-ветке нормализовать срезанное значение (`normalizeDomain(bare)`,
  тот же `bare`, что в формуле 0009) — симметрично TRUE-ветке. Плюс: две строки, round-trip
  стабилен в обе стороны. Минус: файловые домены с точкой и FALSE в буквальном виде больше не
  сохраняют точку — но именно это флаг и означает в кодировке библиотеки.
- Альтернатива: хранить includeSubdomains отдельным полем `CookieRaw`. Минус: модель расширяется,
  а кодировка библиотеки уже завязана на точку везде (0009).

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/parsers/netscape-parser.ts`: FALSE-ветка нормализует то же срезанное значение `bare`, что и TRUE-ветка, — симметрично фиксу 0009.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0, регрессия 0009 exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
Связанные задачи: 0009 (TRUE-сторона), 0017 (канонизация домена в целом).
