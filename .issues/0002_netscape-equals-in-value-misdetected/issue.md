# 0002 — Netscape-строка со значением, содержащим `=`, не распознаётся как Netscape

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:54 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: валидная Netscape строка `.example.com\tTRUE\t/\tTRUE\t0\tsession\tabc==` (значение с
base64-padding `=`) через `CookieParser.parse` даёт **0 cookies**: строка уходит в Set-Cookie
парсер, имя получается мусором, валидатор отклоняет. Прямой `NetscapeParser.parse` ту же строку
парсит правильно (`value="abc=="`).
Где: `src/file-extractor.ts:253-265` (проверка `hasEquals` раньше структуры Netscape) и
`src/format-detector.ts:18-24` (fast-path `=`+`;` раньше проверки Netscape).
Как проявляется для пользователя: каждая Netscape cookie со значением вида `token==`/`token=`
(base64 без обрезки padding, обычное дело для токенов) теряется из файла целиком и молча
(только запись в `errors`).

## Доказательство

- **Контракт:** формат Netscape — 7 полей через таб (`README.md:221-227`); порядок проверок в
  самом детекторе показывает намерение: в fallback сначала JSON, потом Netscape, потом
  Set-Cookie (`src/format-detector.ts:37-54`); прямой парсер справляется (`NetscapeParser.parse`
  на той же строке — см. `ok direct parser eq value` в fixed-пробе). Класс: `parity`
  (прямой парсер vs полный пайплайн) + `hard` для `CookieParser`.
- **Запуск:** `bun .issues/0002_netscape-equals-in-value-misdetected/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL cookie count: actual=0 expected=1
  FAIL name: actual=undefined expected="session"
  FAIL value: actual=undefined expected="abc=="
  FAIL domain: actual=undefined expected=".example.com"
  BUG REPRODUCED (4 failing check(s))
  ```
  Ожидалось: 1 cookie `session=abc==`. Факт: 0 cookies.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL eq cookie count: actual=0 expected=1
  FAIL eq value: actual=undefined expected="abc=="
  FAIL eq stats netscape: actual=0 expected=1
  FAIL detector eq+semi format: actual="cookie-string" expected="netscape"
  ok direct parser eq value: actual="abc==" expected="abc=="
  ok detector set-cookie: actual="set-cookie" expected="set-cookie"
  BUG REPRODUCED (4 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; в fixed-пробу до фикса добавлены guards: 7-парный cookie-string остаётся cookie-string, space-Netscape и `#HttpOnly_` с `=`+`;` в значении детектируются как Netscape; существующие проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

`FileExtractor.processNormalLine` (`src/file-extractor.ts:253-265`): ветка Netscape проверяется
только при `!hasEquals`, а `=` в значении ставит `SET_COOKIE` до любой структурной проверки.
У детектора fast-path `src/format-detector.ts:18-24` для строк с `=` и `;` возвращает
Set-Cookie/CookieString раньше, чем fallback успевает проверить Netscape
(`src/format-detector.ts:45-51` недостижим для таких строк). Значение с `;` при этом дополнительно
отсекается валидатором значения (`src/cookie-validator.ts:6-7`) — это отдельное осознанное правило,
вне объёма бага; fixed-проба потому проверяет для `;`-случая только классификацию детектора.

## Возможное решение

- **Предпочтительно:** проверять структуру Netscape (7 tab-полей) **раньше** классификации по `=` —
  в обоих местах (`processNormalLine` и `CookieFormatDetector.detect`), лучше общим хелпером.
  Плюс: padding в значениях перестанет ломать файлы. Минус: line с 7 tab-полями и `=` в первом
  поле теоретически может быть мусорной строкой — но NetscapeParser и так требует 7 полей.
- Альтернатива: считать Netscape только если кроме `=` структура совпала строго (домен/TRUE/FALSE
  в нужных полях) — строже, но больше кода.

Связанная задача: 0001 (тот же `processNormalLine`).

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором с точной спекой ревью; реализация делегирована исполнителю. Исправлено строгим Netscape pre-check в обоих местах (`src/format-detector.ts` перед fast-path, `src/file-extractor.ts` перед веткой `hasEquals`): 7 полей и `fields[1]`/`fields[3]` ∈ {TRUE,FALSE} (с поддержкой `#HttpOnly_`). Loose-fallback детектора не изменён. Значение с `;` на полном пути по-прежнему отсекает валидатор значения — вне объёма фикса.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
