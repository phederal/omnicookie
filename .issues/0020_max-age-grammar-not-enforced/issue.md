# 0020 — Грамматика Max-Age не enforced: junk принимается через parseInt, легальный минус роняет cookie

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:18 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `Max-Age=3600abc`, `+100`, `3600.9` принимаются как числа (parseInt по префиксу), а
`Max-Age=0x10` превращается в `0` — «немедленно истекла» кука, которую по RFC положено проигнорировать
как атрибут. Обратно, легальный `Max-Age=-5` парсер видит верно, но валидатор (`>= 0`) роняет всю
cookie; собственный вывод `Max-Age=-5` не перепарсивается.
Где: `src/parsers/setcookie-parser.ts:87-90` (parseInt без проверки), `src/cookie-validator.ts:139-141`.
Как проявляется для пользователя: битые атрибуты молча превращаются в чужие значения (включая
удаление сессии через `0x10`), а корректные отрицательные — теряют cookie целиком.

## Доказательство

- **Контракт:** RFC 6265 §5.2.2 — первый символ не DIGIT/`-` ⇒ игнорировать cookie-av; не-digit в
  остатке ⇒ игнорировать cookie-av; `delta-seconds ≤ 0` ⇒ срок в прошлом (cookie сохраняется как
  истёкшая). Класс: `hard` + `docs-conflict` (пин `tests/unit/cookie-validator.test.ts:338-357`
  «-1 invalid» против RFC; приоритет RFC по `AGENTS.md`).
- **Запуск:** `bun .issues/0020_max-age-grammar-not-enforced/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL Max-Age=3600abc ignored: actual=3600 expected=undefined
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: атрибут проигнорирован (`maxAge=undefined`). Факт: `3600`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL trailing junk ignored: actual=3600 expected=undefined
  FAIL leading + ignored: actual=100 expected=undefined
  FAIL hex junk ignored (not 0): actual=0 expected=undefined
  FAIL float junk ignored: actual=3600 expected=undefined
  ok negative retained as -5: actual=-5 expected=-5
  FAIL negative cookie retained by pipeline: actual=0 expected=1
  FAIL negative max-age is expired (0011): actual="threw: Failed to parse cookie string: No valid cookies found in string" expected=true
  FAIL validator accepts negative maxAge: actual=1 expected=0
  ok plain value kept (regression): actual=3600 expected=3600
  BUG REPRODUCED (7 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0; регрессия 0011 exit=0 (перепроверено оркестратором).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

Set-Cookie парсер применяет `parseInt` без проверки формата значения; валидатор при этом требует
`maxAge >= 0`, хотя парсер отрицательные уже отдаёт — слои противоречат друг другу и RFC.

## Возможное решение

- **Предпочтительно:** парсер принимает только полный матч `/^-?\d+$/` (trim), иначе атрибут
  игнорируется; валидатор разрешает любое целое (отрицательные — истёкшие по семантике 0011).
  Плюс: грамматика RFC дословно; round-trip собственного `Max-Age=-5` замыкается. Минус:
  пин валидатора обновляется.
- Альтернатива: только парсерная строгость, валидатор не трогать. Минус: отрицательные по-прежнему
  теряют cookie в пайплайне.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором по RFC 6265 §5.2.2; реализация делегирована исполнителю. Исправлено: парсер принимает только полный матч `/^-?\d+$/` (иначе атрибут игнорируется), валидатор разрешает любое целое (отрицательные — истёкшие по 0011). Пины валидатора под отрицательный maxAge обновлены точечно.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0, регрессия 0011 exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
