# 0028 — CookieJar constructor молча возвращает пустой Jar на mixed/неподдерживаемых входах

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:16 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `new CookieJar([cookie, jar])` — смешанный массив валидных по отдельности входов —
даёт пустой Jar без ошибки. То же для plain-объектов и строк: всё молча игнорируется.
Где: `src/cookiejar.ts:6-21` (ветки только для однородных массивов, fallthrough без `else`).
Как проявляется для пользователя: куки теряются молча при любом нестандартном, но разумном
входе конструктора (JS-потребители без типов — в первую очередь).

## Доказательство

- **Контракт:** каждая часть смешанного входа принимается в другой форме конструктора
  (`src/cookiejar.ts:6-20`), `add()` принимает строки (`:28-31`); молчаливая потеря данных
  недопустима ни при каком входе. Класс: `hard`.
- **Запуск:** `bun .issues/0028_cookiejar-constructor-silent-empty/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL mixed Cookie+Jar array length: actual=0 expected=2
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: 2 cookie из смешанного массива. Факт: пустой Jar.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL mixed Cookie+Jar: actual=0 expected=2
  FAIL mixed Jar+Cookie: actual=0 expected=2
  FAIL plain objects throw: actual=0 expected="threw: TypeError"
  FAIL string input throws: actual=0 expected="threw: TypeError"
  FAIL string array throws: actual=0 expected="threw: TypeError"
  ok single Cookie: actual=1 expected=1
  ok Cookie array: actual=2 expected=2
  ok CookieJar array: actual=2 expected=2
  ok empty jar: actual=0 expected=0
  BUG REPRODUCED (5 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

Конструктор ветвит только однородные массивы (`every(Cookie)` / `every(CookieJar)`,
`src/cookiejar.ts:11-15`); любой другой вход проваливается сквозь условия в пустой Jar.

## Возможное решение

- **Предпочтительно:** обрабатывать элементы массива по типам по отдельности (Cookie → add,
  CookieJar → слияние), а неподдерживаемые формы (plain-объекты, строки, смешанные с мусором)
  отклонять `TypeError` вместо молчаливого пустого Jar. Плюс: ничего не теряется молча.
  Минус: строже для JS-потребителей, полагавшихся на «пусто при мусоре» (такого контракта не было).
- Альтернатива: принимать ещё и строки/plain-объекты через те же пути, что `add`/парсинг. Минус:
  расширяет сигнатуру конструктора за пределы задокументированной.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/cookiejar.ts`: элементы массива обрабатываются поэлементно (Cookie → add, CookieJar → слияние), неподдерживаемые входы и элементы бросают `TypeError` вместо молчаливого пустого Jar; однородные формы сохранены.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
