# 0014 — Валидатор имени cookie пропускает разделители (`(`, `,`, `/`, `"`, …)

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:52 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `CookieValidator.validate({name:"a(b", value:"v", domain:"example.com"})` возвращает
ноль ошибок. То же для имён с `,` `/` `"` `\` `@` `[` `?` `{` `<` `>` — это не
cookie-имена по RFC 6265 (имя обязано быть token), библиотека их пропускает и потом сериализует
в невалидные заголовки.
Где: `src/cookie-validator.ts:6` (regex имени).
Как проявляется для пользователя: мусорные/враждебные имена из импортируемых файлов проходят
«валидацию» и попадают в jar и в исходящие заголовки, где ломают формат; валидатор не выполняет
свою заявленную работу.

## Доказательство

- **Контракт:** `src/cookie-validator.ts:5` — комментарий над regex прямо заявляет «RFC 6265
  regex для валидации»; RFC 6265 §4.1.1 определяет `cookie-name = token`, а token (RFC 2616
  §2.2) исключает разделители `()<>@,;:\"/[]?={}` SP HT и управляющие символы. Ошибка валидатора
  при этом обещает проверку только на `=`, `;`, пробелы (`src/cookie-validator.ts:24`) — шире
  контракта не заявляет, и тесты (`tests/unit/cookie-validator.test.ts:91-112`) проверяют ровно
  эти символы, дыру не закрывая. Класс: `hard` (regex не соответствует заявленному RFC 6265).
- **Запуск:** `bun .issues/0014_validator-name-allows-separators/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL name with '(' is rejected (error count > 0): actual=false expected=true
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: ошибка валидации. Факт: ошибок нет.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL reject name "a(b": actual=false expected=true
  FAIL reject name "a)b": actual=false expected=true
  FAIL reject name "a,b": actual=false expected=true
  FAIL reject name "a/b": actual=false expected=true
  FAIL reject name "a\"b": actual=false expected=true
  FAIL reject name "a\\b": actual=false expected=true
  FAIL reject name "a@b": actual=false expected=true
  FAIL reject name "a[b": actual=false expected=true
  FAIL reject name "a]b": actual=false expected=true
  FAIL reject name "a?b": actual=false expected=true
  FAIL reject name "a{b": actual=false expected=true
  FAIL reject name "a}b": actual=false expected=true
  FAIL reject name "a<b": actual=false expected=true
  FAIL reject name "a>b": actual=false expected=true
  ok reject name "a;b": actual=true expected=true
  ok reject name "a=b": actual=true expected=true
  ok accept name "sessionid": actual=0 expected=0
  ok accept name "user_id": actual=0 expected=0
  ok accept name "auth-token": actual=0 expected=0
  ok accept name "SESSIONID": actual=0 expected=0
  ok accept name "a": actual=0 expected=0
  ok accept name "test123": actual=0 expected=0
  ok accept name "__Secure-ID": actual=0 expected=0
  ok accept name "__Host-id": actual=0 expected=0
  BUG REPRODUCED (14 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; в fixed-пробу до фикса добавлен невалидный прецедент `a:b`, существующие проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

`COOKIE_NAME_REGEX` (`src/cookie-validator.ts:6`) построен диапазонами
`!`–`:` и `>`–`~` плюс одиночный `<`: диапазоны включают разделители token
(`"` `(` `)` `,` `/` — внутри первого; `@` `[` `\` `]` `?` `{` — внутри второго).
Настоящий token — не непрерывный диапазон, а явный список tchar
(`!#$%&'*+-.^_`|~` + DIGIT + ALPHA), чем regex выше не является.

## Возможное решение

- **Предпочтительно:** заменить regex на tchar-список RFC 7230/token:
  `/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/` и обновить текст ошибки валидатора
  (`src/cookie-validator.ts:24`), который сейчас обещает только `= ; whitespace`.
  Плюс: контракт (комментарий «RFC 6265») начинает выполняться. Минус: строже для ранее
  принимавшихся экзотических имён — но они и так невалидны для браузеров.
- Валидацию **значения** (`COOKIE_VALUE_REGEX`, `src/cookie-validator.ts:7`) этим фиксом не трогать:
  тесты осознанно разрешают в значениях JSON-строки с кавычками и запятыми
  (`tests/unit/cookie-validator.test.ts:121`), это отдельное решение владельца.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/cookie-validator.ts`: `COOKIE_NAME_REGEX` заменён на точный RFC 9110 token (tchar, как требует RFC 6265 для cookie-name), текст ошибки обновлён с сохранением префикса `Invalid cookie name`. `COOKIE_VALUE_REGEX` не тронут.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
