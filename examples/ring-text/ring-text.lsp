;; SPDX-License-Identifier: Apache-2.0
;; ring-text.lsp: a round badge, with your words set round the circle by TEXTPATH (CadCraft examples).

(defun c:ringtext ( / p txt )
  (if (and (setq p (getpoint "\nCenter of the badge: "))
           (setq txt (getstring T "\nWords to set round it: "))
           (/= txt ""))
    (progn
      (command "_.CIRCLE" "_non" p 20)
      (command "_.TEXTPATH" (entlast) txt 4 "")
      (command "_.CIRCLE" "_non" p 14)
      (princ "\nBadge placed.")
    )
  )
  (princ)
)
