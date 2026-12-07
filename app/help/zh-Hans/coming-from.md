---
title: 从其他绘图软件转来
summary: 熟悉的命令、按键和习惯如何对应到 CadCraft，以及让有经验的绘图员感到困惑的差异。
keywords: switching, differences, migrate, habits, aliases, dynamic input, pickfirst, pickadd, qsave, saveas, save as, mtext, ctb, polar tracking, xref, keyboard shortcuts, familiar, copyclip, pasteclip, pasteorig, copybase, clipboard, 动态输入, 另存为, 多行文字, 极轴追踪, 外部参照, 键盘快捷键, 剪贴板, 从其他软件转来, 习惯
from: 3f3a60fc
---

如果你用过 AutoCAD，或使用基于相同模型的程序，那么你所知道的大部分内容在这里都适用：命令行、`L`、`C`、`TR`、`O` 等别名，按 Enter 或空格键重复命令，窗口和窗交选择，F3 对象捕捉，F8 正交，以及带布局和视口的模型空间。本页列出直接对应的内容，然后列出容易让人出错的差异。即使只是浏览，也请阅读后半部分。

## 直接对应的内容

| 习惯 | 在 CadCraft 中 |
|---|---|
| `L`、`PL`、`C`、`A`、`REC`、`POL`、`EL`、`PO`、`T`、`DT` | 相同的命令，相同的别名 |
| `M`、`CO`、`RO`、`SC`、`MI`、`O`、`TR`、`EX`、`F`、`X`、`E` | 相同 |
| `DLI`、`DAL`、`DAN`、`DRA`、`DDI`、`DCO`、`DBA` | 相同的标注命令 |
| 在命令行中输入的 `DIMSCALE`、`DIMTXT`、`DIMASZ`、`DIMDEC`、`DIMGAP`、`DIMEXE`、`DIMEXO` | 相同，适用于新标注 |
| 用 `B` 制作块、用 `I` 插入、用 `PU` 清理 | 相同（清理仅删除未使用的块） |
| `LAYOUT`、`MV`、`PLOT`、`DI`、`ID`、`LI`、`Z` 然后 `E` 或 `W` | 相同 |
| 在脚本或习惯中输入 `_LINE` 或 `-LAYER` | 开头的 `_`、`-`、`.` 或 `'` 会被忽略 |
| 在空提示下按 Enter 或空格重复上一个命令 | 相同 |
| Esc 取消；再按一次 Esc 清除选择 | 相同 |
| `@dx,dy`、`@d<a`，以及从正东逆时针输入的角度 | 相同 |
| 从左到右窗口、从右到左窗交、单击-单击；按住拖动可套索，空格在窗口/窗交/栏选之间切换（LASSOMODE） | 相同 |
| 先选择，后执行命令（名词-动词） | 相同；命令结束后会清除选择 |
| 在“选择对象”提示下输入 `ALL` 和 `L` | 相同 |
| 按住 Shift 单击可从选择中移除 | 相同。设置可使单击改为替换选择，就像 PICKADD 0 那样：参见 [CadCraft 设置](topic:settings) |
| Ctrl+C、Ctrl+X、Ctrl+V、Ctrl+Shift+V（COPYCLIP、CUTCLIP、PASTECLIP、PASTEORIG）、COPYBASE | 相同的命令和按键；粘贴时按其左下角放置副本，与 PASTECLIP 一致 |
| F3 对象捕捉，F7 栅格，F8 正交 | 相同的按键 |
| 双击滚轮可缩放到范围 | 相同 |
| 镜像文字保持可读 | 相同（与 MIRRTEXT 0 一致） |
| Ctrl+Z、Ctrl+Y、Ctrl+S、Ctrl+O、Ctrl+P、Ctrl+A | 相同；在 Mac 上，Command 键同样有效 |

[命令参考](topic:commands) 列出了每个命令和别名。

:::tip
如果你喜欢 AutoCAD 的功能区，可在 {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Menus, keys and mouse}} 中选择 {{ui:Drafting classic}} 菜单样式：在相同的命令行之上提供“常用”、“插入”、“注释”、“参数化”、“视图”、“管理”和“输出”选项卡，中键平移，右键为 Enter。参见 [菜单、按键和鼠标](topic:menus-keys-and-mouse)。
:::

[命令对照](topic:command-map) 列出了 CadCraft 的每个命令及其简称，[速查表](topic:cheat-sheet) 则列出你最常用的 40 个命令（也提供单页 PDF 版本）。

## 容易让人出错的差异

### 输入的点是绝对坐标

开启动态输入后，其他程序会将在第二点处输入的 `100,0` 视为相对坐标。**CadCraft 的命令行并非如此**：在这里，`x,y` 始终从原点量取。若要使用 {{ui:Dyn}}（{{key:F12}}），请改用其字段：距离、{{key:Tab}}、角度。若要表示“距上一点右侧 100”，请使用 `@100,0`，或将十字光标移到正确方向后输入单独的 `100`。

### Shift 跳过捕捉，但不会开启正交

按住 Shift 单击时，该次单击会忽略对象捕捉。它不会临时切换正交。请使用 F8 或 {{ui:Ortho}} 按钮。

### 右键始终等同于 Enter

这里没有右键菜单。在图形中右键单击即为 Enter：结束命令、完成选择，或重复上一个命令。在夹点移动或选择框期间，右键则会取消。按住右键拖动可平移。

### 不能用空格键平移

空格即 Enter，因此按住空格并拖动不会平移。请使用中键或右键平移，或用滚轮缩小后在另一位置重新放大。

### 修剪和延伸

修剪和延伸以快速模式开始：每个可见对象都既是剪切边又是边界，指针下的部分会显示将被删除的内容，拖动的路径会修剪它穿过的每个部分，而没有任何东西穿过的对象会被删除。{{key:Shift}} 可在修剪与延伸之间切换。`O` 切换到标准模式（先选择边），`F` 和 `C` 分别是栏选和窗交，`E` 是 EDGEMODE，`R` 删除对象。没有 `P`（投影）选项：CadCraft 在图形平面内修剪。

### 倒角和圆角

{{cmd:FILLET}} 和 {{cmd:CHAMFER}} 接受你熟悉的选项：放弃（Undo）、多段线（Polyline）、半径（Radius）（或距离、角度和方法（mEthod））、修剪（Trim）和多个（Multiple），以及按住 {{key:Shift}} 单击可得到尖角。多段线与直线之间的圆角会将圆弧添加为其自己的对象，而不会将其并入多段线；与圆弧段相邻的多段线拐角则保持原样。

### 多行文字与单行文字

`T`、`MT` 和 `MTEXT` 是在原位输入的多行文字，带有宽度、行距和对正；`DT` 和 `DTEXT` 则是你熟悉的单行文字。这里没有文字样式或分栏，你也还不能在文字中输入格式（粗体、堆叠分数）；从文件中带入的格式会被保留、绘制并保存（参见 [添加文字和标签](topic:text#formatting-inside-paragraph-text-from-other-programs)）。所有内容都以类似 Helvetica 的字体绘制。

### “保存”意味着“下载副本”

{{key:Mod+S}}、`SAVE` 和 `QSAVE` 会以图形的格式下载一个副本：打开的 DWG 保存为 DWG，打开的 DXF 保存为 DXF。在浏览器中，不会就地覆盖任何内容，打开的文件也永远不会被更改。在 CadCraft Studio 中，{{key:Mod+S}} 会写回你打开的文件。

`SAVEAS`（{{key:Mod+Shift+S}}）是一个小对话框，而不是文件浏览器：选择 {{ui:DWG}}（及其 {{ui:Version}}，AutoCAD 2000 至 2018）、{{ui:DXF R12}} 或 {{ui:DXF 2000}}（2000 至 2018 版本，文本或二进制），然后单击 {{ui:Save}}。下载位置由浏览器决定。`DXFOUT` 始终下载 DXF R12。

打开的 DWG 会以其导入时的版本保存；新图形则以 AutoCAD 2000 格式保存，除非你选择其他格式。布局、标注和填充图案都会保留。参见 [文件：可打开什么、可保存什么](topic:files#saving)。

### 图层：更简单

- 每次图层更改（开、冻结、锁定、颜色、打印、线型、线宽、当前图层）都是一步撤销。
- 在 CadCraft 中，关闭和冻结的效果相同。
- 图形在某个视口中冻结的图层，在该视口中保持冻结：在屏幕上、在打印中，以及保存为 DWG 或 DXF 时都是如此。
- 视口以自身的颜色、线型、线宽或透明度显示某图层时，在屏幕上、打印中以及保存的 DWG 中都会保持如此（DXF 保留图层自身的设置；保存时会说明此点）。按视口更改这些设置尚未实现。
- {{cmd:LAYER}} 管理器列出每个图层及其开关；{{cmd:LAYERSTATE}} 保存和恢复图层状态；{{cmd:RENAME}}、{{cmd:LAYMRG}} 和 {{cmd:LAYDEL}} 用于重命名、合并和删除图层。线型和线宽在右侧面板中设置（参见 [线宽和线型](topic:units-papers-scales#line-weights-and-linetypes)）；{{cmd:LAYISO}}、{{cmd:LAYOFF}}、{{cmd:LAYFRZ}} 和 {{cmd:LAYMCUR}} 通过拾取对象来工作；{{cmd:LAYWALK}} 可逐个图层地浏览。
- 保存为 DXF R12 时，图层名称以大写写入。DWG 则保留你输入的形式。

### 标注样式

`DIMSTYLE` 打开一个用于命名样式的管理器（新建、修改、设为当前、比较、应用）。`DIMSCALE` 和其他设置仍会更改新标注所用的值，而每个标注保留其自身的尺寸，你也可以在“特性”面板中更改这些尺寸。当前样式不会保存在文件中。标注遵循图形的长度格式（小数，或使用 {{cmd:UNITS}} 设置的英尺和英寸），或其自身的 {{ui:Format}}。参见 [设置标注尺寸](topic:dimension-settings)。

### 打印更简单

打印样式表与 CTB 文件一样按颜色工作：内置单色、彩色和灰度，你也可以制作自己的样式表，并且每个布局都保留其表。CTB 文件的读取基于已发布的说明，且仅在我们自己制作的文件上测试过；命名的打印样式表（STB）和页面设置尚未实现。线条以其线宽打印，其他则以一个笔宽打印。布局以 1:1 在其自身的图纸上打印；模型则以所选比例或适合窗口的比例打印。参见 [打印为 PDF](topic:plot-pdf)。

### 在视口中工作

你熟悉的方式：双击视口内部（或输入 {{cmd:MSPACE}}）即可通过它处理模型，双击视口外部（或 {{cmd:PSPACE}}）则回到布局。在视口内部，平移和缩放会改变视口所显示的内容，除非其显示已锁定；此时它们会移动布局。在图形下方单击某个标签也会离开视口。参见 [通过视口处理模型](topic:sheets-and-viewports#work-on-the-model-through-a-viewport)。

### 追踪和动态输入：支持；栅格捕捉：尚未支持

栅格仅用于查看；点不会捕捉到它（没有 F9 捕捉模式）。极轴追踪（{{key:F10}}，步长用 {{cmd:POLARANG}} 设置）和对象捕捉追踪（{{key:F11}}：停留在捕捉点上即可获取该点）的工作方式与你熟悉的一样；参见 [捕捉到对象上的点](topic:object-snaps#polar-tracking)。动态输入（{{key:F12}}）在十字光标旁显示距离和角度（或 X 和 Y）；参见 [坐标和距离输入](topic:coordinate-entry#dynamic-input)。

### 英尺和英寸

选择 {{ui:Length format}} 的 {{ui:Architectural}} 或 {{ui:Engineering}}（或输入 {{cmd:UNITS}}），然后按你熟悉的方式输入长度：`12'6"`、`12'6-1/2"`。在分数前使用连字符而非空格：{{key:Space}} 即为{{key:Enter}}。同时将 {{ui:Units}} 设为 {{ui:Inches}}，以便布局和打印提供建筑比例。该格式会保存在 DWG 和 DXF 文件中。参见 [英尺和英寸](topic:units-papers-scales#feet-and-inches-and-fractions)。

### 复制和粘贴仅限于 CadCraft 内部

{{key:Mod+C}}、{{key:Mod+X}} 和 {{key:Mod+V}} 可在同一图形内、图形之间以及同一浏览器中的 CadCraft 标签之间复制、剪切和粘贴对象。剪贴板是 CadCraft 自有的：你无法将 CadCraft 对象粘贴到其他程序中，也无法将其他程序中的对象粘贴到 CadCraft 中。从使用其他单位的图形粘贴时不会重新缩放：之后请使用 {{cmd:SCALE}}。{{key:Mod+D}} 是随指针移动的副本，属于 CadCraft 的附加功能。参见 [复制、粘贴和副本](topic:copy-paste)。

### 无法使用的浏览器按键

网页无法接收浏览器中的 {{key:Mod+N}}、{{key:Mod+W}} 或 {{key:Mod+T}}：它们会打开和关闭窗口及标签页。请使用 {{ui:New}} 按钮或输入 `NEW`。参见 [按键、鼠标和触控板](common:keys)。

## 尚未提供的命令

{{cmd:TABLE}} 尚未实现。输入它会显示“未知命令”。（{{cmd:PEDIT}}、{{cmd:SPLINE}}、{{cmd:SPLINEDIT}} 和 {{cmd:XREF}} 已实现。）[尚未实现](topic:not-built-yet) 列出了目前应改用的做法。
