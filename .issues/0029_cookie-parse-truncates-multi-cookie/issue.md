# 0029 — Cookie.parse молча обрезает multi-cookie вход до первой cookie

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:18 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `Cookie.parse('a=1; Domain=example.com, b=2; Domain=example.com')` возвращает только
`a`, хотя файловый парсер видит обе; `CookieJar.add(string)` наследует ту же тихую потерю.
Однокоучный класс не может вернуть две куки — но должен громко отказаться, а не обрезать.
Где: `src/cookie.ts:308-310` (`cookies[0]` без проверки длины), `src/cookiejar.ts:28-31`.
Как проявляется для пользователя: склеенные заголовки и файлы теряют все куки после первой —
молча, включая в Jar.

## Доказательство

- **Контракт:** `Cookie` — класс одной cookie (`src/cookie.ts:5`); паритет с файловым парсером
  (`CookieParser.parse` возвращает 2). Класс: `parity` / `docs-conflict`.
- **Запуск:** `bun .issues/0029_cookie-parse-truncates-multi-cookie/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL multi-cookie Cookie.parse throws: actual=false expected=true
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: исключение при двух куках. Факт: тихий возврат первой.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL Cookie.parse multi throws: actual=false expected=true
  FAIL new Cookie(multi-string) throws: actual=false expected=true
  FAIL CookieJar.add(multi-string) throws: actual=false expected=true
  ok single cookie still parses (regression): actual="a" expected="a"
  ok file parser still returns both (regression): actual=2 expected=2
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

`Cookie.parse` берёт `cookies[0]` без проверки, что результат ровно один
(`src/cookie.ts:308-310`, комментарий «Берем первый найденный cookie» фиксирует выбор, но не
предупреждает вызывающего); `Jar.add(string)` идёт тем же путём.

## Возможное решение

- **Предпочтительно:** `Cookie.parse` (и строковая форма конструктора) бросает при количестве
  cookie ≠ 1; `Jar.add(string)` наследует громкую ошибку. Плюс: потеря невозможна молча.
  Минус: код, полагавшийся на «первую попавшуюся», сломается — но он и так терял данные.
- Альтернатива: `Jar.add(string)` добавлять все куки, а `Cookie.parse` оставить как есть. Минус:
  две разные семантики одного входа останутся.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/cookie.ts`: `Cookie.parse` бросает при количестве cookie ≠ 1 (0 — прежняя ошибка пустого результата, >1 — новая явная); строковый конструктор и `CookieJar.add(string)` наследуют громкое поведение через тот же путь.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
