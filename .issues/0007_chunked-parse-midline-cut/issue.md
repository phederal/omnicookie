# 0007 — Чанкинг режет строки посередине и теряет cookie

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:52 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: одна длинная строка cookie (значение 150 символов, `Domain=example.com`) без чанков
парсится в 1 cookie, а с `{forceChunks:true, chunk:50}` — в **0 cookies** (мусорные ошибки
валидации по фрагментам). Однострочный JSON с длинным значением в чанках тоже теряется целиком и
молча (0 cookies, 0 ошибок). Чанкинг — внутренняя оптимизация, результат от него зависеть не должен.
Где: `src/parser.ts:167-187` (`splitChunks`).
Как проявляется для пользователя: на файлах >250KB (`src/parser.ts:20`) любая строка, у которой
в пределах 1000 символов перед границей чанка нет перевода строки (длинные токены!), разрезается
посередине и исчезает из результата.

## Доказательство

- **Контракт:** инвариант уже зафиксирован тестами — `tests/unit/parser.test.ts:206-215`
  «chunk size не меняет результат»; `chunk` в конфиге (`src/types.ts:57-60`) — параметр
  производительности (`src/parser.ts:19`), не семантики. Класс: `parity` (chunked vs plain).
- **Запуск:** `bun .issues/0007_chunked-parse-midline-cut/prove.probe.ts` из корня репозитория;
  exit=1.
- **Факт:**
  ```
  ok plain cookie count: actual=1 expected=1
  ok plain value length: actual=150 expected=150
  FAIL chunked cookie count: actual=0 expected=1
  FAIL chunked name: actual=undefined expected="sessionid"
  FAIL chunked value length: actual=undefined expected=150
  FAIL chunked domain: actual=undefined expected="example.com"
  BUG REPRODUCED (4 failing check(s))
  ```
  Ожидалось: чанкинг прозрачен, 1 cookie. Факт: 0 cookies.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL long line chunked count: actual=0 expected=1
  FAIL long line chunked value length: actual=undefined expected=150
  FAIL json chunked count: actual=0 expected=1
  FAIL json chunked name: actual=undefined expected="a"
  FAIL json chunked value length: actual=undefined expected=200
  ok ordinary plain names: actual=["a","b","c"] expected=["a","b","c"]
  ok ordinary chunked names: actual=["a","b","c"] expected=["a","b","c"]
  BUG REPRODUCED (5 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; в fixed-пробу до фикса добавлены проверки: длинная строка с последующими строками, строка >1000 символов после коротких, `chunk:0` бросает RangeError; существующие проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

`splitChunks` (`src/parser.ts:174-182`) ищет перевод строки только **назад** от границы и только
в пределах 1000 символов; если не нашёл — режет ровно в `position + chunkSize`, т.е. посреди
строки/JSON. Фрагменты уходят в `parseHandler` как самостоятельный текст: у Set-Cookie фрагменты
дают мусорные ошибки валидации, у JSON `JsonParser` возвращает `null` без записи в `errors`
(тихая потеря).

## Возможное решение

- **Предпочтительно:** никогда не резать посреди строки — если переноса назад нет, искать его
  **вперёд** (до следующего `\n` или EOF) и завершать чанк там. Плюс: прозрачность гарантирована
  при любом `chunk`. Минус: чанк может превысить `chunkSize` на длину самой длинной строки —
  приемлемо, корректность важнее границы.
- Альтернатива: при отсутствии переноса отдавать остаток контента одним чанком. По сути то же.
- Попутно (не доказано пробой, только hardening): валидировать `chunk > 0` — при `chunk<=0`
  генератор ниже может не продвигать позицию.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение
  для длинной Set-Cookie строки, длинного JSON и обычного многострочного файла).

## Решение (итоговое)

Принято оркестратором с правками ревью; реализация делегирована исполнителю. Исправлено в `src/parser.ts`: `splitChunks` при провале backward-условия ищет следующий `\n` вперёд и никогда не режет посреди строки; `chunk` обязан быть положительным целым (`RangeError` иначе). Гарантия прозрачности ограничена построчными записями и однострочным JSON; разрезание многострочного pretty-JSON чанками остаётся известным ограничением вне объёма этого фикса.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
