# 0010 — CookieJar игнорирует path в идентичности cookie и теряет куки

Статус: fixed
Найден: 2026-12-21 00:34 (+03:00)
Решение принято: 2026-12-21 00:52 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: две cookie с одинаковыми `name` и `domain`, но разными `path` (`/api` и `/other`),
в `CookieJar` схлопываются в одну — вторая перезаписывает первую. В браузере это две разные
cookie (идентичность cookie по RFC 6265 — тройка name/domain/path, обе уезжают в разных
запросах по path-match).
Где: `src/cookiejar.ts:36` (ключ поиска только name+domain), тот же ключ в `remove` (`:44-52`).
Как проявляется для пользователя: Jar молча теряет куки, когда одно имя используется на разных
путях (например, `session` на `/` и на `/api` у разных сервисов за одним доменом).

## Доказательство

- **Контракт:** модель хранения RFC 6265 §5.3 — cookie идентифицируется тройкой (name, domain,
  path); в репозитории `path` — полноценное поле (`src/types.ts:20`, `src/cookie.ts:45`),
  а тест замены в Jar (`tests/unit/cookiejar.test.ts:48-54`) покрывает только случай одинакового
  path (дефолтный), т.е. тройку не различает. Оговорка для ревью: комментарий
  `src/cookiejar.ts:35` фиксирует текущее упрощение «по name и domain» — если оно осознанное,
  корректный исход для этого issue — статус `unfixed` с явной фиксацией упрощения в README
  вместо фикса; проба доказывает потерю данных, семантику выбирает владелец.
  Класс: `hard` vs RFC 6265 (потеря данных).
- **Запуск:** `bun .issues/0010_cookiejar-ignores-path-in-identity/prove.probe.ts` из корня
  репозитория; exit=1.
- **Факт:**
  ```
  FAIL jar size with different paths: actual=1 expected=2
  FAIL jar paths kept: actual=["/other"] expected=["/api","/other"]
  BUG REPRODUCED (2 failing check(s))
  ```
  Ожидалось: 2 cookie с путями `/api` и `/other`. Факт: 1 cookie (`/other`).
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL different paths coexist: actual=1 expected=2
  FAIL same triple replaces: size: actual=1 expected=2
  ok same triple replaces: value: actual="3" expected="3"
  FAIL other path untouched: actual=undefined expected="2"
  ok default-path replace: size: actual=1 expected=1
  ok default-path replace: value: actual="y" expected="y"
  BUG REPRODUCED (3 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно; HEAD `21e4e9c0aa0acb7ef7a416cde87b0f33bad3470f`
  (рабочее дерево на момент находки).

## Причина (root cause)

`CookieJar.add` ищет совпадение только по `name` и `domain` (`src/cookiejar.ts:36`) и удаляет
старое; `path` в ключ не входит. `remove(name, domain)` симметрично не принимает path.

## Возможное решение

- **Предпочтительно:** ключ идентичности — `(name, domain, path)` с нормализацией отсутствующего
  path в дефолтный `'/'` (поле `Cookie.path` и так дефолтится в `'/'`, `src/cookie.ts:45`);
  `remove` расширить необязательным третьим аргументом `path` — без него сохранять текущее
  поведение (первое совпадение по name+domain) для совместимости. Плюс: данные не теряются,
  существующий тест замены продолжает проходить. Минус: сигнатура `remove` растёт.
- Альтернатива: признать упрощение дизайном и задокументировать в README, что Jar хранит по
  одной cookie на (name, domain). Тогда issue закрывается как `unfixed`.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение;
  сигнатуру `remove` проба не предписывает, проверяет только идентичность при добавлении).

## Решение (итоговое)

Принято оркестратором как баг (не осознанное упрощение: README уникальность не документировал), с точной спекой ревью; реализация делегирована исполнителю. Исправлено в `src/cookiejar.ts`: идентичность `(name, domain, path||'/')` в `add`; `remove(name, domain, path?)` с тройным совпадением при заданном path и legacy-поведением без него; комментарий обновлён. Дополнительно: `README.md` (раздел CookieJar) и заголовок теста в `tests/unit/cookiejar.test.ts`.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
