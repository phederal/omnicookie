# 0017 — Домен не канонизируется: регистр, пустой Domain=, одометчики, hack-исключения localhost/bun

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:15 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: домены хранятся дословно (`EXAMPLE.COM` во всех парсерах и программно), `Domain=`
пустой даёт `domain:""` и роняет всю cookie в валидаторе, одометочные домены (`intranet`)
отклоняются требованием точки, а `localhost`/`bun` (и даже с портом) пропускаются особыми
исключениями в нижнем регистре — при этом `LOCALHOST` отклоняется, а `example.com:8080` нет.
Следствие: `CookieJar` держит `EXAMPLE.COM` и `example.com` как две разные cookie.
Где: `src/utils.ts:1-22` (`normalizeDomain` без lowercase), `src/cookie-validator.ts:124-128`,
`src/parsers/json-parser.ts:18` (домен без нормализации вообще), `src/cookiejar.ts:36` (точное равенство).
Как проявляется для пользователя: дубли в Jar по регистру, необъяснимые отклонения валидных
доменов и пропуски невалидных — поведение зависит от написания и формата входа.

## Доказательство

- **Контракт:** RFC 6265 §5.2.3 — cookie-domain приводится к нижнему регистру (и срезается
  ведущая точка); §5.1.3 domain-matching регистронезависим; §5.3 идентичность хранения — по
  каноническому домену. `domain-value = <subdomain>` (§4.1.1) не требует точки. Класс: `hard`
  для lowercase/identity, `docs-conflict` для фасетов с пинами. Пин-конфликты (приоритет RFC по
  `AGENTS.md`): `tests/unit/cookie-validator.test.ts:197` (`'example'` invalid), `:202`
  (`example.com:8080` invalid остаётся invalid и после фикса — порт не часть domain-value),
  `:176` (`localhost` valid — после фикса проходит общим regex-путём без исключения).
- **Запуск:** `bun .issues/0017_domain-not-canonicalized/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL uppercase domain lowercased: actual="EXAMPLE.COM" expected="example.com"
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: `example.com`. Факт: дословный `EXAMPLE.COM`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL SC uppercase -> lowercase: actual="EXAMPLE.COM" expected="example.com"
  FAIL Netscape uppercase -> lowercase dotted: actual=".EXAMPLE.COM" expected=".example.com"
  FAIL JSON uppercase -> lowercase: actual="EXAMPLE.COM" expected="example.com"
  FAIL programmatic domain lowercased: actual="EXAMPLE.COM" expected="example.com"
  FAIL empty Domain= ignored (undefined): actual="" expected=undefined
  FAIL empty Domain= cookie retained by pipeline: actual=0 expected=1
  FAIL single-label domain accepted: actual=undefined expected="intranet"
  FAIL trailing dot stripped: actual=undefined expected="example.com"
  FAIL LOCALHOST accepted as localhost: actual=undefined expected="localhost"
  FAIL domain with port rejected (no hack): actual=1 expected=0
  FAIL jar dedups case-variant domains: actual=2 expected=1
  FAIL jar remove by differently-cased domain: actual=false expected=true
  BUG REPRODUCED (12 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0; регрессии 0009/0018 exit=0 (перепроверено оркестратором).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

`normalizeDomain` триммит и играет с ведущей точкой, но не приводит к нижнему регистру; JSON-парсер
домен не нормализует вовсе; `Cookie` хранит домен дословно; валидатор требует точку и содержит
ad-hoc исключения `localhost`/`bun`(+`:`) вместо общего правила; Jar сравнивает строки точно.

## Возможное решение

- **Предпочтительно:** канонизация в одной точке: `normalizeDomain`lowercase + срез хвостовой
  точки; JSON через `normalizeDomain`; программный путь (`Cookie.applyOptions`/конструкторы)
  lowercase домена; Jar сравнивает домены регистронезависимо; валидатор: общий regex без требования
  точки и без `localhost`/`bun` исключений (порт остаётся невалиден); пустой `Domain=` парсер
  игнорирует как атрибут. Плюс: RFC §5.2.3/§5.3 дословно. Минус: пины валидатора обновляются;
  домены в проваренных местах могут сменить регистр в выводе (это и есть канонизация).
- Альтернатива минимальная: только lowercase в парсерах. Минус: Jar-дубли и hack-исключения остаются.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором по RFC 6265 §5.2.3; реализация делегирована исполнителю. Исправлено: `normalizeDomain` (lowercase + срез хвостовой точки, правило ведущей точки не тронуто), пустой `Domain=` игнорируется парсером, JSON-домен через `normalizeDomain`, программный путь lowercase без полной нормализации (кодировка 0009/0018 сохранена), Jar сравнивает домены регистронезависимо, валидатор без требования точки и без hack-исключений. Пины обновлены точечно: валидаторный single-label и строка интеграционного теста с пустым `Domain=` (теперь валидна по 0016+0017).

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0, регрессии 0009/0018 exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
Связанные задачи: 0009/0018 (ведущая точка как кодировка флага), 0016 (отсутствие домена).
