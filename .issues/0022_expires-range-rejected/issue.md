# 0022 — Expires за пределами произвольного капа 2100 (и до эпохи) роняет всю cookie

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:21 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `Expires=Wed, 01 Jan 2101 …` отклоняется целиком (`Invalid expires timestamp`), хотя
RFC не знает капа 2100; идиома удаления куки датой 1960 года тоже отклоняется. Собственный вывод
`Expires=…2200…` не перепарсивается обратно.
Где: `src/cookie-validator.ts:134-137` (`timestamp < 4102444800`, отрицательные запрещены).
Как проявляется для пользователя: долгоживущие и удаляющие куки теряются на импорте; round-trip
через сериализацию ломается за границей капа.

## Доказательство

- **Контракт:** RFC 6265 §5.2.1 — срок за пределами представимого диапазона UA вправе заменить
  последним представимым значением (MAY-clamp на уровне атрибута), но не отклонять cookie целиком;
  капа 2100 ни в RFC 6265, ни в RFC 9110 нет, диапазон JS Date его намного шире. Класс:
  `docs-conflict` (пины `tests/unit/cookie-validator.test.ts:295-296`, `:528` против RFC-подхода;
  приоритет RFC по `AGENTS.md`).
- **Запуск:** `bun .issues/0022_expires-range-rejected/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL Expires 2101 retained: actual=0 expected=1
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: cookie сохранена. Факт: отклонена валидатором.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL 2101 retained with exact timestamp: actual=undefined expected=4133980800
  FAIL 1960 deletion idiom retained: actual=undefined expected=-315619200
  FAIL validator accepts >2100: actual=1 expected=0
  FAIL validator accepts negative (pre-epoch): actual=1 expected=0
  FAIL round-trip: own 2200 output re-parses: actual="threw: Failed to parse cookie string: No valid cookies found in string" expected=7258118400
  ok fractional expires still invalid: actual=true expected=true
  ok NaN expires still invalid: actual=true expected=true
  BUG REPRODUCED (5 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

`isValidTimestamp` жёстко ограничивает диапазон `(0, 4102444800)` и запрещает отрицательные —
произвольный библиотечный кап вместо представимости даты.

## Возможное решение

- **Предпочтительно:** валидными считать целые timestamps в диапазоне JS Date (±8.64e12 мс), включая
  отрицательные (прошлое — легитимный срок удаления); дробные/NaN остаются невалидны. Плюс: round-trip
  на любом практическом диапазоне, RFC-кламп не нужен, пока даты представимы. Минус: пины валидатора обновляются.
- Альтернатива: кламп к границе капа в парсерах с сохранением cookie. Минус: молчаливая смена срока
  хуже открытого принятия; кап всё равно произволен.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором по RFC (приоритет над пинами по `AGENTS.md`); реализация делегирована исполнителю. Исправлено в `src/cookie-validator.ts`: валидны любые целые timestamps в диапазоне JS Date (±8.64e9 с), включая 0, отрицательные и после 2100; дробные/NaN по-прежнему невалидны. Пины валидатора под старый кап обновлены точечно в `tests/unit/cookie-validator.test.ts`.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
Связанные задачи: 0021 (парсинг дат), 0026 (epoch-0 в классе Cookie).
