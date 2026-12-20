# 0016 — Cookie без домена не парсится обратно: собственный вывод бросает в Cookie.parse

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:14 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `new Cookie('n','v')` (домен опционален) сериализуется в `n=v; Path=/; SameSite=Lax`,
но `Cookie.parse` этой же строки бросает «No valid cookies found». То же для JSON- и
CookieString-форм. Работает только multi-pair cookie-string — потому что `StringParser`
фабрикует `domain:'localhost'`.
Где: `src/cookie-validator.ts:43-48` (домен обязателен), `src/cookie.ts:298-310` (`Cookie.parse`
идёт через файловый парсер).
Как проявляется для пользователя: программно созданные куки нельзя прочитать обратно ни в одной
форме без домена; `CookieJar` хранит такие куки, но round-trip через строки мёртв.

## Доказательство

- **Контракт:** RFC 6265 §5.2.3/§5.3 — отсутствие Domain-атрибута означает host-only cookie, а не
  ошибку; `domain` опционален в типах (`src/types.ts:6,19`) и в `Cookie` (`src/cookie.ts:40`);
  `toSetCookie()` опускает домен, когда его нет (`src/cookie.ts:165`). Класс: `hard` + `parity`.
  Пин-конфликт: `tests/unit/cookie-validator.test.ts:63-72` пинит «reject without domain» для
  файлового валидатора — по `AGENTS.md` приоритет у RFC и собственного контракта сериализаторов.
- **Запуск:** `bun .issues/0016_domainless-cookie-rejected/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL Cookie.parse(own toSetCookie()): actual="threw: Failed to parse cookie string: No valid cookies found in string" expected="n"
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: round-trip собственного вывода. Факт: исключение.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL own toSetCookie round-trips: actual="threw: Failed to parse cookie string: No valid cookies found in string" expected="n"
  FAIL own toCookieString round-trips: actual="threw: Failed to parse cookie string: No valid cookies found in string" expected="n"
  FAIL own JSON round-trips: actual="threw: Failed to parse cookie string: No valid cookies found in string" expected="n"
  ok own toNetscape (domain set) round-trips: actual="n" expected="n"
  FAIL Set-Cookie without Domain parsed: actual=0 expected=1
  ok Set-Cookie without Domain: domain undefined: actual=undefined expected=undefined
  FAIL JSON without domain parsed: actual=0 expected=1
  ok jar remove domain-less by name only: actual=true expected=true
  ok invalid domain still rejected: actual=0 expected=0
  BUG REPRODUCED (5 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.
  Второстепенный фасет: `CookieJar.remove(name, domain)` требует домен по типу, хотя куки в Jar
  массово бездоменные (проба показывает рантайм-работу через `undefined`, типизировать нечем).

## Причина (root cause)

Валидатор требует домен всегда (`src/cookie-validator.ts:43-48`), а `Cookie.parse` маршрутизирует
одиночную строку через файловый `CookieParser` (`src/cookie.ts:298-310`). Multi-pair cookie-string
проходит только из-за фабрикации `localhost` в `StringParser` (`src/parsers/string-parser.ts:59`).

## Возможное решение

- **Предпочтительно:** домен опционален в валидаторе: отсутствующий — ок, присутствующий —
  валидируется по формату. Плюс: host-only семантика RFC 6265, round-trip замыкается во всех
  формах. Минус: конфликт с пином валидатора `:63-72` (обновить вместе с фиксом); файловый импорт
  строк без доменов начнёт их принимать (это и требуется RFC-поведением).
- Альтернатива: особая ветка только в `Cookie.parse`/одиночных путях. Минус: файловый парсер и
  одиночный останутся с разной семантикой одного формата.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/cookie-validator.ts` (домен опционален: отсутствует — ок по RFC 6265 host-only; присутствует — валидируется по формату) и `src/cookiejar.ts` (`domain` в `remove()` стал необязательным параметром). Пины валидатора под старое обязательное поведение обновлены точечно в `tests/unit/cookie-validator.test.ts`.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
Связанная задача: 0017 (канонизация домена).
