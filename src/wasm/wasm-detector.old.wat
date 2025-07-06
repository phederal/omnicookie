(module
  (memory (export "memory") 1)

  ;; Константы форматов
  (global $FORMAT_UNKNOWN i32 (i32.const 0))
  (global $FORMAT_JSON i32 (i32.const 1))
  (global $FORMAT_NETSCAPE i32 (i32.const 2))
  (global $FORMAT_SETCOOKIE i32 (i32.const 3))

  ;; Основная функция детекции
  (func $detectFormat (param $ptr i32) (param $len i32) (result i32)
    (local $firstChar i32)
    (local $lastChar i32)
    (local $fieldCount i32)
    (local $i i32)
    (local $char i32)
    (local $inField i32)
    (local $hasEqual i32)
    (local $hasSemicolon i32)

    ;; Проверка на пустую строку
    (if (i32.eq (local.get $len) (i32.const 0))
      (then (return (global.get $FORMAT_UNKNOWN)))
    )

    ;; Проверка максимального размера
    (if (i32.gt_u (local.get $len) (i32.const 65536))
      (then (return (global.get $FORMAT_UNKNOWN)))
    )

    ;; Получаем первый и последний символы
    (local.set $firstChar (i32.load8_u (local.get $ptr)))
    (local.set $lastChar (i32.load8_u (i32.add (local.get $ptr) (i32.sub (local.get $len) (i32.const 1)))))

    ;; Проверка на комментарии
    (if (i32.eq (local.get $firstChar) (i32.const 35)) ;; '#'
      (then
        ;; Проверяем #HttpOnly_ префикс
        (if (i32.and
              (i32.ge_u (local.get $len) (i32.const 10))
              (call $checkHttpOnlyPrefix (local.get $ptr))
            )
          (then
            ;; Это #HttpOnly_, продолжаем обработку как Netscape
            (local.set $ptr (i32.add (local.get $ptr) (i32.const 10)))
            (local.set $len (i32.sub (local.get $len) (i32.const 10)))
          )
          (else
            ;; Обычный комментарий
            (return (global.get $FORMAT_UNKNOWN))
          )
        )
      )
    )

    ;; Проверка на // или /* комментарии
    (if (i32.and
          (i32.eq (local.get $firstChar) (i32.const 47)) ;; '/'
          (i32.gt_u (local.get $len) (i32.const 1))
        )
      (then
        (local.set $char (i32.load8_u (i32.add (local.get $ptr) (i32.const 1))))
        (if (i32.or
              (i32.eq (local.get $char) (i32.const 47))  ;; '/'
              (i32.eq (local.get $char) (i32.const 42))  ;; '*'
            )
          (then (return (global.get $FORMAT_UNKNOWN)))
        )
      )
    )

    ;; 1. Проверка на JSON
    (if (i32.or
          (i32.and ;; {...}
            (i32.eq (local.get $firstChar) (i32.const 123)) ;; '{'
            (i32.eq (local.get $lastChar) (i32.const 125))  ;; '}'
          )
          (i32.and ;; [...]
            (i32.eq (local.get $firstChar) (i32.const 91))  ;; '['
            (i32.eq (local.get $lastChar) (i32.const 93))   ;; ']'
          )
        )
      (then
        ;; Упрощенная проверка валидности JSON
        ;; В реальности нужен полный парсер, но для WASM делаем базовую проверку
        (return (global.get $FORMAT_JSON))
      )
    )

    ;; 2. Подсчет полей для Netscape (должно быть 7)
    (local.set $fieldCount (i32.const 1))
    (local.set $inField (i32.const 1))
    (local.set $hasEqual (i32.const 0))
    (local.set $hasSemicolon (i32.const 0))
    (local.set $i (i32.const 0))

    (loop $count_loop
      (if (i32.lt_u (local.get $i) (local.get $len))
        (then
          (local.set $char (i32.load8_u (i32.add (local.get $ptr) (local.get $i))))

          ;; Проверяем на =
          (if (i32.eq (local.get $char) (i32.const 61)) ;; '='
            (then (local.set $hasEqual (i32.const 1)))
          )

          ;; Проверяем на ;
          (if (i32.eq (local.get $char) (i32.const 59)) ;; ';'
            (then (local.set $hasSemicolon (i32.const 1)))
          )

          ;; Проверяем на разделители (tab или space)
          (if (i32.or
                (i32.eq (local.get $char) (i32.const 9))   ;; '\t'
                (i32.eq (local.get $char) (i32.const 32))  ;; ' '
              )
            (then
              (if (local.get $inField)
                (then
                  (local.set $fieldCount (i32.add (local.get $fieldCount) (i32.const 1)))
                  (local.set $inField (i32.const 0))
                )
              )
            )
            (else
              (local.set $inField (i32.const 1))
            )
          )

          (local.set $i (i32.add (local.get $i) (i32.const 1)))
          (br $count_loop)
        )
      )
    )

    ;; Если есть = и ; - это SetCookie
    (if (i32.and (local.get $hasEqual) (local.get $hasSemicolon))
      (then (return (global.get $FORMAT_SETCOOKIE)))
    )

    ;; Если ровно 7 полей - это Netscape
    (if (i32.eq (local.get $fieldCount) (i32.const 7))
      (then (return (global.get $FORMAT_NETSCAPE)))
    )

    ;; 3. Если есть = то это SetCookie
    (if (local.get $hasEqual)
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
