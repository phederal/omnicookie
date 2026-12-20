# 0011 — Max-Age=0 не считается истёкшим: isExpired() и removeExpired() его игнорируют

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:56 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `new Cookie("a","b",{maxAge:0}).isExpired()` возвращает `false`, хотя `Max-Age=0` —
это «удалить немедленно». `CookieJar.removeExpired()` такую cookie тоже не удаляет (опирается на
тот же `isExpired()`).
Где: `src/cookie.ts:139-150` (`isExpired` смотрит только `expires`).
Как проявляется для пользователя: cookie-«удалялки» вида `name=; Max-Age=0` (и просто куки с
нулевым maxAge) живут в Jar вечно, пока вручную не выкинуть.

## Доказательство

- **Контракт:** `tests/unit/cookie-validator.test.ts:319` — `0, // expire immediately` для maxAge;
  MDN по Set-Cookie (ссылка в самом коде, `src/cookie.ts:181`): Max-Age 0/отрицательный —
  cookie удаляется. Класс: `hard`.
- **Запуск:** `bun .issues/0011_max-age-zero-not-expired/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL maxAge 0 isExpired: actual=false expected=true
  FAIL parsed Max-Age=0 isExpired: actual=false expected=true
  BUG REPRODUCED (2 failing check(s))
  ```
  Ожидалось: `true` для программного и распарсенного случаев. Факт: `false`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL programmatic maxAge 0: actual=false expected=true
  FAIL parsed Max-Age=0: actual=false expected=true
  FAIL removeExpired drops Max-Age=0, keeps positive: actual=["dead","alive"] expected=["alive"]
  ok maxAge 3600 not expired: actual=false expected=false
  ok past expires still expired: actual=true expected=true
  ok no expiry not expired: actual=false expected=false
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

`isExpired()` (`src/cookie.ts:139-150`) учитывает только `expires` и полностью игнорирует
`maxAge`; `CookieJar.removeExpired()` (`src/cookiejar.ts:85-87`) делегирует ему. Ограничение
класса: момента получения cookie класс не хранит, поэтому для `maxAge > 0` «истёк ли срок»
вычислить невозможно в принципе — но `maxAge <= 0` определимо без него.

## Возможное решение

- **Предпочтительно:** в `isExpired()` первой проверкой: `if (this.maxAge !== undefined && this.maxAge <= 0) return true;`
  Плюс: закрывает определимый случай, регрессии для положительного maxAge нет. Минус: семантика
  `maxAge > 0` по-прежнему не проверяется (нет времени получения) — стоит отразить в JSDoc метода.
- Альтернатива (больше): хранить время создания/получения и считать срок по нему — меняет модель
  класса, вне минимального фикса.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение,
  включая `removeExpired` и регрессионные проверки).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/cookie.ts`: первой проверкой `isExpired()` идёт `maxAge !== undefined && maxAge <= 0` (RFC 6265 §5.2.2: Max-Age имеет приоритет над Expires, ноль и ниже — немедленное истечение, что также чинит `CookieJar.removeExpired()`); в JSDoc отражено, что положительный maxAge без времени получения не оценивается.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
