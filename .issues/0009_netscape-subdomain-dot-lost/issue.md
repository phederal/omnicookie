# 0009 — Netscape includeSubdomains=TRUE для поддомена теряет ведущую точку

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:52 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `.sub.example.com\tTRUE\t...` парсится в `domain="sub.example.com"` (точка потеряна),
а обратный `toNetscape()` даёт уже `FALSE`. Для apex-домена (`example.com`) та же логика точку
сохраняет — поведение зависит от числа меток. Также `#HttpOnly_secure.example.com\tTRUE` из
README теряет точку.
Где: `src/parsers/netscape-parser.ts:39-43`, `src/utils.ts:18-19`, зеркально `src/cookie.ts:186`.
Как проявляется для пользователя: доменные (не host-only) куки поддоменов при импорте
превращаются в host-only; экспорт обратно в Netscape меняет флаг `TRUE→FALSE` — файл куки при
пересохранении теряет семантику «применяется ко всем поддоменам».

## Доказательство

- **Контракт:** намерение зашито в сам код — при `includeSubdomains === 'TRUE'` парсер добавляет
  ведущую точку (`src/parsers/netscape-parser.ts:43`: `'.' + domain`), а тест для apex фиксирует
  результат `.secure.com` (`tests/unit/parser.test.ts:124`); `Cookie.toNetscape()` выводит
  `TRUE` ровно когда домен начинается с точки (`src/cookie.ts:186`). Класс: `parity`
  (apex vs поддомен) + round-trip.
- **Запуск:** `bun .issues/0009_netscape-subdomain-dot-lost/prove.probe.ts` из корня репозитория;
  exit=1.
- **Факт:**
  ```
  FAIL parsed domain: actual="sub.example.com" expected=".sub.example.com"
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `".sub.example.com"`. Факт: `"sub.example.com"`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL subdomain TRUE with dot: actual="sub.example.com" expected=".sub.example.com"
  FAIL subdomain TRUE no dot in file: actual="secure.example.com" expected=".secure.example.com"
  ok apex TRUE (regression): actual=".example.com" expected=".example.com"
  ok apex FALSE no dot (regression): actual="example.com" expected="example.com"
  FAIL round-trip toNetscape starts with dot+TRUE: actual=false expected=true
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

Две причины складываются. В `NetscapeParser.parse` (`src/parsers/netscape-parser.ts:39-43`)
условие добавления точки — `includeSubdomains === 'TRUE' && !isSubdomain`, где `isSubdomain`
(`split('.').length > 2`) истинно уже для `sub.example.com` и для домена с ведущей точкой.
Плюс `normalizeDomain` (`src/utils.ts:18-19`) срезает ведущую точку, если после неё осталось
больше одной точки, т.е. для всех поддоменов. Итог: информация флага для поддоменов не
представима в поле `domain`, и `toNetscape` честно выводит `FALSE`.

## Возможное решение

- **Предпочтительно (точечно):** в `NetscapeParser` при `TRUE` обеспечивать ведущую точку уже
  после нормализации (убрать `!isSubdomain` из условия и не отдавать домен с точкой в
  `normalizeDomain`, который её срежет). Плюс: минимальное изменение, apex-поведение не меняется.
  Минус: соседний путь Set-Cookie с `Domain=.sub.example.com` точку по-прежнему срезает
  (`normalizeDomain`) — это отдельное осознанное/неосознанное решение владельца.
- Альтернатива: поменять `normalizeDomain`, чтобы ведущая точка сохранялась всегда. Плюс:
  консистентность между форматами. Минус: меняет домены у существующих пользователей
  Set-Cookie пути; нужно ревью владельца.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором с точной формулой ревью; реализация делегирована исполнителю. Исправлено в `src/parsers/netscape-parser.ts`: при `TRUE` ведущая точка срезается до нормализации и возвращается после неё (`'.' + normalizeDomain(bare)`), ветка `FALSE` не изменена. Общий `normalizeDomain` не тронут.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
