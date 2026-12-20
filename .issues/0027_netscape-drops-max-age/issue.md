# 0027 — toNetscape() теряет maxAge: кука с сроком превращается в сессионную

Статус: fixed
Найден: 2026-12-21 01:06 (+03:00)
Решение принято: 2026-12-21 01:14 (+03:00)
Доказательство: prove exit=0 / fixed exit=0 после фикса (до фикса — exit=1, дословно в разделе «Доказательство»)

## Баг

Что не так: `new Cookie('n','v',{domain:'example.com', maxAge:3600}).toNetscape()` эмитит
expires-поле `0` (сессионная); обратный парсинг даёт бессмертную куку. Относительный срок
представим в Netscape как абсолютный `now+maxAge` — сериализатор его просто не смотрит.
Также молча теряются `partitioned`/`sameSite` (в 7-полевом формате полей для них нет — это
ограничение формата, но сейчас оно нигде не отражено).
Где: `src/cookie.ts` (`toNetscape`, блок expires ~:204-219).
Как проявляется для пользователя: экспорт в curl/Netscape тихо снимает сроки с maxAge-кук.

## Доказательство

- **Контракт:** паритет сериализаторов — форматы в README представлены как взаимозаменяемые
  (`README.md:3`, `:27-29`); поле expires Netscape — абсолютный unix timestamp
  (`README.md:224-226`), `maxAge` в него представим. Класс: `parity`.
- **Запуск:** `bun .issues/0027_netscape-drops-max-age/prove.probe.ts` из корня репозитория; exit=1.
- **Факт:**
  ```
  FAIL maxAge serialized as absolute expiry ~= now+3600: actual=false expected=true
  BUG REPRODUCED (1 failing check(s))
  ```
  Ожидалось: поле ≈ `now+3600`. Факт: `0`.
- **`fixed.probe.ts`:** exit=1 на текущем коде:
  ```
  FAIL maxAge -> now+maxAge: actual=false expected=true
  ok explicit expires wins over maxAge: actual="1234567890" expected="1234567890"
  ok session cookie stays 0 (regression): actual="0" expected="0"
  FAIL round-trip: reparsed cookie has finite future expiry: actual=false expected=true
  BUG REPRODUCED (2 failing check(s))
  ```
- **После фикса:** prove exit=0, fixed exit=0 (перепроверено оркестратором; исходные проверки не ослаблялись).
- **Повторяемость/контекст:** детерминированно (проба сравнивает с диапазоном `now..now+2с`);
  HEAD `96a69c903a3f768c26c1679b2390707bccd7ec3c`.

## Причина (root cause)

Блок expires в `toNetscape()` учитывает только `this.expires` и при его отсутствии пишет `0`,
поле `maxAge` не рассматривается, хотя класс его носит и сериализует в Set-Cookie/JSON.

## Возможное решение

- **Предпочтительно:** при отсутствии `expires` и наличии `maxAge` эмитить `floor(now/1000)+maxAge`
  (при `maxAge<=0` — прошедший/нулевой срок); явный `expires` приоритетнее. Плюс: срок не теряется.
  Минус: точка отсчёта — момент сериализации (времени получения класс не хранит, см. 0011) —
  приближение неизбежное без модели receipt-time.
- По `partitioned`/`sameSite`: полей в формате нет — предпочтительно зафиксировать потерю в README
  у `toNetscape()`, а не молчать.

## Пробы

- `prove.probe.ts` — до фикса воспроизводит баг; после фикса воспроизвести не должна.
- `fixed.probe.ts` — до фикса красная; после фикса зелёная (фиксирует правильное поведение).

## Решение (итоговое)

Принято оркестратором; реализация делегирована исполнителю. Исправлено в `src/cookie.ts` (`toNetscape`): при отсутствии `expires` и наличии `maxAge` эмитируется `now+maxAge`; явный `expires` приоритетнее, сессионные остаются `0`. Потеря `partitioned`/`sameSite` в Netscape — ограничение формата (полей нет), зафиксировано в issue как известное ограничение, пробой не требуется.

## Проверка

После фикса: `prove.probe.ts` exit=0, `fixed.probe.ts` exit=0; `bun test` — 391 pass, 0 fail; `tsc --noEmit` exit=0.
