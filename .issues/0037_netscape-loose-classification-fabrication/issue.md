# 0037 — Loose-классификация Netscape в экстракторе фабрикует cookie из лог-строк

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:19 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: лог-строка из 7 пробельных токенов с `TRUE` где угодно классифицируется экстрактором
как Netscape, и `CookieParser` фабрикует из неё валидную cookie. При этом tab-строка с
невалидными булевыми флагами (`INVALID`/`NOTBOOL`), которую прямо принимают `NetscapeParser`,
детектор и валидатор (запинено компонентно), экстрактор отбрасывает — 0 cookies.
Где: `src/file-extractor.ts` loose-ветка в `processNormalLine` (7 полей + подстрока
`TRUE`/`FALSE` где угодно) против строгого хелпера в том же файле (фикс 0002);
`src/format-detector.ts` fallback ещё свободнее (ровно 7 полей).
Как проявляется для пользователя: смешанные файлы с логами получают выдуманные cookie;
настоящие Netscape-строки с битыми флагами теряются именно на полном пути.

## Доказательство

- **Контракт:** строгий формат задан самим кодом после 0002 (поля 2 и 4 — `TRUE`/`FALSE`);
  компонентные пины: детектор принимает INVALID-булевы (`tests/unit/format-detector.test.ts:118-122`),
  парсер+валидатор принимают ту же строку (`tests/unit/integration.test.ts:10-25`) — экстрактор им
  противоречит в обе стороны. Класс: `hard`.
- **Запуск:** `bun .issues/0037_netscape-loose-classification-fabrication/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL fabricated cookie count: actual=1 expected=0
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: 0 cookies из лог-строки. Факт: сфабрикована 1 (`{domain:"worker007.example", path:"/usr", name:"cleanup", value:"TRUE"}` по охотнику).
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL log line yields no cookie: actual=1 expected=0
  ok seven-pair cookie-string count: actual=7 expected=7
  ok seven-pair not netscape: actual=0 expected=0
  ok detector loose pin intact: actual="netscape" expected="netscape"
  ok pipeline strict: invalid-bool tab line yields no cookie: actual=0 expected=0
  ok genuine tab netscape: actual=1 expected=1
  ok genuine dotted TRUE netscape: actual="session" expected="session"
  BUG REPRODUCED (1 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

Loose-ветка экстрактора требует лишь ровно 7 полей (tab+space) и подстроку `TRUE`/`FALSE` где
угодно в строке, игнорируя позиции флагов; строгий хелпер из 0002 пробуется раньше, но loose-ветка
остаётся fallback-ом и срабатывает на пробельных строках. Для INVALID-строки наоборот: строгий
хелпер не проходит, loose не видит `TRUE`/`FALSE` подстроки — строка потеряна.

## Возможное решение

- **Предпочтительно:** убрать loose-ветку экстрактора — классификация Netscape в пайплайне только
  строгая (поля 2/4 — `TRUE`/`FALSE`), как хелпер 0002. Плюс: фабрикация прекращается, один критерий.
  Минус: INVALID-строка на полном пути по-прежнему не парсится (компонентный пин детектора
  сохраняется — фиксирующая проба это разводит явно); это осознанный трейдофф в пользу отсутствия
  фабрикаций.
- Альтернатива: loose-ветку ограничить tab-строками (пробельные 7 токенов не Netscape). Плюс:
  INVALID-tab-строка проходит, лог-строка — нет. Минус: два критерия в одном экстракторе остаются,
  space-вариант Netscape при этом умирает (он и так только lax-допущение).

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение,
  включая сохранение loose-пина детектора как компонентного API).

## Решение (итоговое)

Принято оркестратором (строгий вариант); реализация делегирована исполнителю. Исправлено в `src/file-extractor.ts`: loose-ветка `processNormalLine` удалена — классификация Netscape в пайплайне только строгая (хелпер 0002); детектор не тронут, его loose-поведение осталось запиненным компонентным API. Трейдофф зафиксирован пробой: INVALID-булева tab-строка пайплайном не принимается.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
Связанные задачи: 0002 (строгий pre-check), 0030 (префикс `#HttpOnly_`).
