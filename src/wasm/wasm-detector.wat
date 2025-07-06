(module
  (memory (export "memory") 1)

  ;; Константы форматов
  (global $FORMAT_UNKNOWN i32 (i32.const 0))
  (global $FORMAT_JSON i32 (i32.const 1))
  (global $FORMAT_NETSCAPE i32 (i32.const 2))
  (global $FORMAT_SETCOOKIE i32 (i32.const 3))

  ;; Основная функция детекции с оптимизацией для длинных строк
  (func $detectFormat (param $ptr i32) (param $len i32) (result i32)
    (local $firstChar i32)
    (local $lastChar i32)
    (local $scanLimit i32)
    (local $i i32)
    (local $char i32)
    (local $fieldCount i32)
    (local $hasEqual i32)
    (local $hasTab i32)
    (local $inField i32)
	(local $hasSemicolon i32)

    ;; Проверка на пустую строку
    (if (i32.eq (local.get $len) (i32.const 0))
      (then (return (global.get $FORMAT_UNKNOWN)))
    )

    ;; Проверка максимального размера (защита от переполнения)
    (if (i32.gt_u (local.get $len) (i32.const 65536))
      (then (return (global.get $FORMAT_UNKNOWN)))
    )

    ;; Получаем первый и последний символы
    (local.set $firstChar (i32.load8_u (local.get $ptr)))
    (local.set $lastChar (i32.load8_u (i32.add (local.get $ptr) (i32.sub (local.get $len) (i32.const 1)))))

    ;; === БЫСТРАЯ ПРОВЕРКА JSON (O(1)) ===
    ;; Проверяем только первый и последний символы
    (if (i32.or
          (i32.and ;; {...}
            (i32.eq (local.get $firstChar) (i32.const 123))
            (i32.eq (local.get $lastChar) (i32.const 125))
          )
          (i32.and ;; [...]
            (i32.eq (local.get $firstChar) (i32.const 91))
            (i32.eq (local.get $lastChar) (i32.const 93))
          )
        )
      (then (return (global.get $FORMAT_JSON)))
    )

    ;; === ОПТИМИЗАЦИЯ ДЛЯ ДЛИННЫХ СТРОК ===
    ;; Для строк > 1000 символов сканируем только первые 200 символов
    ;; Этого достаточно для определения формата cookie
    (local.set $scanLimit (local.get $len))
    (if (i32.gt_u (local.get $len) (i32.const 1000))
      (then (local.set $scanLimit (i32.const 500)))
    )

    ;; Проверка на комментарии
    (if (i32.eq (local.get $firstChar) (i32.const 35)) ;; '#'
      (then
        ;; Проверяем #HttpOnly_ префикс
        (if (i32.and
              (i32.ge_u (local.get $len) (i32.const 10))
              (call $checkHttpOnlyPrefix (local.get $ptr))
            )
          (then
            ;; Это #HttpOnly_, обрабатываем как Netscape
            (local.set $ptr (i32.add (local.get $ptr) (i32.const 10)))
            (local.set $len (i32.sub (local.get $len) (i32.const 10)))
            (local.set $scanLimit (i32.sub (local.get $scanLimit) (i32.const 10)))
          )
          (else (return (global.get $FORMAT_UNKNOWN)))
        )
      )
    )

    ;; Проверка на // или /* комментарии
    (if (i32.and
          (i32.eq (local.get $firstChar) (i32.const 47))
          (i32.gt_u (local.get $len) (i32.const 1))
        )
      (then
        (local.set $char (i32.load8_u (i32.add (local.get $ptr) (i32.const 1))))
        (if (i32.or
              (i32.eq (local.get $char) (i32.const 47))
              (i32.eq (local.get $char) (i32.const 42))
            )
          (then (return (global.get $FORMAT_UNKNOWN)))
        )
      )
    )

    ;; === БЫСТРОЕ СКАНИРОВАНИЕ ДЛЯ ОПРЕДЕЛЕНИЯ ФОРМАТА ===
    ;; Ищем ключевые символы: = и \t в первых scanLimit символах
    (local.set $fieldCount (i32.const 1))
    (local.set $inField (i32.const 1))
    (local.set $hasEqual (i32.const 0))
    (local.set $hasTab (i32.const 0))
	(local.set $hasSemicolon (i32.const 0))
    (local.set $i (i32.const 0))

    (loop $scan_loop
      (if (i32.lt_u (local.get $i) (local.get $scanLimit))
        (then
          (local.set $char (i32.load8_u (i32.add (local.get $ptr) (local.get $i))))

          ;; Проверяем на =
          (if (i32.eq (local.get $char) (i32.const 61))
            (then
              (local.set $hasEqual (i32.const 1))
              ;; Для SetCookie достаточно найти = в первых 50 символах
              ;; Не делаем early exit для SetCookie, так как может быть Netscape
              ;; где = встречается в значениях полей
            )
          )

          ;; Проверяем на ;
          (if (i32.eq (local.get $char) (i32.const 59)) ;; ';'
            (then
              (local.set $hasSemicolon (i32.const 1))
              ;; Early exit: если уже нашли = и теперь нашли ; - это точно SetCookie
              (if (local.get $hasEqual)
                (then (return (global.get $FORMAT_SETCOOKIE)))
              )
            )
          )

          ;; Проверяем на tab
          (if (i32.eq (local.get $char) (i32.const 9))
            (then
              (local.set $hasTab (i32.const 1))
              (if (local.get $inField)
                (then
                  (local.set $fieldCount (i32.add (local.get $fieldCount) (i32.const 1)))
                  (local.set $inField (i32.const 0))
                  ;; Если нашли 7 полей - это Netscape
                  ;; Не делаем early exit, нужно подсчитать все поля
                )
              )
            )
            (else
              ;; Проверяем на пробел (альтернативный разделитель для Netscape)
              (if (i32.eq (local.get $char) (i32.const 32))
                (then
                  (if (local.get $inField)
                    (then
                      (local.set $fieldCount (i32.add (local.get $fieldCount) (i32.const 1)))
                      (local.set $inField (i32.const 0))
                    )
                  )
                )
                (else (local.set $inField (i32.const 1)))
              )
            )
          )

          (local.set $i (i32.add (local.get $i) (i32.const 1)))
          (br $scan_loop)
        )
      )
    )

    ;; === ОПРЕДЕЛЕНИЕ ФОРМАТА НА ОСНОВЕ НАЙДЕННЫХ ПРИЗНАКОВ ===

    ;; Для Netscape нужно точно 7 полей
    ;; Но если мы сканировали не всю строку, нужно досканировать для точного подсчета
    (if (local.get $hasTab)
      (then
        ;; Если сканировали не всю строку и нашли табы - досканируем для подсчета полей
        (if (i32.lt_u (local.get $scanLimit) (local.get $len))
          (then
            ;; Продолжаем сканирование для подсчета полей
            (loop $count_fields_loop
              (if (i32.lt_u (local.get $i) (local.get $len))
                (then
                  (local.set $char (i32.load8_u (i32.add (local.get $ptr) (local.get $i))))

                  ;; Подсчитываем поля по табам и пробелам
                  (if (i32.or
                        (i32.eq (local.get $char) (i32.const 9))   ;; tab
                        (i32.eq (local.get $char) (i32.const 32))  ;; space
                      )
                    (then
                      (if (local.get $inField)
                        (then
                          (local.set $fieldCount (i32.add (local.get $fieldCount) (i32.const 1)))
                          (local.set $inField (i32.const 0))
                        )
                      )
                    )
                    (else (local.set $inField (i32.const 1)))
                  )

                  (local.set $i (i32.add (local.get $i) (i32.const 1)))
                  (br $count_fields_loop)
                )
              )
            )
          )
        )

        ;; Проверяем точное количество полей для Netscape
        (if (i32.eq (local.get $fieldCount) (i32.const 7))
          (then (return (global.get $FORMAT_NETSCAPE)))
        )
      )
    )

    ;; Если есть = и ; - это SetCookie (приоритет над Netscape)
    (if (i32.and (local.get $hasEqual) (local.get $hasSemicolon))
      (then (return (global.get $FORMAT_SETCOOKIE)))
    )

    ;; Если есть = и нет табов - SetCookie
    (if (i32.and
          (local.get $hasEqual)
          (i32.eqz (local.get $hasTab))
        )
      (then (return (global.get $FORMAT_SETCOOKIE)))
    )

    ;; Неизвестный формат
    (return (global.get $FORMAT_UNKNOWN))
  )

  ;; Проверка #HttpOnly_ префикса
  (func $checkHttpOnlyPrefix (param $ptr i32) (result i32)
    ;; Проверяем "#HttpOnly_"
    (if (i32.and
          (i32.and
            (i32.eq (i32.load8_u (i32.add (local.get $ptr) (i32.const 1))) (i32.const 72))  ;; 'H'
            (i32.eq (i32.load8_u (i32.add (local.get $ptr) (i32.const 2))) (i32.const 116)) ;; 't'
          )
          (i32.and
            (i32.eq (i32.load8_u (i32.add (local.get $ptr) (i32.const 3))) (i32.const 116)) ;; 't'
            (i32.eq (i32.load8_u (i32.add (local.get $ptr) (i32.const 4))) (i32.const 112)) ;; 'p'
          )
        )
      (then
        (if (i32.and
              (i32.and
                (i32.eq (i32.load8_u (i32.add (local.get $ptr) (i32.const 5))) (i32.const 79))  ;; 'O'
                (i32.eq (i32.load8_u (i32.add (local.get $ptr) (i32.const 6))) (i32.const 110)) ;; 'n'
              )
              (i32.and
                (i32.eq (i32.load8_u (i32.add (local.get $ptr) (i32.const 7))) (i32.const 108)) ;; 'l'
                (i32.eq (i32.load8_u (i32.add (local.get $ptr) (i32.const 8))) (i32.const 121)) ;; 'y'
              )
            )
          (then
            (if (i32.eq (i32.load8_u (i32.add (local.get $ptr) (i32.const 9))) (i32.const 95)) ;; '_'
              (then (return (i32.const 1)))
            )
          )
        )
      )
    )
    (return (i32.const 0))
  )

  (export "detectFormat" (func $detectFormat))
)
