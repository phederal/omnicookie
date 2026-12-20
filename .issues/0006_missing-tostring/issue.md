# 0006 — toString() не переопределён: String(cookie) даёт «[object Object]»

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:54 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: JSDoc-примеры класса `Cookie` трижды вызывают `cookie.toString()` и ожидают строку
вида `"name=value; Path=/; SameSite=Lax"`. Фактически `toString()` не переопределён:
`String(cookie)`, `` `${cookie}` `` и `cookie.toString()` возвращают `"[object Object]"`
наследованное от `Object.prototype`.
Где: `src/cookie.ts` (метод отсутствует; расхождение с примерами в `:10`, `:15`, `:20`).
Как проявляется для пользователя: логирование, интерполяция и любой код, полагающийся на
примеры из документации, получает мусор вместо cookie.

## Доказательство

- **Контракт:** `src/cookie.ts:10` — `console.log(cookie.toString()); // "name=value; Path=/; SameSite=Lax"`;
  те же ожидания на `:15` и `:20`. Класс: `hard` (внутренняя документация противоречит поведению).
  Оговорка: примеры на `:15`/`:20` не содержат `SameSite=Lax`, который `toSetCookie()` добавляет
  по дефолту (`src/cookie.ts:60`, `:174`) — при фиксе формулировку примеров надо выровнять,
  семантику «toString = сериализация» это не отменяет; проба поэтому сверяет равенство с
  `toSetCookie()`, а не с литералами примеров.
- **Запуск:** `bun .issues/0006_missing-tostring/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL String(cookie) === cookie.toSetCookie(): actual="[object Object]" expected="name=value; Path=/; SameSite=Lax"
  FAIL cookie.toString() === cookie.toSetCookie(): actual="[object Object]" expected="name=value; Path=/; SameSite=Lax"
  BUG REPRODUCED (2 failing check(s))
  ```
  Ожидалось: сериализация cookie (пример на `:10`). Факт: `"[object Object]"`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL built String(): actual="[object Object]" expected="name=value; Path=/; SameSite=Lax"
  FAIL built toString(): actual="[object Object]" expected="name=value; Path=/; SameSite=Lax"
  FAIL built template literal: actual="[object Object]" expected="name=value; Path=/; SameSite=Lax"
  FAIL parsed String(): actual="[object Object]" expected="session=abc; Domain=example.com; Path=/; Secure; HttpOnly; SameSite=Lax"
  FAIL fromObject String(): actual="[object Object]" expected="n=v; Domain=example.com; Path=/; Secure; HttpOnly; SameSite=Lax"
  FAIL built is not [object Object]: actual=true expected=false
  BUG REPRODUCED (6 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

Класс не переопределяет `toString()`. Поиск по `src/cookie.ts`: `toString` встречается только
в JSDoc-примерах (`:10`,`:15`,`:20`) и в вызовах на числах/датах (`:201`,`:204`,`:206`).
При этом `serialize()` (`:253-255`) уже делегирует в `toSetCookie()` — то есть нужная реализация
по сути существует под другим именем.

## Возможное решение

- **Предпочтительно:** `toString() { return this.toSetCookie(); }` (можно рядом с `serialize()`)
  и поправить JSDoc-примеры `:15`/`:20` под фактический `SameSite=Lax` из дефолта. Плюс: примеры
  начинают работать буквально. Минус: `String(cookie)` в логах станет длинной строкой вместо
  `[object Object]` — это и есть ожидаемое поведение.
- Альтернатива: `toString()` → `toCookieString()`. Минус: противоречит примерам с атрибутами
  (`Domain=...; Path=/; Secure; HttpOnly`).

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/cookie.ts`: добавлен `toString()` с делегированием в `toSetCookie()` рядом с `serialize()`; JSDoc-примеры на `:15`/`:20` дополнены отсутствовавшим `; SameSite=Lax`.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
