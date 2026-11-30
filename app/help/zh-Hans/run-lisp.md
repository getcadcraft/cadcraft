---
title: 运行 LISP 程序
summary: CadCraft 的 LISP 能运行什么（函数、提示、命令、对象、对话框、vla 对象），如何在命令行中输入 LISP，以及目前尚未提供的内容。
keywords: lisp, 程序, lsp, dcl, 对话框, 命令, defun, entget, ssget, vla, vlax, vl, getpoint, 错误, 兼容性, 能运行什么
from: 336e83bb
---

## 你将学到

当你加载一个为其他 CAD 程序编写的 LISP 程序时，应该期待什么：哪些部分能在 CadCraft 中运行，以及哪些尚未提供。

CadCraft 有自己的 LISP。它是依据公开的 AutoLISP 参考手册编写的，而不是依据任何其他程序的代码，因此大多数为 AutoCAD 编写的程序无需修改即可运行。若缺少某些内容，命令行会指出函数名，因此你可以分辨出是 CadCraft 的缺口，还是程序本身的错误。

## 在命令行中输入 LISP

输入以 `(` 开头的表达式并按下{{key:Enter}}：`(+ 1 2)` 会打印 `3`。`!name` 会打印变量的值。尚未闭合的表达式会等待下一行。

在某个提示处，表达式可以作为答案：在“指定半径”的提示处输入 `(* 2 12.5)`，得到 25。

## 能够运行的内容

- **语言本身：** `defun`（参数列表中用 `/` 声明局部变量）、`setq`、`lambda`、`if`、`cond`、`while`、`repeat`、`foreach`、`progn`、`and`、`or`、`quote`、`apply`、`mapcar`、`eval`、`read`、`load`，以及 `*error*`（局部的 `*error*` 也有效）。名称不区分大小写；整数和实数有区别，与你的预期一致（`(/ 7 2)` 为 3）。
- **内置函数：** 数学、列表（`car`、`cdr` 及其系列、`assoc`、`nth`、`member`、`subst`、`append`…）、字符串（`strcat`、`substr`、`strcase`、`wcmatch`…）、类型转换（`rtos`、`atof`、`itoa`、`angtos`、`distof`、`cvunit`）、几何（`polar`、`distance`、`angle`、`inters`）以及文件（`open`、`read-line`、`write-line`、`close`、`findfile`）。
- **命令：** `(defun c:NAME …)` 创建一个命令。`(command …)` 和 `(command-s …)` 驱动 CadCraft 自己的命令，并用 `pause` 等待你的回答。
- **提示：** `getpoint`、`getcorner`、`getdist`、`getangle`、`getreal`、`getint`、`getstring`、`getkword`（配合 `initget` 关键字）、`entsel`、`nentsel`，以及 `ssget`（`W`、`C`、`F`、`WP`、`CP`、`P`、`L`、`X`，并支持过滤列表和 `-4` 测试）。
- **作为列表的对象：** `entget`、`entmod`、`entmake`（包括块）、`entdel`、`entlast`、`entnext`（块参照的属性排在其后，形式为 ATTRIB，随后是一个 SEQEND，因此属性程序也能工作）、`handent`、选择集、`tblsearch` 和 `tblnext`、`layoutlist`、`regapp`，以及为 CadCraft 所具有的设置而提供的 `getvar` 和 `setvar`。
- **对话框：** 使用 `load_dialog`、`new_dialog`、`action_tile`、`set_tile`、`get_tile`、`start_list`、`start_dialog` 和 `done_dialog` 的 `.dcl` 文件。按钮、编辑框、列表框、弹出列表、开关、单选按钮、行、列和框都能显示。将对话框写入临时文件的程序也能工作。
- **对象：** `vl-load-com`（它不做任何事；无需加载任何内容）、`vl-` 系列列表和字符串函数、`vl-catch-all-apply`，以及在 Blocks、Layers 和 Layouts 集合、模型空间和块定义上的 `vla-get-…` / `vla-put-…` 属性、`vla-…` 方法和 `vlax-for`，并支持变体和安全数组。

## 扩展数据

程序可以在对象上保存其自己的数据，并以其应用程序名称为键，与其他程序的例程一样。同样的数据也是 {{cmd:XDLIST}} 所列出的内容，并可由 {{cmd:XDATA}} 修改。

- `(regapp "MYAPP")` 注册该名称（它返回该名称；若已注册过或名称不可用，则返回 `nil`）。`(tblsearch "APPID" "MYAPP")` 判断某个名称是否已注册。
- `(entget en '("MYAPP"))` 返回对象的列表，其中包含一个 `-3` 组，内含该应用程序的项目：`(-3 ("MYAPP" (1000 . "text") (1040 . 2.5) (1070 . 7) (1010 1.0 2.0 3.0)))`。应用程序列表中可以包含多个名称和通配符（`"MY*"`、`"*"`）。没有该列表时，就没有 `-3` 组，与以前一样。
- `(entmod …)` 和 `(entmake …)` 会写入一个 `-3` 组：其中每个应用程序都会替换它自己的数据，未列出的应用程序保持不变；不含任何项目的应用程序，即 `("MYAPP")`，会删除其数据。以下情况会被拒绝：未注册的应用程序、与其代码不相符的项目（超过 32767 的整数、不是十六进制的句柄、括号不平衡的 `1002`）、超出限制的数据，以及 CadCraft 自己的名称和其他程序自己的名称（CADCRAFT…、ACAD）。拒绝时函数返回 `nil`，对象保持原样。
- `(xdroom en)` 表示该对象还能容纳多少字节的扩展数据（共 16,384 字节）。`(xdsize list)` 表示一个列表占用多少字节，无论其前面是否带有应用程序名称。
- 项目代码：1000 为文本，1002 为括号（`"{"` 或 `"}"`），1003 为图层名，1005 为句柄，1010 至 1013 为点，1040 至 1042 为实数，1070 为整数，1071 为长整数。句柄在图形打开期间保留，但不会在保存的文件中保留（句柄会重新编号）：如果程序必须再次找到某个对象，请保存一个名称或键。

数据随图形保存在 DWG 和 DXF 中。

## 已测试的程序

CadCraft 的测试运行了为这些检查编写的一组程序（选择过滤器、提示、命令、对象、错误处理程序），以及一个人们按名称要求的常用程序：Lee Mac 的 DelBlocks，通过其对话框按名称调用，以及通过拾取块调用。CadCraft 也有自己的 {{cmd:DELBLOCKS}}，因此你无需为此使用程序。

## 示例程序

用于加载、读取和修改的程序，每个都附有其功能的图片：[github.com/getcadcraft/examples](https://github.com/getcadcraft/examples)。BOXAREA 绘制一个矩形并打印其面积，NTAG 放置编号标记，LAYSPLIT 将每个对象移到以其类型命名的图层上，TIDY 按办公室标准整理图形。它们采用 Apache-2.0 许可：可以将其复制到你自己的程序中。

## 尚未实现

- `grread`（自己追踪鼠标）、反应器（`vlr-…`）、曲线函数（`vlax-curve-…`）、字典（`dictsearch`、`dictadd`），以及 Express Tools 的 `acet-…` 函数。
- 对话框中的图像和幻灯片显示为空白框。
- 运行其他程序，Windows 注册表，以及你所加载的文件之外的文件：程序可以写入和读取它自己的临时文件，这些文件会保留到你关闭页面为止。

当程序调用其中某一项时，命令行会显示“no function definition”以及该名称，并说明 CadCraft 尚未提供它。

## 需要避免的错误

- **与 CadCraft 自己的命令同名的命令。** CadCraft 自己的命令会保留。若要运行程序中的命令，请在命令行中输入 `(c:NAME)`。
- **运行你不信任的 LISP。** 程序可以更改图形中的任何内容，但不能改变图形之外的任何东西：它不能访问你的文件、其他网站或其他应用。
