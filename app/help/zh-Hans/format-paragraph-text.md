---
title: 设置段落文字格式
summary: 在段落文字框中更改注释某一部分的字体、字号、粗体、斜体、颜色和对齐方式，并输入度、正负和直径符号。
keywords: mtext editor, paragraph text, format text, bold, italic, underline, strike-through, colour, color, font size, align, degree sign, plus-minus, diameter, textedit, ddedit, text box, 多行文字编辑器, 段落文字, 设置格式, 粗体, 斜体, 下划线, 删除线, 颜色, 字号, 对齐, 度符号, 正负号, 直径, 文字编辑, 文字框
from: 3db502cd
---

## 你将完成的操作

写一段注释，将其中一个词设为粗体红色，更改它的字号，添加一个度符号，然后完成。

## 步骤

1. 输入 {{cmd:MTEXT}} 并按{{key:Enter}}，或双击现有文字，或输入 {{cmd:TEXTEDIT}} 并拾取它。文字框会打开，其上方有一行格式设置。
2. 输入你的注释。{{key:Enter}} 开始新段落。
3. 用鼠标或 {{key:Shift+Right}} 选择一个词。
4. 在格式设置行中，使用 {{ui:Font}} 打开字体列表（与 [文字样式](topic:text-styles) 对话框中的列表相同：内置字体、你加载的 SHX 字体、常用字体、你计算机上的字体，或用于任何名称的 {{ui:Other...}}），选择字体；使用 {{ui:Size}} 设置所选内容的字号；使用 {{ui:Bold}}、{{ui:Italic}}、{{ui:Underline}} 和 {{ui:Strike-through}} 按钮；使用 {{ui:Colour}} 选择颜色。若未选择任何内容，{{ui:Size}} 会更改全部文字。
5. 使用 {{ui:Align left}}、{{ui:Centre}} 或 {{ui:Align right}} 设置对齐方式。
6. 要输入符号，请将光标放在需要的位置，然后单击 {{ui:Degree sign}}、{{ui:Plus-minus sign}} 或 {{ui:Diameter sign}}。
7. 单击 {{ui:OK}} 或按 {{key:Ctrl+Enter}} 保存文字。{{ui:Cancel}} 或 {{key:Esc}} 则使其保持原样。

## 说明

- 文字框还有 {{ui:Height}}、{{ui:Line spacing}}、{{ui:Width}}（0 = 不自动换行）和 {{ui:Justify}}。
- 格式会与普通文字一同写为段落文字代码，因此查找、捕捉、DXF 和 DWG 都能继续工作。若要设置整段注释的字体，请使用 [文字样式](topic:text-styles)。
- 目前还没有项目符号或编号列表、制表符标尺或两端对齐的段落。
- 打印的 PDF 以 Helvetica 设置文字。
