;; SPDX-License-Identifier: Apache-2.0
;; number-tags.lsp: place numbered text at picked points until Enter; numbering carries on between runs (CadCraft examples).

(if (not *ntag-next*) (setq *ntag-next* 1))
(defun c:ntag ( / p )
  (while (setq p (getpoint (strcat "\nPoint for tag " (itoa *ntag-next*) " <done>: ")))
    (entmake (list '(0 . "TEXT") (cons 10 p) '(40 . 2.5) (cons 1 (itoa *ntag-next*))))
    (setq *ntag-next* (1+ *ntag-next*))
  )
  (princ)
)
