---
title: 选择对象
summary: 逐个选取对象，使用窗口或窗交选取，可在命令之前或之中进行，并将对象从选择集中移出。
keywords: select, selection, 窗口, 窗交, 名词-动词, 选取, 全部, 上一个, 栏选, 移除, 添加, tab, 循环, 重叠, qselect, 快速选择, 过滤, 选择相似, selectsimilar, shift, 取消选择, ctrl+a, pickfirst, 选择集, 选择对象
from: 47f88398
---

## 你将学到的内容

如何选择命令要作用的对象。CadCraft 有两种工作方式，两者都可以：

- **先选择，后执行命令**（名词-动词）。先选择对象，然后输入 `M` 执行移动。命令会接收你的选择，并直接进入下一个问题。
- **先执行命令，后选择**（动词-名词）。输入 `M`；命令会提示 `Select objects:`；你进行选择，然后按{{key:Enter}}。

## 逐个选取对象

1. 在没有任何命令运行时，单击一条直线。它会高亮显示，并出现其夹点（小方块）。右侧面板会显示其特性。
2. 单击另一个对象。它会被添加到选择集中。
3. 按住{{key:Shift}}并单击一个已选中的对象。它会从选择集中移出。
4. 按{{key:Esc}}。没有任何对象被选中。

:::note
如果一次单击选中了整个图形或多个对象，则该对象是块或编组的成员。状态行会说明是哪一种，右侧面板会提供{{ui:Explode}}（块）或{{ui:Ungroup}}（编组）以将其拆开。参见[创建并插入块](topic:blocks#when-one-click-selects-a-whole-drawing)。
:::

## 窗口和窗交

在空白处单击一次，移动，然后再次单击：会得到一个矩形。按下并拖动则会绘制一个自由套索，同样分为两种（参见[套索选择](topic:lasso-selection)；在设置中可以让拖动绘制矩形）。你选中哪些对象取决于拖动的方向：

| 你移动的方向 | 框 | 选中 |
|---|---|---|
| 从左到右 | 窗口 | 只有**完全位于框内**的对象 |
| 从右到左 | 窗交 | 框内的对象**以及**与框相交的对象 |

1. 绘制几条相互重叠的线和圆。
2. 在某些对象左侧的空白处单击，向右移动，然后再次单击。只有完全位于框内的对象会被选中。
3. 按{{key:Esc}}。
4. 在右侧的空白处单击，向左移动并穿过一些对象，然后再次单击。框所接触的一切都会被选中。
5. 按住{{key:Shift}}，并在一些已选中的对象上绘制一个框或套索。它们会被移出选择集。

## 先选择，再执行命令

1. 选择两个圆。
2. 输入 `M` 并按{{key:Enter}}。

历史记录会显示 `2 found`，提示会直接进入 `Specify base point`。完成移动（参见[移动、复制、旋转、缩放和镜像](topic:modify-objects)）。

命令结束时，选择集会被清除，因此下一个命令从零开始。

以这种方式接受选择集的命令有：{{cmd:ERASE}}、{{cmd:MOVE}}、{{cmd:COPY}}、{{cmd:ROTATE}}、{{cmd:SCALE}}、{{cmd:MIRROR}}、{{cmd:EXPLODE}}、{{cmd:BLOCK}}和{{cmd:LIST}}。{{cmd:OFFSET}}、{{cmd:FILLET}}和{{cmd:CHAMFER}}总是要求你逐个选取对象；{{cmd:TRIM}}和{{cmd:EXTEND}}则接受选取，或接受你拖过各段的路径（参见[修剪和延伸](topic:trim-and-extend)）。

## 先执行命令，再选择

1. 确保没有任何对象被选中（按{{key:Esc}}）。
2. 输入 `E` 并按{{key:Enter}}。提示显示 `Select objects:`。
3. 单击对象，或拖出窗口和窗交。历史记录会统计每次选取（`1 found`、`3 found`）。
4. 按{{key:Enter}}、按{{key:Space}}或右键单击以结束选择。

这些对象会被删除，历史记录会说明数量。

在 `Select objects:` 提示下，你还可以输入：

- `ALL`，然后按{{key:Enter}}：打开的标签页中所有可以编辑的对象。
- `L`（或 `LAST`），然后按{{key:Enter}}：最近绘制的对象。
- `P`（Previous）：上一个命令所作用的对象（如果它们仍然存在）。
- `F`（Fence）：单击或输入沿一条线的各点；该线所穿过的每个对象都会被添加。按{{key:Enter}}结束栅栏；`U` 则撤回其最后一个点。
- `W`（Window）或 `C`（Crossing）：两个角点，取决于你拖动的方向。
- `WP`（Window polygon）或 `CP`（Crossing polygon）：单击任意边数多边形的各角点，然后按{{key:Enter}}闭合它；`U` 撤回最后一个角点。`WP` 添加完全位于多边形内的对象，`CP` 添加位于其内或与其相接的对象。它们在每个 `Select objects:` 提示下都可用。在{{cmd:STRETCH}}中，`CP` 即为窗交多边形：位于其内的内容会移动，位于其内的线端和顶点会移动，其余部分保持不动。<!-- ORS3.5 -->
- `R`（Remove）：从此时起，单击、窗口和栅栏都会将对象**移出**。提示变为 `Remove objects:`。`A`（Add）则切换回来。
- `?`：历史记录中列出这些选项。

与 AutoCAD 一样，这些选项不会显示在提示中。

## 从相互重叠的多个对象中选取其一

当对象重叠或相接时，单击会选中最近的一个。要获得另一个：

1. 将指针停留在该位置。
2. 按{{key:Tab}}。下一个位于该处的对象会被高亮显示，状态栏会说明它是哪一个（“2 of 3: Line on layer Walls”）。
3. 再次按{{key:Tab}}，直到高亮显示你想要的对象，然后在不移动的情况下单击。

移动指针会重新开始。这在没有任何命令运行时可用，在 `Select objects:` 提示下可用，并且在命令要求你选取一个对象的任何地方都可用。

在{{ui:Settings}}中，选择循环可以设为{{ui:List at the pointer}}（在你更改之前，它只使用 Tab）。之后，在多个对象相互重叠的位置单击，还会在指针处打开一个小列表，每一行为一个对象及其图层。单击某一行，或按{{key:Tab}}或方向键向下移动，按{{key:Enter}}选取；按{{key:Esc}}则关闭列表而不选取。你所在的那一行会在图形中高亮显示。<!-- ORS3.5 -->

## 按规则选择：快速选择

{{cmd:QSELECT}}（`QS`，或{{ui:Edit}} › {{ui:More}} › {{ui:Quick select}}）会选择所有符合某个规则的对象，例如半径小于 50 的每个圆，或名为 DOOR-900 的每个块参照。

1. 打开{{ui:Quick select}}。
2. 选择{{ui:Object type}}（列表会统计每种类型的数量），然后选择{{ui:Property}}：{{ui:Layer}}、{{ui:Color}}，以及某些类型的{{ui:Length}}、{{ui:Radius}}、{{ui:Area}}、{{ui:Text height}}、{{ui:Text contents}}、{{ui:Block name}}或{{ui:Hatch pattern}}。
3. 选择{{ui:Operator}}和{{ui:Value}}。`*` 可用通配符匹配（`DOOR-*`）；{{ui:Select all}}会选择该类型的每个对象。底部的计数会在你选择时显示有多少对象匹配。
4. {{ui:How to apply}}：包含匹配项，或包含其他一切。{{ui:Apply to}}为{{ui:Current selection}}时会缩小你已选择的内容；{{ui:Append to current selection}}则会添加到其中。
5. 单击{{ui:Select}}。然后运行你想要的命令：它会使用该选择集。

## 一个词选择同一类的全部对象

输入 {{cmd:SELLINE}}、{{cmd:SELCRV}}、{{cmd:SELDIM}}、{{cmd:SELTEXT}}、{{cmd:SELCOLOR}}、{{cmd:SELLAYER}}或 {{cmd:SELDUP}}（另有 {{cmd:SELARC}}、{{cmd:SELCIRCLE}}、{{cmd:SELPOLY}}、{{cmd:SELHATCH}}、{{cmd:SELBLOCK}}、{{cmd:SELPOINT}}、{{cmd:SELALL}}、{{cmd:SELNONE}}、{{cmd:SELINVERT}}、{{cmd:SELLAST}}、{{cmd:SELPREV}}）。每个命令都会添加到选择集中，并说明添加了多少个，因此你可以将它们串联起来：`SELTEXT` 然后 `SELLINE` 会同时选中文字和线条。它们列在“编辑”下，并可在脚本中使用。<!-- ORS2.8 -->

## 选择相似对象

选择一个或多个对象，然后输入 {{cmd:SELECTSIMILAR}}（`SIM`），或选择{{ui:Edit}} › {{ui:More}} › {{ui:Select similar}}。所有同类型、位于同一图层且颜色相同的对象都会被选中；块参照还需要相同的块，填充则需要相同的图案。在其 `Select objects` 提示下输入 `SE`，可选择必须匹配的内容。

## 现在选择，稍后使用

输入 `SELECT` 并按{{key:Enter}}，使用上述任一方式选择对象，然后按{{key:Enter}}。它们会保持选中，供下一个命令使用；在之后的 `Select objects:` 提示下输入 `P`，即可再次选中它们。

## 选择全部

在没有任何命令运行时，按 {{key:Mod+A}}，或在工具栏的{{ui:Edit}} › {{ui:More}}菜单中选择{{ui:Select all}}，以选中打开的标签页上所有可以编辑的对象。如果你已在命令行中输入了内容，{{key:Mod+A}}则会选中该文字：请先按{{key:Esc}}将其清除。在 `Select objects:` 提示下，输入 `ALL`。同一菜单中的{{ui:Select none}}或按{{key:Esc}}可清除选择。

:::tip
如果你希望每次单击都替换选择集（并使{{key:Shift}}用于添加），请在[CadCraft 设置](topic:settings)中将{{ui:Clicking objects}}设为{{ui:Replaces the selection}}。
:::

## 无法选择的对象

- 位于**关闭**、**冻结**或**锁定**图层上的对象。锁定的对象仍然可见，你仍可捕捉到它们，但不能选择或更改它们。
- 在图纸标签页上，视口内显示的模型。你选择的是图纸自己的对象（标题栏、注释、视口框）。若要编辑模型，请切换到{{ui:Model}}标签页。

## 快速删除

选择对象，然后按{{key:Delete}}（当命令行没有光标时，则按{{key:Backspace}}）。在 Mac 键盘上，标有 delete 的键在你于图形中单击之后有效；当命令行有光标时，请同时按 fn 和 delete。这会对该选择运行 {{cmd:ERASE}}。如果没有任何反应，说明你在命令行中输入了内容：请按{{key:Esc}}，或改为输入 `E` 并按{{key:Enter}}。

## 常见错误

- **窗口选中的内容太少。** 你是从左到右拖动的，它只选取完全位于框内的内容。请从右到左拖动以使用窗交。
- **在空白处单击后开始了一个框。** 在空白处单击一次会开始一个窗口；第二次单击会完成它。按{{key:Esc}}或右键单击可放弃它。
- **在空白处单击后，选择集被放开了。** 确实如此，除非你按住{{key:Shift}}。若要在这种单击时保留选择，并仅用{{key:Esc}}清除它，请在[CadCraft 设置](topic:settings#clicking-an-empty-spot)中将{{ui:Clicking an empty spot}}设为{{ui:Keeps the selection}}。
- **命令作用于了你并不想作用的对象。** 在你开始命令时，仍有内容处于选中状态。在执行命令之前按{{key:Esc}}，即可从空的选择开始。
- **命令结束后没有任何选中。** 这是有意为之：已完成的命令会清除选择集。
