---
title: CadCraft 设置
summary: 属于绘图应用的设置：光标大小、粘贴副本从光标悬挂的位置、单击对选择集的作用、工具栏使用的行数、命令行的位置和高度、紧凑的顶部区域，以及角落指示器。
keywords: command line, floating command line, float, dock, one line, f2, command history, commandline, cmdline, toparea, top area, compact, cursorsize, full screen crosshair, full-screen cursor, edge to edge, toolbar rows, toolbar display, ctrl f1, settings, preferences, options, corner indicator, view cube, axis icon, ucs icon, cursor, crosshair, pick box, paste point, base point, clicking objects, selection, pickadd, shift, reset, search settings, find a setting, 命令行, 浮动命令行, 浮动, 停靠, 单行, f2, 命令历史, 顶部区域, 紧凑, 光标大小, 全屏十字光标, 全屏光标, 边到边, 工具栏行数, 工具栏显示, ctrl f1, 设置, 首选项, 选项, 角落指示器, 视图立方体, 坐标轴图标, 光标, 十字光标, 拾取框, 粘贴点, 基点, 点击对象, 选择, 重置, 搜索设置, 查找设置
from: 7e967740
---

按应用栏中的齿轮图标或{{key:Mod+,}}打开{{ui:Settings}}。第一个选项卡{{ui:CadCraft}}包含属于此应用的设置；{{ui:General}}则包含应用家族中所有应用共享的设置（主题、面板文字大小和宽度、工具栏的外观和顺序）。CadCraft 的设置只属于本应用：你在此处更改它们，此浏览器会记住它们。{{ui:Reset CadCraft settings}}会将每一项恢复为初始值。

## 光标

**Small**、**Medium**（起始值）、**Large**或**Full screen**：图形中十字光标和拾取框的大小。更大的拾取框也能从稍远处选取对象，这在触摸屏或非常精细的图形上很有帮助。

**Full screen**会使十字光标的两条线贯穿整个图形，即使没有任何命令运行，因此你可以目视检查两个对象在整个视图中是否对齐。当视图被分割时，这两条线仅保留在你正在工作的窗格中。与 AutoCAD 的 {{cmd:CURSORSIZE}} 100 相同：输入 {{cmd:CURSORSIZE}} 并输入 100 即为全屏；较小的数字会选择最接近的大小（5 以下为 Small，5 至 9 为 Medium，10 至 99 为 Large）。

## 粘贴点

按 {{key:Mod+V}}（{{cmd:PASTECLIP}}）后，粘贴的副本在你单击之前悬挂在光标上的位置：

- **左下角**（起始值）：复制对象范围的左下角，与 AutoCAD 相同。
- **中心**：其范围的中点。便于凭眼睛放置符号。

使用 `COPYBASE` 制作的副本总是从你拾取的基点悬挂。{{ui:Paste in place}}（{{key:Mod+Shift+V}}）会忽略此设置：它保留原始坐标。参见[复制、粘贴和副本](topic:copy-paste)。

## 点击对象

在没有命令运行时，图形中的单击对选择集的作用：

- **添加到选择集**（起始值）：每次单击或窗口都会添加对象；{{key:Shift}}+单击，或{{key:Shift}}+窗口，则将它们移出。
- **替换选择集**：单击或窗口只选择它所拾取的内容。{{key:Shift}}+单击会添加一个对象，或移出一个已被选中的对象；{{key:Shift}}+窗口则进行添加。

在命令内的 `Select objects:` 提示下，单击总是添加（{{key:Shift}} 则移除），无论此设置如何。参见[选择对象](topic:select-objects)。

## 点击空白处

在没有命令运行时，单击没有对象的位置会做什么。无论哪种方式，它都会开始一个选择窗口（第二次单击则完成它）。

- **清除选择集**（起始值）：被选中的内容会被放开。在单击时按住{{key:Shift}}即可保留它。如果随后的第二次单击完成了一个窗口，则之前选中的内容会恢复，并且窗口会添加到其中，因此你可以接连使用多个窗口进行选择。
- **保留选择集**：选择集保持不变，与其他绘图程序一样；窗口会添加到其中。按{{key:Esc}}可清除选择集。

## 拖动以选择

在空白处按下并拖动所绘制的内容：

- **套索**（起始值）：自由绘制的轮廓。先向右移动会选中完全位于其内的内容，先向左移动则选中它所接触的内容；拖动时按{{key:Space}}可在窗口、窗交和栅栏之间切换。
- **矩形**：框，与单击两次绘制框的方式相同。

{{cmd:LASSOMODE}} 的 `1` 或 `0` 可进行相同的设置。参见[套索选择](topic:lasso-selection)。

## 拖动以修剪和延伸

在 {{cmd:TRIM}} 和 {{cmd:EXTEND}} 中，在空白处按下并拖动所执行的操作：

- **路径**（起始值）：自由绘制的路径；它穿过的每一段都会被修剪（或延伸）。
- **窗口**：一个框；它接触的每一段都会被修剪，与 `C` 选项相同。

参见[修剪和延伸](topic:trim-and-extend)。

## 工具栏位置

{{ui:CadCraft}} › {{ui:Toolbar position}}：**Top**（起始值，一直以来的位置）、**Bottom**、**Left**或**Right**。在左侧或右侧时，工具组会堆叠成一列，当其高度超过窗口时可滚动，按钮每行排列两到三个。该选择会与你的设置一同保存，{{cmd:TOOLBARDOCK}}（`TBDOCK`）可从命令行设置它。{{ui:General}} › {{ui:Reset the layout}}会将工具栏放回顶部。

菜单样式的栏位于工具栏之内并随之移动，但{{ui:Ribbon}}样式被设计为横跨顶部或底部：放在侧边时，它会获得一个可滚动的窄列。在手机上，工具栏保持在手机布局所放置的位置。

## 工具栏行数

工具在图形上方使用多少行，适用于 CadCraft 工具栏，以及{{ui:Drafting classic}}和{{ui:Ribbon}}样式：

- **自动换行**（起始值）：工具按窗口宽度换行。
- **2 rows**：至多两行。当工具在此宽度下换行为两行或更少时，它们只是换行；否则它们会排成两行，并可横向滚动。
- **1 row**：一行，可横向滚动，这会为图形留出最多的空间。

{{key:Shift+Ctrl+F1}}可在这三者之间切换，{{cmd:TOOLBARROWS}}可设置其中之一。按钮显示的内容（图标和文字、仅图标或仅文字）是{{ui:General}} › {{ui:Toolbar}}的一项设置；{{key:Ctrl+F1}}可在其中切换，{{cmd:TOOLBAR}}可进行设置。

## 命令行

命令行可以像以前一样停靠在图形下方，也可以浮动在图形之上；它可以薄到只有一行。

- **使其浮动。** 将其左端的把手拖入图形中，或在其{{ui:Command line options}}菜单（右端的三个点）中选择{{ui:Float over the drawing}}。再次拖动把手即可移动它；窗口大小改变时，它的位置会保留。拖动其右边缘可使其变宽或变窄。将其放到状态栏上，或选择{{ui:Dock at the bottom}}，即可再次停靠。
- **使其更薄或更高。** 拖动其上边缘：每一步为一行历史记录。降到零行时，它就是**单行命令行**：只有提示和你所输入的内容，新的消息会在其上方短暂显示。在上边缘双击，可在一行与之前的高度之间切换。
- **历史记录。** 按{{key:F2}}，或命令行上的时钟按钮（{{ui:Command history (F2)}}），即可在该行上方（当该行浮动在窗口顶部附近时则在下方）打开完整的历史记录。输入仍然发送到命令行；{{key:PageUp}}和{{key:PageDown}}可滚动历史记录，按{{key:Esc}}、{{key:F2}}或单击其他地方即可关闭它。你自己设置在 F2 上的快捷键优先。
- **从键盘操作。** 把手是一个按钮：在它获得焦点时，方向键可移动浮动的命令行（按住{{key:Shift}}则步长更大）；{{key:Up}}可使停靠的命令行浮动，在底边按{{key:Down}}则使其停靠。上边缘是一个分隔条：{{key:Up}}和{{key:Down}}会增加或减少一行，{{key:Home}}使其变为一行，{{key:End}}则为最高。屏幕阅读器仍会朗读每条消息，包括单行命令行中的消息。

{{ui:CadCraft}} › {{ui:Command line}}提供相同的选择：{{ui:Docked at the bottom}}或{{ui:Floating}}、{{ui:History lines shown}}（0 至 12）和{{ui:Standard height}}。{{cmd:COMMANDLINE}}（`CMDLINE`）可从命令行设置它们。位置和高度会与布局的其他部分一同在此浏览器中为 CadCraft 保存，因此保存的工作环境会包含它们；{{ui:General}} › {{ui:Reset the layout}}会将命令行停靠回其标准高度。在手机上，命令行保持停靠，并显示一行历史记录；历史记录按钮在那里同样可用。

{{ui:CadCraft}} › {{ui:Option letters}}保存你为命令选项选择的字母：{{ui:Edit…}}会打开该文件，{{ui:Import…}}会用你选择的文件替换它，{{ui:Export}}则保存它。参见[为命令选项设置你自己的字母](topic:option-letters)。

当窗口较矮，且布局检查提供了更紧凑的布局时，其{{ui:Yes}}也会在工具栏之后、图形仍然较矮的情况下，将命令行变为一行。

## 按类型设置图层

{{ui:Settings}} › {{ui:Drawing}} › {{ui:Layer by kind}}：新的标注、填充、表格、修订云线、视口以及其他类型对象所放置的图层，与当前图层无关。它保存在图形中。参见[为每种对象设置一个图层](topic:layers#a-layer-for-each-kind-of-object)。{{cmd:KINDLAYER}}可从命令行设置它。

## 顶部区域

{{ui:CadCraft}} › {{ui:Top area}}：**Standard**（起始值）或**Compact**。紧凑模式会使图形上方的栏在每种菜单样式下都保持较小：组名称和图标下方的文字会被去掉（工具提示和屏幕阅读器仍然可用），按钮也更紧凑。它与[工具栏行数](topic:settings#toolbar-rows)配合使用：紧凑加上**1 row**会为图形留出最多的空间。{{cmd:TOPAREA}}可进行设置。

## 角落指示器

图形角落中显示的内容：

- **自动**（起始值）：{{ui:Model}}标签页上的坐标轴图标，以及{{ui:3D}}标签页上的视图立方体。
- **Axis icon**：{{ui:Model}}标签页左下角的 X 和 Y 标记，以及{{ui:3D}}标签页上的小型 X、Y 和 Z 标记。
- **View cube**：两个标签页右上角的一个立方体。在{{ui:Model}}标签页上，它从俯视显示图形；单击另一个面、边或角，会打开{{ui:3D}}标签页，并从该处观察。在三维标签页上，它会随视图转动：单击可从某一侧观察，拖动可环绕，房屋图标则回到等轴测视图。参见[三维中的模型](topic:3d-solids)。
- **None**：角落中没有任何内容。

图纸两者都不显示。

## 选择的长度和面积

- **在状态栏中**（起始值）：选中对象时，状态栏会显示它们的总长度，以及闭合对象的总面积。参见[选择的合计](topic:properties-panel#totals-of-a-selection)。
- **隐藏**：状态栏不显示这些内容。选中多个对象时，特性面板仍会显示它们。

## 栅格、正交和捕捉

这些不在对话框中：状态栏中的{{ui:Grid}}、{{ui:Ortho}}和{{ui:Snap}}按钮（或{{key:F7}}、{{key:F8}}、{{key:F3}}），以及旁边的对象捕捉列表，在你离开时会被记住。参见[捕捉到对象上的点](topic:object-snaps)。

## 搜索设置

在{{ui:Settings}}顶部的**搜索设置**框中输入（或在设置打开时按{{key:Ctrl+F}}），即可在不知道某项设置位于哪个选项卡或哪个部分的情况下找到它。搜索会查看设置的名称、其帮助文字以及它所在部分的名称，两个选项卡都会被搜索。你每输入一个词，列表就会缩小；名称与搜索相符的部分会显示其中的全部内容。搜索时，部分列表会让位，所有匹配项会依次显示，包含匹配项的折叠部分会被展开。如果没有任何匹配，设置会显示“No settings match”。按{{key:Esc}}可清除该框（再次按下则关闭设置），或选择一个选项卡以返回正常视图。
