;; SPDX-License-Identifier: Apache-2.0
;; layer-split.lsp: move every object to a layer named after its type, TYPE-LINE, TYPE-CIRCLE and so on (CadCraft examples).
;; Each new layer gets the next color from *laysplit-colors*, so the result is easy to see.

(setq *laysplit-colors* '(1 5 3 6 4 2 30 140))   ; red, blue, green, magenta, cyan, yellow, orange, teal

(defun layer-for ( type / name n )
  (setq name (strcat "TYPE-" type))
  (if (not (tblsearch "LAYER" name))
    (progn
      (setq n (if *laysplit-made* *laysplit-made* 0))
      (entmake (list '(0 . "LAYER") '(100 . "AcDbSymbolTableRecord") '(100 . "AcDbLayerTableRecord")
                     (cons 2 name) '(70 . 0) (cons 62 (nth (rem n (length *laysplit-colors*)) *laysplit-colors*))))
      (setq *laysplit-made* (1+ n))
    )
  )
  name
)

(defun c:laysplit ( / e ed n )
  (setq e (entnext) n 0)
  (while e
    (setq ed (entget e))
    (entmod (subst (cons 8 (layer-for (cdr (assoc 0 ed)))) (assoc 8 ed) ed))
    (setq n (1+ n) e (entnext e))
  )
  (princ (strcat "\n" (itoa n) " object(s) moved to TYPE- layers."))
  (princ)
)
