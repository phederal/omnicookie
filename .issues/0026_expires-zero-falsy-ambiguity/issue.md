# 0026 — expires: 0 ложно как отсутствие срока: эпоха воскресает как сессионная cookie

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:16 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: три кодировки одного момента расходятся — `expires: 0` (число) даёт
`isExpired()=false` и не эмитит `Expires`, а `expires: new Date(0)` и строковая эпоха работают
правильно. Парсерная эпоха (`Expires=Thu, 01 Jan 1970…`) превращается в сессионную бессмертную
куку. Корень — конфляция на уровне парсеров: Netscape `0` = сессионная, Set-Cookie эпоха = 0.
Где: `src/cookie.ts:147` (`if (!this.expires)`), `:167`, `:242`; `src/parsers/netscape-parser.ts` (`parseInt||0`).
Как проявляется для пользователя: канонический способ удалить куку (истёкшая дата/epoh) может
«воскреснуть» как сессионная, если дата ровно эпохи.

## Доказательство

- **Контракт:** `expires?: number | Date | string` — три кодировки одного инстанта, класс сам их
  конвертирует единообразно (`src/cookie.ts:149-156`); RFC 6265 §5.2.1/§5.3: прошедший срок —
  истёкшая cookie. Класс: `parity` + `hard`.
- **Запуск:** `bun .issues/0026_expires-zero-falsy-ambiguity/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL expires:0 isExpired: actual=false expected=true
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `true` как у `Date(0)`. Факт: `false`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL expires:0 isExpired: actual=false expected=true
  FAIL expires:0 serializes epoch: actual=false expected=true
  ok Date(0) isExpired (regression): actual=true expected=true
  FAIL Netscape session 0 -> expires undefined: actual=0 expected=undefined
  ok Netscape nonzero expires kept: actual=1234567890 expected=1234567890
  FAIL Set-Cookie epoch isExpired: actual=false expected=true
  ok netscape session via pipeline: not expired: actual=false expected=false
  ok netscape session via pipeline: no Expires emitted: actual=false expected=false
  BUG REPRODUCED (4 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0; регрессии 0008/0027 exit=0 (перепроверено оркестратором).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.
  Пин-конфликт оформления: валидатор трактует `0` как сессионную (`src/cookie-validator.ts:135`,
  тест `tests/unit/cookie-validator.test.ts:512-522`) — это Netscape-семантика, после дезамбигуации
  на парсерах `0` на уровне `Cookie` становится эпохой, а сессионность выражается отсутствием поля.

## Причина (root cause)

Falsy-проверки `expires` в классе (`src/cookie.ts:147,167,242`) не отличают `0` от `undefined`, а
Netscape-парсер пишет сессионным кукам `expires: 0` — два разных смысла одного числа.

## Возможное решение

- **Предпочтительно:** дезамбигуация на парсерах + явные проверки в классе: Netscape `0` →
  `expires` не устанавливается; класс везде проверяет `!== undefined` (0 = эпоха: `isExpired`
  true, сериализаторы эмитят эпоху). Плюс: все три кодировки согласны, deletion-idiom работает.
  Минус: `CookieRaw.expires=0` от Netscape исчезает (потребители, полагающиеся на `0=session`,
  заметят; пины обновляются).
- Альтернатива: только классные проверки без парсерной. Минус: Netscape-сессионные тут же станут
  «эпохой» — регрессия вместо фикса.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено дезамбигуацией на обоих слоях: Netscape-парсер сессионный `0` (и NaN) не устанавливает `expires`, класс `Cookie` везде проверяет `expires === undefined` вместо falsy — эпоха `0` теперь согласованно истёкшая во всех кодировках. Правок тестов не потребовалось.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0, регрессии 0008/0027 exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
