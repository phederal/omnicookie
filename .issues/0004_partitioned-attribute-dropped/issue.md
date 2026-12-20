# 0004 — Атрибут Partitioned теряется при парсинге Set-Cookie

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:52 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `SetCookieParser.parse("a=1; Domain=example.com; Secure; Partitioned")` не выставляет
`partitioned` (undefined), хотя библиотека везде остальная поддерживает поле: тип, сериализатор
пишет `; Partitioned`, JSON-парсер копирует. Round-trip `new Cookie(..., {partitioned:true}) →
toSetCookie() → Cookie.parse()` теряет флаг.
Где: `src/parsers/setcookie-parser.ts:69-73` (флаг-ветка обрабатывает только `secure`/`httponly`).
Как проявляется для пользователя: CHIPS-куки (Partitioned + Secure + SameSite=None) при импорте
из заголовков/файлов молча превращаются в обычные куки — теряется ключевой атрибут.

## Доказательство

- **Контракт:** `src/types.ts:13` и `:26` — `partitioned` в `CookieInit`/`CookieRaw`;
  `src/cookie.ts:175` — сериализатор эмитит `; Partitioned`; `src/parsers/json-parser.ts:26` —
  JSON-парсер копирует поле. Класс: `parity` (сериализатор ↔ парсер одного формата).
- **Запуск:** `bun .issues/0004_partitioned-attribute-dropped/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL partitioned: actual=undefined expected=true
  ok secure (regression): actual=true expected=true
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `partitioned=true`. Факт: `undefined`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL SetCookieParser partitioned: actual=undefined expected=true
  FAIL CookieParser partitioned: actual=undefined expected=true
  ok serializer emits Partitioned (cookie built with it): actual=true expected=true
  FAIL round-trip via serializer string: actual=false expected=true
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; в fixed-пробу до фикса добавлена проверка детектора на `Partitioned`, существующие проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

Флаг-ветка `src/parsers/setcookie-parser.ts:69-73` знает только `secure` и `httponly`; `partitioned`
нигде в парсере не упоминается. Заодно `CookieFormatDetector.hasSetCookieAttributes`
(`src/format-detector.ts:151-169`) не считает `partitioned` атрибутом Set-Cookie — строка только
с этим флагом будет классифицирована детектором не как Set-Cookie; это вторичное место того же бага.

## Возможное решение

- **Предпочтительно:** добавить `partitioned` в обе ветки: флаг в `SetCookieParser`
  (`else if (flag === 'partitioned') cookie.partitioned = true`) и в список атрибутов детектора.
  Плюс: round-trip замыкается, правка в пару строк. Минус: нет значимых.
- Заодно можно рассмотреть регистронезависимость значений флагов — сейчас имя флага приводится
  к lower-case (`:71`), так что `PARTITIONED` заработает сам.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором по итогам параллельного ревью; реализация делегирована исполнителю. Исправлено в `src/parsers/setcookie-parser.ts` (флаг `partitioned`) и `src/format-detector.ts` (`partitioned` в `hasSetCookieAttributes`).

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
