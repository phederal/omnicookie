# 0013 — JSON `expires` строкой молча теряется

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:52 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: JSON cookie с `"expires":"2026-01-01T00:00:00Z"` (строка) парсится в cookie **без**
срока действия — поле молча выбрасывается, cookie становится сессионной без единой ошибки.
Числовое значение при этом сохраняется.
Где: `src/parsers/json-parser.ts:22`.
Как проявляется для пользователя: экспорты кук из инструментов и собственные JSON, где дата
хранится строкой, теряют срок действия; кука «живёт» дольше или короче ожидаемого незаметно.

## Доказательство

- **Контракт:** тип входа библиотеки допускает строковый `expires` — `src/types.ts:8`
  (`expires?: number | Date | string` в `CookieInit`), и класс `Cookie` строковую дату понимает
  во всех путях (`src/cookie.ts:144-145` isExpired, `:164-165` toSetCookie, `:238-240` toJSON);
  выходной формат парсеров (`CookieRaw.expires: number`, `src/types.ts:21`) поэтому требует
  конверсии строка→unix, а не выбрасывания. Класс: `parity` (путь через `Cookie`/объект vs путь
  через `JsonParser`).
- **Запуск:** `bun .issues/0013_json-string-expires-dropped/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL string expires converted to unix seconds: actual=undefined expected=1767225600
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `expires=1767225600`. Факт: `undefined` (поле отсутствует).
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL JsonParser string expires: actual=undefined expected=1767225600
  ok JsonParser numeric expires (regression): actual=1767225600 expected=1767225600
  FAIL CookieParser string expires kept: actual=undefined expected=1767225600
  ok JsonParser invalid string expires ignored: actual=undefined expected=undefined
  BUG REPRODUCED (2 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

`src/parsers/json-parser.ts:22`: `if (typeof item.expires === 'number') cookie.expires = item.expires;`
— строковое значение просто не копируется, без ошибки и без конверсии. Set-Cookie парсер при этом
строковый Expires конвертирует через `Date.parse` (`src/parsers/setcookie-parser.ts:90-100`) —
поведение форматов расходится.

## Возможное решение

- **Предпочтительно:** в `JsonParser` для строки делать то же, что Set-Cookie парсер:
  `Date.parse` → unix-секунды; невалидная строка — игнорировать поле (текущее поведение для
  мусора, fixed-проба это фиксирует). Плюс: консистентность форматов, нет тихой потери. Минус: нет.
- Альтернатива: считать строковый expires ошибкой формата и отклонять cookie целиком. Минус:
  жёстче, чем поведение остальных парсеров, и ломает валидные на вид экспорты.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором с уточнением ревью; реализация делегирована исполнителю. Исправлено в `src/parsers/json-parser.ts`: строковый `expires` конвертируется только через `Date.parse` напрямую (без `parseInt`-логики Set-Cookie парсера); невалидные строки игнорируются. Numeric-string (например `"1767225600"`) сознательно не поддерживается — `Date.parse` даёт NaN, поле опускается; это задокументированное ограничение.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
