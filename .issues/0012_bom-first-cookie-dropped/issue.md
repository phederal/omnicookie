# 0012 — BOM в начале файла убивает первую cookie

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:54 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: файл с UTF-8 BOM (`\uFEFF`) перед первой строкой теряет первую cookie:
`CookieParser.parse("\uFEFFa=v; Domain=example.com")` даёт 0 cookies (имя с BOM отклоняет
валидатор). Без BOM та же строка парсится нормально; со второй строки всё работает.
Где: `src/file-extractor.ts:41-42` (trim только пробел/таб), `src/parser.ts:11-25` (BOM нигде
не срезается).
Как проявляется для пользователя: файлы куки, сохранённые Windows-редакторами/браузерами
с BOM (типичный сценарий для этой библиотеки), теряют ровно одну cookie — первую — молча,
кроме записи в `errors`.

## Доказательство

- **Контракт:** инвариант «BOM — служебный маркер кодировки, содержимое файла то же»:
  `String.prototype.trim()` BOM удаляет, поэтому `Cookie.parse` (он триммит вход,
  `src/cookie.ts:281`) такой префикс переживает, а `CookieFormatDetector` триммит строку через
  `.trim()` (`src/format-detector.ts:9`) — а экстрактор нет. Класс: `parity` (BOM vs без BOM,
  один путь vs другой).
- **Запуск:** `bun .issues/0012_bom-first-cookie-dropped/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL cookie count with BOM: actual=0 expected=1
  FAIL first cookie name with BOM: actual=undefined expected="a"
  BUG REPRODUCED (2 failing check(s))
  ```
  Ожидалось: 1 cookie `a`. Факт: 0 cookies.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL BOM set-cookie count: actual=0 expected=1
  FAIL BOM set-cookie name: actual=undefined expected="a"
  FAIL BOM + second line count: actual=1 expected=2
  FAIL BOM + second line names: actual=["b"] expected=["a","b"]
  ok BOM netscape count: actual=1 expected=1
  ok BOM netscape name: actual="session" expected="session"
  ok no BOM unchanged: actual="a" expected="a"
  BUG REPRODUCED (4 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

Экстрактор срезает по краям строки только `0x20`/`0x09` (`src/file-extractor.ts:41-42`); BOM
(`0xFEFF`) остаётся первым символом и при Set-Cookie пути попадает в имя cookie — валидатор его
отклоняет. Netscape-путь BOM переживает: домен проходит через `normalizeDomain`, который делает
полноценный `domain.trim()` (`src/utils.ts:5`), а `String.prototype.trim()` BOM удаляет. Стабильно
красным является Set-Cookie путь — он и есть предмет бага.

## Возможное решение

- **Предпочтительно:** срезать один начальный `\uFEFF` один раз при входе — в
  `CookieParser.parse` (до чанкинга и экстрактора) или в начале `FileExtractor.extractCookieLines`.
  Плюс: одна правка закрывает все форматы первой строки. Минус: нет значимых.
- Альтернатива: добавить `0xFEFF` в trim-набор экстрактора на каждой строке. Минус: BOM в середине
  файла — не валиден, а код усложняется без выгоды.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/parser.ts`: один начальный `\uFEFF` срезается в `CookieParser.parse` после конверсии объекта в строку, до chunk-проверки и экстрактора.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
