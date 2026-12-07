---
title: 用文字样式设置文字的字体和大小
summary: 制作带有字体、高度、宽度和倾斜度的命名文字样式，将一个样式设为新文字的当前样式，并通过更改样式来更改所有使用它的文字。
keywords: text style, style, STYLE, ST, TEXTSTYLE, -STYLE, font, text height, width factor, oblique, slant, change font, standard style, apply style, DDSTYLE, 文字样式, 样式, 字体, 文字高度, 宽度系数, 倾斜, 倾斜角, 更改字体, 标准样式, 应用样式
from: ea5e8e87
---

## 你将完成的内容

制作一个名为 `Notes` 的文字样式，使其拥有自己的字体和高度，并用于新文字；之后更改该样式，使所有使用它的注释同时改变。

## 步骤

1. 输入 {{cmd:STYLE}}（`ST`）并按{{key:Enter}}，或单击{{ui:Draw}}工具栏上的{{ui:Text style}}。{{ui:Text style}}对话框会列出图形中的样式。每个图形都有 `Standard`。
2. 单击{{ui:New…}}，输入 `Notes` 作为新样式的名称，然后单击{{ui:OK}}。状态行会显示“Text style Notes made and set current.”。
3. 单击{{ui:Font}}以打开字体列表。无论当前设置如何，列表都会始终以每种字体自己的字样显示所有字体：{{ui:Built-in}}、{{ui:SHX fonts in this drawing}}（仅在你已加载某些字体时）、{{ui:Common fonts}}和{{ui:This computer}}。单击某个字体，或使用{{key:Down}}、{{key:Up}}和{{key:Enter}}，或输入名称的前几个字母以跳转到它。{{key:Esc}}会关闭列表且不做任何更改。在能够读取你字体的浏览器中，请单击一次{{ui:Show my computer's fonts}}并允许；CadCraft Studio 则会直接列出它们，无需询问。对于其他任何名称，请选择{{ui:Other...}}并输入它。将{{ui:Height (0 = ask each time)}}设为一个数字，例如 `2.5`，使每个新文字都采用该高度。保持为 `0` 则每次都会询问。
4. 如果你希望字母更窄、更宽或倾斜，请设置{{ui:Width factor}}和{{ui:Oblique angle (°)}}。示例行会显示结果。
5. 单击{{ui:Close}}。使用{{cmd:TEXT}}或{{cmd:MTEXT}}绘制文字：新文字会采用当前样式。
6. 若要使用你已制作的样式，请再次打开对话框，在列表中选择它，然后单击{{ui:Set current}}。
7. 若要将样式应用于已绘制的文字，请选择该文字，打开对话框，选择样式，然后单击{{ui:Apply to selected text}}。

## 稍后更改样式

在对话框中更改某个样式的字体、高度、宽度或倾斜度，使用它的每段文字都会随之更改，且在同一个撤销步骤（{{key:Mod+Z}}）中完成。状态行会说明有多少段文字随之更改。

## 注意事项

- {{ui:Delete}}会拒绝删除 `Standard`，以及仍有文字在使用的样式：请先将该文字改为另一个样式。
- 样式保存在图形的 STYLE 表中，因此 DXF 和 DWG 文件都会保留它们。
- 在命令行中，`-STYLE` 可通过选项完成同样的操作（Current、New、Font、Height、Width、Oblique、Delete、List）。
- 读取图形的计算机上没有的字体，会以另一种字样显示。
- 段落文字文本框（{{cmd:MTEXT}}）的格式行中有相同的字体列表。
