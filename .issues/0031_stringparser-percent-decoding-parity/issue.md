# 0031 — StringParser декодирует percent-encoding только в одном формате: значения и потери расходятся

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:14 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: только cookie-string путь percent-декодирует значения (`%20` → пробел, `%2520` →
`%20` — один слой кодирования уничтожен). Дальше пробел не проходит валидатор значения, и кука
теряется в пайплайне, хотя Set-Cookie/JSON/Netscape ту же строку сохраняют дословно.
Где: `src/parsers/string-parser.ts:38,89-97` (`decode` в общем пути парсера).
Как проявляется для пользователя: стандартные закодированные значения (`hello%20world`) живы в
трёх форматах из четырёх и умирают в четвёртом; двойное кодирование необратимо искажается.

## Доказательство

- **Контракт:** RFC 6265 §5.2 берет cookie-value дословно после trim WSP — percent-декодирование
  алгоритмом не предусмотрено; собственый валидатор запрещает пробел в значении
  (`src/cookie-validator.ts:7,93-118`), т.е. декодированный результат библиотеке самой невалиден.
  Класс: `parity` + `docs-conflict`. Пин-конфликт: `tests/unit/string-parser.test.ts:20-23` пинит
  декодирование для прямого API `StringParser.parse` — фиксирующая проба это поведение прямого API
  сохраняет и меняет только пайплайн-путь (`parseToRawArray`).
- **Запуск:** `bun .issues/0031_stringparser-percent-decoding-parity/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL both cookies retained: actual=["b"] expected=["x","b"]
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `x` и `b`. Факт: `x` потерян на валидации декодированного значения.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL pipeline names: actual=["b"] expected=["x","b"]
  FAIL pipeline value verbatim: actual=undefined expected="hello%20world"
  FAIL parseToRawArray verbatim: actual="hello world" expected="hello%20world"
  FAIL no encoding layer destroyed: actual="%20" expected="%2520"
  ok direct StringParser.parse still decodes (pinned): actual="hello world" expected="hello world"
  BUG REPRODUCED (4 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

`StringParser.parse` применяет `decodeURIComponent` к каждому значению (`src/parsers/string-parser.ts:38,89-97`),
и `parseToRawArray` переиспользует тот же путь — пайплайн получает декодированные значения,
которых сам валидатор не примет.

## Возможное решение

- **Предпочтительно:** разделить пути: прямой `StringParser.parse` сохраняет запиненное
  декодирование, а `parseToRawArray` (пайплайн) берёт значения дословно, как остальные парсеры.
  Плюс: паритет форматов, пин прямого API не тронут. Минус: два внутренних режима парсера.
- Альтернатива: убрать декодирование везде. Минус: ломает запиненное поведение прямого API.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/parsers/string-parser.ts`: общий внутренний путь с флагом декодирования — прямой `parse` декодирует как раньше (пин сохранён), `parseToRawArray` берёт значения дословно.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
