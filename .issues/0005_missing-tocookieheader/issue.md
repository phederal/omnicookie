# 0005 — Метод toCookieHeader() документирован, но отсутствует

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:54 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: README в списке методов `Cookie` обещает `toCookieHeader()` — «Alias for
toCookieString()». Такого метода у класса нет: `cookie.toCookieHeader()` бросает
`TypeError: cookie.toCookieHeader is not a function`.
Где: `src/cookie.ts` (метод отсутствует; есть только `toCookieString()` в `:269-271`).
Как проявляется для пользователя: код, написанный по README (HTTP-клиенты часто именуют именно
так заголовок `Cookie:`), падает в рантайме.

## Доказательство

- **Контракт:** `README.md:202` — «`toCookieHeader()` - Alias for toCookieString()».
  Класс: `hard` (прямое противоречие документации API).
- **Запуск:** `bun .issues/0005_missing-tocookieheader/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL typeof toCookieHeader: actual="undefined" expected="function"
  FAIL toCookieHeader() value (alias of toCookieString): actual="threw: cookie.toCookieHeader is not a function. (In 'cookie.toCookieHeader()', 'cookie.toCookieHeader' is undefined)" expected="session=abc"
  BUG REPRODUCED (2 failing check(s))
  ```
  Ожидалось: функция-алиас `toCookieString`. Факт: `undefined`, вызов бросает TypeError.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL typeof a.toCookieHeader: actual="undefined" expected="function"
  FAIL a.toCookieHeader() === a.toCookieString(): actual=undefined expected="session=abc"
  FAIL b.toCookieHeader() === b.toCookieString(): actual=undefined expected="auth=xyz"
  ok toCookieString unchanged: actual="session=abc" expected="session=abc"
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки). В тестах упоминаний `toCookieHeader` нет (поиск по `tests/` —
  пусто), т.е. тест-барьер не мешает.

## Причина (root cause)

Метод не реализован: в `src/cookie.ts` есть `toCookieString()` (`:269-271`), а обещанного алиаса
нет. Поиск `toCookieHeader` по `src/` даёт ноль совпадений.

## Возможное решение

- **Предпочтительно:** добавить однострочный алиас `toCookieHeader() { return this.toCookieString(); }`
  рядом с `toCookieString()`. Плюс: документация становится правдой, нулевая цена. Минус: нет.
- Альтернатива: убрать строку из README. Минус: имя `toCookieHeader` естественнее для HTTP-кода,
  пользователи будут искать именно его; алиас полезнее.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/cookie.ts`: добавлен метод `toCookieHeader()` — делегирующий алиас `toCookieString()` рядом с ним, как обещает `README.md:202`.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
