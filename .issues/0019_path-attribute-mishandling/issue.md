# 0019 — Path: не-слэшовое значение роняет cookie, а `;`/CTL в path пропускаются

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:16 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: две стороны одного поля. (1) `Path=foo` или `Path=` — cookie целиком отбрасывается
валидатором (`Invalid path`), хотя RFC 6265 §5.2.4 предписывает игнорировать такой атрибут и
взять default-path. (2) Обратно, path со значением `/x;Secure` и control-символами валидатор
пропускает: сериализатор эмитит `Path=/x;Secure`, что при обратном парсинге становится флагом
Secure — инъекция через путь.
Где: `src/cookie-validator.ts:130-132` (`isValidPath`: только `/` в начале, без пробела/таба;
строгая `PATH_REGEX` на `:9` объявлена и не используется), парсеры копируют path дословно
(`src/parsers/setcookie-parser.ts:84-86`, `src/parsers/json-parser.ts:21`).
Как проявляется для пользователя: легальные по RFC заголовки теряют cookie из-за косметики
атрибута, а вредоносные path проходят валидацию и ломают заголовки на сериализации.

## Доказательство

- **Контракт:** RFC 6265 §5.2.4 — пустое значение или первый символ не `%x2F` ⇒ cookie-path =
  default-path (§5.1.4), cookie сохраняется; §4.1.1 `path-value = <any CHAR except CTLs or ";">`.
  Класс: `docs-conflict` (пин валидатора против RFC; приоритет RFC по `AGENTS.md`:
  `tests/unit/cookie-validator.test.ts:237-257` пинит отклонения `''`/`'path'` на уровне валидатора —
  после фикса отклонять должна только прямая валидация сырого значения, парсеры обязаны
  нормализовать раньше) + `hard` для инъекционной стороны.
- **Запуск:** `bun .issues/0019_path-attribute-mishandling/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL Path=foo cookie retained: actual=0 expected=1
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: cookie сохранена с default-path. Факт: 0 cookies, `Invalid path: "foo"`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL SC Path=foo ignored: actual="foo" expected=undefined
  FAIL SC Path=foo cookie retained (pipeline): actual=0 expected=1
  FAIL SC Path= empty ignored: actual="" expected=undefined
  FAIL JSON path=foo omitted on parse: actual="foo" expected=undefined
  FAIL JSON path=foo cookie retained (pipeline): actual=0 expected=1
  FAIL path with semicolon rejected: actual=false expected=true
  FAIL path with CTL rejected: actual=false expected=true
  FAIL path with DEL rejected: actual=false expected=true
  ok valid path kept: actual="/api/v2" expected="/api/v2"
  ok valid path validates: actual=0 expected=0
  BUG REPRODUCED (8 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.
  Паритет: Netscape пустой path уже нормализует в `/` (фикс 0008).

## Причина (root cause)

Парсеры копируют path как есть; валидатор требует ведущий `/` и не запрещает `;`/CTL — строгость
направлена не туда: сырое значение отклоняется целиком вместо игнорирования атрибута, а опасные
символы не проверяются вовсе (`PATH_REGEX` на `src/cookie-validator.ts:9` мёртв).

## Возможное решение

- **Предпочтительно:** парсеры (Set-Cookie и JSON) не устанавливают path, если значение пусто или
  не начинается с `/` (атрибут игнорируется, default применится ниже по слоям); валидатор добавляет
  запрет `;` и CTL/DEL в path. Плюс: обе стороны RFC закрыты, пины валидатора на сырых значениях
  уцелеют. Минус: расхождение «сырой JSON с плохим path на прямом валидаторе» vs парсер — осознанное,
  как у SameSite в 0023.
- Альтернатива: нормализовать в валидаторе нельзя (он только сообщает ошибки) — поэтому только парсерная сторона.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором по RFC 6265 §5.2.4/§4.1.1; реализация делегирована исполнителю. Исправлено: парсеры (Set-Cookie и JSON) не устанавливают path при пустом/не-слэшовом значении (атрибут игнорируется, default-path применяется ниже), валидатор дополнительно отклоняет `;` и CTL/DEL в path. Пины валидатора на сырых значениях сохранены.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
