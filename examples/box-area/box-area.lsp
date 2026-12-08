;; SPDX-License-Identifier: Apache-2.0
;; box-area.lsp: draw a rectangle from two corners and print its area (CadCraft examples).

(vl-load-com)
(defun c:boxarea ( / p1 p2 obj )
  (if (and (setq p1 (getpoint "\nFirst corner: "))
           (setq p2 (getcorner p1 "\nOther corner: ")))
    (progn
      (command "_.RECTANG" "_non" p1 "_non" p2)
      (setq obj (vlax-ename->vla-object (entlast)))
      (princ (strcat "\nArea: " (rtos (vla-get-area obj) 2 2)))
    )
  )
  (princ)
)
