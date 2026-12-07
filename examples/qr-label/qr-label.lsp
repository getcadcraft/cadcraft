;; SPDX-License-Identifier: Apache-2.0
;; qr-label.lsp: a QR code for a link, with the link written under it (CadCraft examples).

(defun c:qrlabel ( / txt p )
  (if (and (setq txt (getstring T "\nText or link for the code: "))
           (/= txt "")
           (setq p (getpoint "\nLower-left corner of the code: ")))
    (progn
      (command "_.QRCODE" txt "_Size" 30 "_non" p 0)
      (entmake (list '(0 . "TEXT")
                     (list 10 (car p) (- (cadr p) 4) 0.0)
                     '(40 . 2.5)
                     (cons 1 txt)))
      (princ "\nCode and label placed.")
    )
  )
  (princ)
)
