# 0025 — Программные конструкторы не валидируют ничего: CRLF-инъекция в заголовки дословно

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:19 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `new Cookie('n', 'v\r\nSet-Cookie: evil=1').toSetCookie()` эмитит CRLF как есть;
имена с `;`, домены и пути с инъекциями, `expires:'not-a-date'` → `Expires=Invalid Date`,
`sameSite:'Bogus'` (каст), пустое имя — всё принимается и сериализуется. Валидатор существует и
применяется только на пути парсинга файлов.
Где: `src/cookie.ts:80-133` (конструкторы/`applyOptions` без вызовов валидатора).
Как проявляется для пользователя: любой программно собранный заголовок с пользовательскими
значениями становится вектором response-splitting/injection; три формы конструктора при этом
ведут себя по-разному (объект с пустым именем бросает, `(name,value)` — нет).

## Доказательство

- **Контракт:** RFC 6265 §4.1.1 — cookie-name = token, cookie-value исключает CTL/`;`/пробелы
  вне кавычек; библиотека сама кодирует эти правила в `CookieValidator` и применяет на парсинге;
  README `README.md:192-194` документирует три формы конструктора как эквивалентные.
  Класс: `hard`.
- **Запуск:** `bun .issues/0025_constructor-skips-validation/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL CRLF value rejected (construct or serialize): actual=false expected=true
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: отклонение на конструкторе или сериализации. Факт: заголовок с CRLF эмитится дословно.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL value with CRLF rejected: actual=false expected=true
  FAIL name with semicolon rejected: actual=false expected=true
  FAIL value with semicolon rejected: actual=false expected=true
  FAIL domain with semicolon rejected: actual=false expected=true
  FAIL path with CRLF rejected: actual=false expected=true
  FAIL unparseable expires string rejected: actual=false expected=true
  FAIL bogus sameSite rejected: actual=false expected=true
  FAIL empty name rejected: actual=false expected=true
  ok valid construction still works: actual=true expected=true
  BUG REPRODUCED (8 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

`CookieValidator.validate` вызывается только из файлового пайплайна (`src/parser.ts`);
конструкторы класса и `applyOptions` значения не проверяют, сериализаторы пишут поля дословно.

## Возможное решение

- **Предпочтительно:** валидировать в конструкторах/`applyOptions` теми же правилами, что у
  валидатора (имя — token, значение — cookie-octet/quoted, домен/path по каноническим правилам,
  expires разбирается в дату, sameSite — union), бросая `TypeError` при нарушении; пустое имя
  отклонять во всех формах одинаково. Плюс: инъекции невозможны из API. Минус: ломающее изменение
  для тех, кто собирал «свободные» куки (осознанно, с мажорной семантикой).
- Альтернатива: валидировать только на сериализации. Минус: объект может долго жить невалидным,
  а ошибки всплывают поздно; проба принимает оба слоя, решение — за владельцем.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение;
  допускает отклонение и на конструкторе, и на сериализации).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/cookie.ts`: ветки `(name,value,options)` и объектная ветка завершаются `assertValid()` — проверкой полей правилами `CookieValidator` (expires нормализуется только для проверки: Date/строка → unix-секунды) с `TypeError` при нарушении; строковая ветка покрыта транзитивно через `Cookie.parse`; no-arg форма `new Cookie()` сохранена как legacy-исключение без валидации.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0. Побочный эффект осознанный: рантайм-значения вне канонических union (lowercase sameSite и т.п.) теперь бросают в конструкторе, а не только в парсере.
Связанные задачи: 0019 (path-сторона той же поверхности), 0024 (кросс-полевое правило).
