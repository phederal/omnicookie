# 0034 — Неудачные детекции молча выпадают: total посчитан, cookies нет, ошибок нет

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:30 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: детекции, давшие `null` от парсера, не дают ни cookie, ни записи в `errors`:
`{"invalid": json}` → `total=1, valid=0, errors=[], cookies=[]`; элемент JSON-массива без
`value` молча пропускается внутри массива. Посчитанная в `total` строка не учитывается ни как
валидная, ни как ошибочная.
Где: `src/parser.ts:58-60` (пропуск `null` без ошибки), `src/parsers/json-parser.ts:12`
(`continue` без сигнала), `:38-40` (catch → `null`).
Как проявляется для пользователя: битые куки в файле исчезают без следа — ни пользователю,
ни логам не видно, что что-то потерялось.

## Доказательство

- **Контракт:** `src/types.ts:29-37` — результат обязан учитывать каждую посчитанную попытку
  (cookie или ошибка); существующий catch-путь парсера (`src/parser.ts:101`) показывает принятый
  в библиотеке формат учёта потерь — но он недостижим, потому что парсеры возвращают `null`
  вместо исключений. Класс: `hard`.
- **Запуск:** `bun .issues/0034_silent-null-parse-drops/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  ok cookies: actual=0 expected=0
  FAIL errors recorded: actual=false expected=true
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: хотя бы одна запись в `errors`. Факт: пусто.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  ok bad json: no cookies: actual=0 expected=0
  FAIL bad json: error recorded: actual=false expected=true
  ok empty name: no cookies: actual=0 expected=0
  FAIL empty name: error recorded: actual=false expected=true
  ok partial json array: valid kept: actual=["a"] expected=["a"]
  FAIL partial json array: skipped item errored: actual=false expected=true
  ok valid input: cookie kept: actual=1 expected=1
  ok valid input: no errors: actual=0 expected=0
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0; регрессии 0032/0033 exit=0 (перепроверено оркестратором).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

Парсеры сигнализируют неудачу не исключением, а `null`/пропуском элемента
(`src/parsers/json-parser.ts:12,38-40`, `src/parsers/setcookie-parser.ts:36`,
`src/parsers/netscape-parser.ts:20`), а `parseHandler` обрабатывает только непустые результаты
и пустой массив без ошибки не фиксирует (`src/parser.ts:58-60`).

## Возможное решение

- **Предпочтительно:** в `parseHandler` для `null`/пустого результата и для пропущенных
  JSON-элементов записывать ошибку принятого формата (`Line {n}: Failed to parse - …` либо
  валидаторный эквивалент), не меняя сигнатуры парсеров. Плюс: каждая потеря видима. Минус:
  шум на намеренно отсекаемых детекциях (мусорные строки, которые экстрактор принял за cookie) —
  приемлемо, для того `errors` и существует.
- Альтернатива: парсеры бросают исключения вместо `null`. Минус: ломает прямые вызовы парсеров
  (тесты ожидают `null`).

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/parser.ts`: null-результат детекции фиксируется ошибкой `Line {n}: Failed to parse - no valid cookie found`, пропущенные элементы JSON-массива учитываются сравнением числа элементов сырого JSON с числом результатов (по одной ошибке на элемент); сигнатуры парсеров не изменены.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0, регрессии 0032/0033 exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
Связанные задачи: 0032 (стат-уровень того же учёта), 0033 (номера строк в ошибках).
