# 0030 — Префикс #HttpOnly_ распознаётся по двум символам: '#HelloWorld…' превращается в cookie

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:25 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `NetscapeParser` проверяет только `#` + `H` и слепо срезает 10 символов:
`#HelloWorldexample.com\tTRUE…` даёт cookie с доменом `.dexample.com` и `httpOnly:true`.
Экстрактор в своей ветке принимает любую строку с `H` на месте 1 и `_` на месте 9 как Netscape
без структурной проверки. Везде else в репозитории контракт — точный префикс `#HttpOnly_`.
Где: `src/parsers/netscape-parser.ts:9-18`, `src/file-extractor.ts` ветка `#HttpOnly_` (~:136-144).
Как проявляется для пользователя: комментарии и мусорные строки вида `#Hello…` с семью полями
становятся настоящими cookie с искажённым доменом; настоящие комментарии с префиксом — ложными детекциями.

## Доказательство

- **Контракт:** точный префикс в детекторе (`src/format-detector.ts` — `startsWith('#HttpOnly_')`
  в трёх местах) и пины `tests/unit/format-detector.test.ts:102-106`,
  `tests/unit/file-extractor.test.ts:172-173`. Класс: `parity` + `hard`.
- **Запуск:** `bun .issues/0030_httponly-prefix-lax/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL '#HelloWorld...' is not a cookie: actual={"domain":".dexample.com","path":"/","secure":false,"expires":0,"name":"name","value":"value","httpOnly":true} expected=null
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `null`. Факт: cookie с доменом `.dexample.com` и `httpOnly:true`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  ok genuine #HttpOnly_ domain: actual=".example.com" expected=".example.com"
  ok genuine #HttpOnly_ flag: actual=true expected=true
  FAIL '#HelloWorld' rejected: actual={"domain":".dexample.com","path":"/","secure":false,"expires":0,"name":"name","value":"value","httpOnly":true} expected=null
  FAIL '#HttpOnlyX' (no underscore) rejected: actual={"domain":".example.com","path":"/","secure":false,"expires":0,"name":"name","value":"value","httpOnly":true} expected=null
  FAIL extractor: '#HttpOnly_' prose is not a detection: actual=1 expected=0
  ok extractor: genuine #HttpOnly_ line detected: actual=1 expected=1
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

NetscapeParser проверяет только два кодовых символа (`#`=35, `H`=72) и безоговорочно ставит
offset 10; экстрактор в `#HttpOnly_`-ветке не проверяет ни полный префикс, ни структуру полей.

## Возможное решение

- **Предпочтительно:** точный `startsWith('#HttpOnly_')` в обоих местах; экстрактор дополнительно
  требует структурную Netscape-форму (строгий критерий из 0002) перед детекцией. Плюс: один контракт
  на весь репозиторий. Минус: нет значимых.
- Альтернатива: проверять префикс только в парсере. Минус: проза с префиксом останется ложной детекцией экстрактора.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено: `NetscapeParser` признаёт HttpOnly только по точному `startsWith('#HttpOnly_')`, прочие `#…` — не cookie; экстрактор эмитит Netscape-детекцию для `#HttpOnly_`-строк только при прохождении строгой структурной проверки (с гардом хвостового таба из 0008), остальное — комментарий. Заодно удалён неиспользуемый хелпер `countChar`, осиротевший после 0037.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0. Примечание: во время этого фикса исполнитель обнаружил регрессию 0008 на не-HttpOnly пути (следствие удаления loose-ветки в 0037); она чинится отдельным следующим коммитом оркестратора и здесь не маскируется.
Связанные задачи: 0037 (классификация Netscape в экстракторе), 0002/0009.
