# 0003 — Cookie с пустым значением отклоняется конструктором-объектом

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:52 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: пустое значение cookie (`value: ""`) — валидно на всех слоях ниже (валидатор,
SetCookieParser, StringParser, CookieParser), но `new Cookie({name:"a", value:""})` и
`Cookie.parse("a=; Domain=example.com")` бросают «Cookie object must have name and value
properties». Заодно CookieJar молча теряет такую cookie при round-trip `stringify → parse`.
Где: `src/cookie.ts:109`.
Как проявляется для пользователя: куки с пустым значением (легитимный способ «стереть» cookie,
`name=; Max-Age=0`) нельзя создать объектом, распарсить через `Cookie.parse` или сохранить в Jar —
хотя `CookieParser.parse` ту же строку успешно возвращает.

## Доказательство

- **Контракт:** `tests/unit/cookie-validator.test.ts:52-61` и `:552-582` — пустое значение валидно
  (в отличие от `undefined`/`null`); `tests/unit/setcookie-parser.test.ts:61-65` и
  `tests/unit/string-parser.test.ts:38-41` — парсеры принимают пустое значение; `CookieParser`
  возвращает его в пробе (`ok CookieParser value`). Класс: `parity` между слоями + `hard`
  (Cookie.parse эквивалентен CookieParser по README, но падает там, где парсер успешен).
- **Запуск:** `bun .issues/0003_empty-value-cookie-object-rejected/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  ok CookieParser count: actual=1 expected=1
  ok CookieParser value: actual="" expected=""
  FAIL Cookie.parse empty value: actual="threw: Failed to parse cookie string: Cookie object must have name and value properties" expected=""
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `Cookie.parse` возвращает cookie с `value=""`. Факт: исключение.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL object ctor empty value: actual="threw: Cookie object must have name and value properties" expected=""
  FAIL Cookie.parse empty value: actual="threw: Failed to parse cookie string: Cookie object must have name and value properties" expected=""
  FAIL CookieJar round-trip keeps empty-value cookie: actual=0 expected=1
  ok CookieParser empty value: actual="" expected=""
  ok object ctor missing value throws: actual="threw: Cookie object must have name and value properties" expected="threw: Cookie object must have name and value properties"
  ok object ctor missing name throws: actual="threw: Cookie object must have name and value properties" expected="threw: Cookie object must have name and value properties"
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

`src/cookie.ts:109`: `if (!cookieObject.name || !cookieObject.value)` — проверка на falsy
смешивает отсутствующее значение с пустой строкой. Дальше баг наследуется двумя путями:
`Cookie.parse` (`src/cookie.ts:287` — `new Cookie(cookieInit)`) и `CookieJar.parse`, который
ловит исключение и молча отфильтровывает cookie (`src/cookiejar.ts:129-133`).

## Возможное решение

- **Предпочтительно:** проверять именно отсутствие: `value === undefined || value === null` (и
  непустое имя), текст ошибки для отсутствующих полей сохранить. Плюс: минимальная правка, все
  слои начинают соглашаться. Минус: нет значимых.
- Отдельно стоит аудит похожих falsy-проверок (например `if (this.expires)` в сериализаторах
  пропускает `expires=0` — это session-семантика, осознанно, в этот баг не входит).

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение,
  включая сохранение throw при действительно отсутствующих name/value).

## Решение (итоговое)

Принято оркестратором по итогам параллельного ревью; реализация делегирована исполнителю. Исправлено в `src/cookie.ts:109`: проверяются только отсутствующие/`undefined`/`null` значения (пустая строка валидна по RFC 6265 и согласована с валидатором), текст ошибки сохранён.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
