# 0023 — SameSite: регистр значения теряется в Set-Cookie и роняет cookie в JSON

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:21 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `SameSite=strict` в Set-Cookie молча теряет атрибут (дальше `Cookie.parse` показывает
дефолтный `Lax` — тихое ослабление Strict→Lax), а тот же `sameSite:"strict"` в JSON роняет всю
cookie на валидаторе. JSON-парсер вообще пропускает любое значение (`"banana"`, `true`, объект)
в поле с типом-union.
Где: `src/parsers/setcookie-parser.ts:102-106` (точное совпадение регистра), `src/parsers/json-parser.ts:32`
(дословное копирование), `src/cookie-validator.ts:143-146` (точный Set).
Как проявляется для пользователя: массово встречающийся нижний регистр (`SameSite=none` в дикой
природе) либо молча понижается, либо убивает cookie — в зависимости от формата входа.

## Доказательство

- **Контракт:** RFC 9110 §5.6.2/ABNF-строки регистронезависимы по умолчанию (RFC 5234 §2.3);
  черновик RFC 6265bis §5.6.7 прямо требует case-insensitive match для Strict/Lax/None с
  канонизацией. Паритет форматов: невалидное значение должно одинаково игнорироваться как атрибут.
  Класс: `parity` + `docs-conflict` (пин валидатора `tests/unit/cookie-validator.test.ts:378`
  объявляет lowercase невалидным для канонического представления — парсеры обязаны канонизировать
  **до** валидатора, пин при этом уцелеет).
- **Запуск:** `bun .issues/0023_samesite-value-casing/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL SameSite=strict canonicalized: actual=undefined expected="Strict"
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `Strict`. Факт: атрибут потерян (`undefined`, далее дефолт Lax).
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL SC strict -> Strict: actual=undefined expected="Strict"
  FAIL SC LAX -> Lax: actual=undefined expected="Lax"
  FAIL SC none -> None: actual=undefined expected="None"
  FAIL SC sTrIcT -> Strict: actual=undefined expected="Strict"
  FAIL JSON strict -> Strict: actual="strict" expected="Strict"
  FAIL JSON banana omitted: actual="banana" expected=undefined
  FAIL JSON non-string omitted: actual=true expected=undefined
  FAIL pipeline JSON banana cookie retained: actual=0 expected=1
  FAIL no silent Strict->Lax downgrade: actual="Lax" expected="Strict"
  ok canonical stays (regression): actual="Strict" expected="Strict"
  BUG REPRODUCED (9 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

Set-Cookie парсер сравнивает значение с каноническими строками точно, не сбрасывая регистр
(имя атрибута при этом lowercased — асимметрия в той же функции); JSON-парсер копирует значение
дословно без проверки типа; валидатор потом либо не видит атрибут, либо отклоняет cookie целиком.

## Возможное решение

- **Предпочтительно:** канонизация в парсерах: значение приводится case-insensitive к
  `Strict|Lax|None`; нераспознанное/нестроковое — поле опускается (атрибут игнорируется), в обоих
  парсерах одинаково. Валидатор не трогать (каноническое представление уже строгое). Плюс: RFC/ABNF
  соблюдены, пины уцелеют. Минус: JSON-путь перестаёт пробрасывать мусор — это и есть фикс.
- Альтернатива: канонизация только в Set-Cookie парсере. Минус: JSON-путь продолжит ронять cookie.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в парсерах: Set-Cookie — case-insensitive канонизация `strict/lax/none` → `Strict/Lax/None`, прочее опускается; JSON — та же канонизация для строк, нестроковое/неизвестное опускается (поле не устанавливается). Валидатор не тронут — каноническое представление остаётся строгим, его пины уцелели.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
Связанная задача: 0024 (SameSite=None без Secure).
