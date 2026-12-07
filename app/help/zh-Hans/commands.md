---
title: 命令参考
summary: CadCraft 绘图应用中的每个命令，包括其别名、它提出的问题、选项和默认值。
keywords: commands, aliases, command list, area, perimeter, measuregeom, line, pline, circle, arc, trim, offset, dimlinear, block, insert, layout, plot, zoom, help, copyclip, cutclip, pasteclip, pasteorig, copybase, duplicate, selectall, 命令, 别名, 命令列表, 面积, 周长, measuregeom, 直线, 多段线, 圆, 圆弧, 修剪, 偏移, dimlinear, 块, 插入, 布局, 打印, 缩放, 帮助, copyclip, cutclip, pasteclip, pasteorig, copybase, 复制副本, 全选
from: a3f8d63b
---

输入命令名或别名，然后按{{key:Enter}}或{{key:Space}}。不区分大小写，开头的 `_`、`-`、`.` 或 `'` 会被忽略。输入 `HELP`（或 `?`）可在命令行历史中打印所有命令的简短列表；按{{key:F1}}可打开本帮助。

阅读提示的方式：选项放在方括号中，输入其大写字母即可选择（`D` 代表直径 Diameter）。默认值放在尖括号中；按{{key:Enter}}即可接受。在需要输入点的地方，你可以单击，或输入[坐标和距离输入](topic:coordinate-entry)中的任何格式。在需要输入距离的地方，你可以输入数字，或单击两点。

在需要点或对象而又没有默认值时按{{key:Enter}}，会结束命令。{{key:Esc}}则取消命令。命令所做的任何事都是一个撤销步骤。

## 绘图

### LINE

别名：`L`。直线段，每段都是独立的对象。

- `Specify first point`（Enter：从你上次给出的点开始）
- `Specify next point [Undo]`，重复出现。两段之后：`[Undo/Close]`。
- `U` 撤回最后一段，`C` 闭合到第一个点并结束。Enter 结束。

### PLINE

别名：`PL`。一条由直线段和圆弧段组成的多段线。

- `Specify start point`
- `Specify next point [Arc/Close/Undo/Fill]`（有两段之后才可使用 Close）
- `F`（Fill）：None、Solid、Hatch、Brick 或 Timber，与 WALL 的填充选项相同。你闭合的多段线会获得该填充作为其自身的填充：参见 {{cmd:SHAPEFILL}}。该填充设置会保留给接下来的图形。
- `A` 切换为圆弧：`Specify endpoint of arc [Line/CLose/Undo]`。每段圆弧都与其前一段相切地延续。`L` 回到直线，`CL` 以圆弧闭合。
- Enter 结束；多段线保持开放。

### CIRCLE

别名：`C`。

- `Specify center point for circle [3P/2P/Ttr (tan tan radius)]`
- `Specify radius of circle [Diameter] <last radius>`；`D` 会询问 `Specify diameter of circle`。
- `2P`：直径的两个端点。`3P`：圆上的三个点。
- `T`（也可用命令 `TTR`，或{{ui:Draw}} › {{ui:More}} › {{ui:Circle: Tan, Tan, Radius}}）：依次为 `Specify point on object for first tangent of circle`、第二个切点，然后是半径（Enter：上一个半径）。该圆与两个对象相切（直线、圆弧、圆、多段线的线段，也包括块内的对象）；在所有满足条件的圆中，取与你拾取点最近的那个。若没有符合的圆，则显示“Circle does not exist”。
- `TTT`（或{{ui:Draw}} › {{ui:More}} › {{ui:Circle: Tan, Tan, Tan}}）：三个对象；取与三者都相切、且与你拾取点最近的圆（三条直线可得到内切圆或外切圆，取决于你拾取的位置）。

### ARC

别名：`A`。

- `Specify start point of arc [Center]`、`Specify second point of arc`、`Specify end point of arc`：通过三点的圆弧。
- `C`：`Specify center point of arc`、`Specify start point of arc`、`Specify end point of arc`。圆弧从起点到终点按逆时针方向延伸。

### RECTANG

别名：`REC`、`RECTANGLE`。一个闭合的多段线。

- `Specify first corner point [Fill/3Point]`、`Specify other corner point`。第二个角点可输入 `@width,height`。
- `F`（Fill）：None、Solid、Hatch、Brick 或 Timber。矩形会以该填充作为其自身的填充（{{cmd:SHAPEFILL}}），并在一个撤销步骤中完成。
- `3P`（3Point）：第一个角点，然后是第二个点（它给出第一条边的长度和角度），再然后是另一侧上的一个点（它给出宽度）。矩形可以是任意角度。对于墙体，同样的选择位于 {{cmd:WALLRECT}} 上（它运行 {{cmd:WALLROT}}）。

### POLYGON

别名：`POL`。一个正多边形，以闭合的多段线表示。

- `Enter number of sides <4>`（3 至 1024）
- `Specify center of polygon`
- `Enter an option [Inscribed in circle/Circumscribed about circle] <I>`
- `Specify radius of circle`：单击或输入一个点；其距离设定大小，其方向决定多边形的旋转。

### ELLIPSE

别名：`EL`。

- `Specify axis endpoint of ellipse [Center]`、`Specify other endpoint of axis`、`Specify distance to other axis`
- `C`：`Specify center of ellipse`、`Specify endpoint of axis`，然后是到另一轴的距离。
- `I`（`Isocircle`，仅在 {{cmd:ISODRAFT}} 开启时）：圆心，然后是半径或 `Diameter`：即圆在当前等轴测平面上所显示的椭圆。

### HATCH

别名：`H`、`BH`、`BHATCH`；或工具栏中的{{ui:Hatch}}。首先显示当前的图案、比例和角度。

- `Pick internal point [Select objects/Pattern/SCale/Angle]`，重复出现（一旦有了区域，可用 `Undo`）：每次单击都会添加围绕该点的闭合区域，其中的闭合图形作为孤岛。Enter 会将所有区域制作成一个填充。
- `S`：`Select closed objects`（闭合的多段线、圆、闭合的椭圆）。
- `P`：`Enter a pattern name, SOLID, or ? for the list <current>`。`SC`：`Specify pattern scale`。`A`：`Specify pattern angle`。
- `G`（Gradient）：填充改为渐变而非图案。其提问参见 {{cmd:GRADIENT}}。
- `RS`（RealSize）：实际尺寸的砖或木材。砖会询问砌法（Stretcher、English、Flemish、Stack）、砖长，以及包含一条灰缝的砖高，还有灰缝宽度；木材则询问间隙、木板、间隙、木板的尺寸（例如 `20, 50, 20, 100`）。这些尺寸以图形单位计，而不是比例。初始尺寸（225 x 75 配 10 的灰缝，以及 20、50、20、100）并非经过核实的标准：请输入你自己的尺寸。`Off` 则回到图案。

参见[填充和填充区域](topic:hatch)。{{cmd:HATCHLIB}} 显示所有图案。

### GRADIENT

别名：`GD`。用一种或两种颜色的渐变填充一个区域。它先询问渐变设置，然后像 {{cmd:HATCH}} 一样继续（`Pick internal point`，闭合对象使用 `S`，按{{key:Enter}}完成）。

- `Enter a gradient option [Type/One color/TWo colors/Angle/Centered/eXit] <X>`，重复出现；每次都会打印当前的渐变。
- `T`：`LINEAR`、`CYLINDER`、`SPHERICAL`、`HEMISPHERICAL`、`CURVED`，或其中之一的反向（`INVCYLINDER`、`INVSPHERICAL`、`INVHEMISPHERICAL`、`INVCURVED`）。输入前几个字母即可。
- `O`：一种颜色，然后是其色调，范围 0 至 1（0 将其变为黑色，0.5 为颜色本身，1 则变为白色）。`TW`：第一种和第二种颜色。颜色可以是 1 至 255 之间的数字、三个数字如 `255,128,0`，或 `#rrggbb`。
- `A`：渐变延伸的角度。`C`：居中为 Yes 或 No（No 会将渐变的中心移到一侧）。
- 它会拒绝不认识的颜色或类型，以及 0 至 1 范围之外的色调。

之后可用 {{cmd:HATCHEDIT}} 的 `G` 以及特性中的 Gradient 更改渐变，或将任何填充变为渐变。渐变会在屏幕上绘制并可打印。DWG 和 DXF 2004 及更高版本会将其保留为真正的渐变填充；DXF 2000 和 DWG 2000 为 CadCraft 保留它，其他程序则会看到第一种颜色的实心填充。

### HATCHLIB

别名：`HPAL`、`HATCHPALETTE`；或绘图的“更多”菜单中的{{ui:Hatch library}}。打开填充库：每种图案都有一张小图片。列表包括内置图案、以实际尺寸显示的砖（stretcher、English、Flemish、stack）和木材、来自 `.pat` 文件的图案、你自己的图案（保存在此浏览器中），以及打开的图形所携带的图案。该列表可以过滤。

- 选择一种图案：{{ui:Use for new hatches}}使 {{cmd:HATCH}} 以它绘制；{{ui:Apply to selected}}则将所选的填充改为该图案。
- 砖和木材会以字段显示其尺寸（长度、高度和灰缝；或间隙和木板列表）。它们只是初始尺寸，并非经过核实的标准：请更改它们。
- {{ui:Load .pat file}}会添加一个文件中的图案。{{ui:Export .pat}}会将所选图案保存为 `.pat` 文件。
- {{ui:Edit a copy}}会打开图案编辑器：每个平行线族一行（角度、原点 x 和 y、沿线偏移、横向间距、虚线），并附有实时图片。无效的行会以红色标记；横向间距不能为 0。{{ui:Save to my patterns}}会将其保存在此浏览器中。{{ui:Add to this drawing}}会使 HATCH 使用它，并将其赋予所选的填充。图形文件通过使用它的填充保留图案，因此没有任何填充使用的图案不会出现在文件中。

### SHAPEFILL

别名：`SFILL`；或绘图的“更多”菜单中的{{ui:Fill a shape}}。为闭合的图形（闭合的多段线、矩形、圆、椭圆）赋予其自身的填充。使用当前选择，或拾取图形；然后输入 `Fill [None/Solid/Hatch/Brick/Timber]`。

- 填充是链接到该图形的填充。单击该图形时，其填充会随之被选中。移动、旋转、缩放或拉伸该图形，填充也会随之移动；删除该图形，填充也会被删除。删除填充则会一并删除该图形。
- `None` 会移除填充并保留图形。{{ui:Properties}}中有一个 Fill 部分提供相同的选择，并且对于砖和木材，还提供其尺寸。
- 保存的文件会保留多段线和链接的填充；在其他地方打开它无需任何新操作。被 {{cmd:TRIM}} 剪开的图形不能再持有填充：该填充会保留为普通填充，命令行会说明链接已结束。
- {{cmd:RECTANG}} 和 {{cmd:PLINE}} 都有 Fill 选项，可在绘制时完成同样的操作。

### MODELBG

别名：`MBG`。设置模型空间中绘图区域的颜色：`Theme`（跟随页面主题，默认）、`White`、`Grey`、`Black` 或 `Custom`（输入 `#rrggbb` 或颜色词）。十字光标、选择与窗交颜色以及捕捉标记，会在所选背景上不明显的地方改变颜色。图纸保留主题。该选择保存在此浏览器中，而不在图形中；设置中也有相同的选项。

### ORIGINMARK

别名：`OMK`。`ON` 或 `OFF`：在图形的原点（世界坐标系的 0,0 点）上绘制一个带十字的小圆。默认关闭。它保存在此浏览器中；设置中也有相同的开关。角落的坐标轴图标是独立的，它显示坐标轴的方向，而不是原点。

### FILL、FILLMODE

{{cmd:FILL}} 会询问 `Enter mode [ON/OFF]`（按 Enter 保持当前设置）；{{cmd:FILLMODE}} 相同，只是以数字表示，1 为开，0 为关。填充关闭时，实心和渐变填充、实体以及轨迹会以其轮廓显示，而带有宽度的多段线则显示为其边缘，因此可以看到重填充下方的线条，并且检查打印会用更少的墨。它改变的是图形的显示、拾取和打印方式，而不是对象本身：图案填充、文字背景和遮罩保持不变。拾取也随之变化：填充关闭时，在实心填充内部单击不会拾取任何东西，而单击其轮廓则会拾取它。这是一个撤销步骤；图形会立即重绘。该设置随图形保存（文件中的 FILLMODE），适用于 DWG、DXF 2000 和 DXF R12。它位于“视图”下的“更多”中。不需要 {{cmd:REGEN}}。

### HATCHGENERATEBOUNDARY

别名：`HGB`。从失去边界的填充重新制作边界。`Select hatches`（或先选择它们），然后是 `Link each hatch to its new boundary, so the hatch follows it? [Yes/No] <Yes>`。

- 填充的每个环都会成为填充所在图层上的一个闭合多段线；新的多段线保持选中。弯曲的边缘会以填充所保留的短直线段形式返回。
- 选择 Yes 时，填充会跟随其新边界，与用 {{cmd:HATCH}} 制作的填充相同。这是一个撤销步骤。
- 若没有选中任何填充，它会说明这一点。

### POINT

别名：`PO`；或{{ui:Draw}} › {{ui:More}} › {{ui:Point}}。点对象，每次单击一个，直到按 Enter。

- `Specify a point`

### XLINE

别名：`XL`；或{{ui:Draw}} › {{ui:More}} › {{ui:Construction line}}。构造线，两端无限延伸。参见[构造线和射线](topic:construction-lines)。

- `Specify a point [Hor/Ver/Ang/Bisect/Offset]`，然后对每条线输入 `Specify through point`，直到按 Enter。
- `A`：`Enter angle of construction line [Reference] <0>`；`R` 会先询问 `Select a line object`。
- `B`：`Specify angle vertex point`、`Specify angle start point`，然后对每条线输入 `Specify angle end point`。
- `O`：`Specify offset distance [Through] <Through>`，然后对每条线依次输入 `Select a line object` 和 `Specify side to offset`（或 `Specify through point`）。

### RAY

没有别名；或{{ui:Draw}} › {{ui:More}} › {{ui:Ray}}。`Specify start point`，然后对每条射线输入 `Specify through point`，直到按 Enter。

### TEXT

别名：`DT`、`DTEXT`；或工具栏中的{{ui:Text}}。单行文字；每一行都是独立的对象。

- `Specify start point of text [Justify]`
- `J`：`Enter an option [Left/Center/Right/Middle/TL/MC] <L>`，然后是 `Specify insertion point of text`
- `Specify height <current text height>`
- `Specify rotation angle of text <0>`
- `Enter text`，重复出现：每按一次 Enter 即在下方开始下一行。在空行上按 Enter 则结束。此处{{key:Space}}会输入一个空格。

### DIVIDE

别名：`DIV`。{{cmd:DIVIDE}} 会在直线、圆弧、圆、多段线、样条曲线或椭圆上放置标记，将其分为相等的几段。拾取对象，然后给出段数（2 至 32767）。开放对象获得的标记比段数少一个；闭合对象则在其起点也会有一个标记。对象本身不会被切断。标记是点；`Block` 则改为询问本图形中的一个块，以及它是否需要转动以跟随对象。沿样条曲线和椭圆的长度是沿短弦测量的。它会拒绝文字、填充以及其他没有长度的对象。

### MEASURE

别名：`ME`。{{cmd:MEASURE}} 会沿直线、圆弧、圆、多段线、样条曲线或椭圆每隔给定长度放置一个标记，从离你拾取点最近的一端开始计数（闭合对象则从其起点开始）。长度可以通过输入或两点给定。开放对象的远端不会有标记。`Block` 会在每个标记处放置一个块，而不是点。若长度为 0、长度大于对象，或会产生超过 32767 个标记，它都会拒绝。

### BOUNDARY

别名：`BO`、`BPOLY`。{{cmd:BOUNDARY}} 围绕你拾取的点所在的区域制作一个闭合多段线，边界由屏幕上限定它的任何直线、圆弧、圆、多段线和曲线构成。位于圆弧或圆上的部分会以圆弧段返回；椭圆和样条曲线的部分则以短直线段返回。当 `Islands` 开启（起始设置）时，其中每个闭合区域也会获得自己的多段线。继续拾取点；Enter 结束。限定该区域的对象保持不变。如果没有闭合区域包含该点，它会说明这一点。

### BLEND

{{cmd:BLEND}} 会在两条开放曲线的端点之间绘制一条样条曲线。在靠近要连接的端点处拾取每条曲线。`CONtinuity` 可选择 `Tangent`（样条沿两条曲线离开和到达）或 `Smooth`（它还会顺着两条曲线在端点处的弯曲方式弯曲）；该选择在本次会话中保留。两条曲线都不会被更改。它会拒绝闭合对象，以及两端已经相接的情况。

### REGION

别名：`REG`。{{cmd:REGION}} 将闭合对象变为面域：可以连接、剪切和测量的平面区域。选择圆、闭合的多段线、闭合的椭圆或闭合的样条曲线，或者首尾相连从而闭合成环的直线、圆弧和开放多段线；每个环会成为一个面域，并取代它所来自的对象。圆弧仍保持为圆弧；椭圆和样条曲线则变为短直线段。未闭合且不构成环的内容保持不变，并会说明数量。在图形中，面域是一个或多个保持在一起的闭合多段线，作为一个未命名的编组，因此单击会选中整个面域，而副本则是其自身的面域；打开该文件的其他程序看到的则是闭合的多段线。

当图形中有面域时，二维选项卡上的 {{cmd:UNION}}、{{cmd:SUBTRACT}} 和 {{cmd:INTERSECT}} 作用于面域：`UNION` 将所选面域合并为一个（彼此分离的面域会成为一个具有多个外轮廓的面域）；`SUBTRACT` 先询问要从中减去的面域，然后询问要去除的面域（孔洞仍属于该面域）；`INTERSECT` 保留它们共有的区域。每个命令都会说明结果的面积，并且是一个撤销步骤。如果结果为空或没有共有部分，它们会拒绝。在三维选项卡上，以及在没有面域的图形中，同样的命令与之前一样作用于实体。

## 修改

### MTEXT

别名：`MT`、`T`；或工具栏中的{{ui:Paragraph}}。段落文字，按宽度自动换行，就地输入。

- `Specify first corner`
- `Specify opposite corner [Height/Justify/Line spacing/Rotation/Width]`：两个角点之间的宽度即为文字换行的位置。`H` 会询问 `Specify height`，`J` 为 `Enter justification [TL/TC/TR/ML/MC/MR/BL/BC/BR] <TL>`，`L` 为 `Enter line spacing factor (0.25 to 4)`，`R` 为 `Specify rotation angle`，`W` 为 `Specify width (0 for no wrapping)` 并跳过第二个角点。
- 然后图形上会打开一个框：输入内容，按{{key:Enter}}开始新段落，按{{key:Mod+Enter}}或在框外单击以完成，按{{key:Esc}}取消。其栏可设置高度、行距、宽度和对正方式。参见[添加文字和标签](topic:text#write-a-note-that-wraps)。

### TEXTEDIT

别名：`ED`、`DDEDIT`；或双击文字。`Select a text to edit`，重复出现，直到按{{key:Enter}}：每段文字都在同一个框中打开。如果是在选中的文字或双击的文字上启动，则只编辑该段文字然后结束。

### ERASE

别名：`E`、`DELETE`；或在选中对象后按{{key:Delete}}。

- `Select objects`（如果对象已被选中，则跳过）

### MOVE

别名：`M`。

- `Select objects`
- `Specify base point [Displacement]`，`Specify second point`
- `D`：`Specify displacement`，以 `dx,dy` 的形式输入。
- 在 `Specify second point` 处输入一个距离（例如 `500`），即可沿指针所在方向移动该距离。移动墙体时，预览会显示到与被移动墙平行的最近墙体之间的净距离。

### COPY

别名：`CO`、`CP`。按你给出的点的数目复制任意次。

在第二点提示处的 `Array` 会一次性制作一行：给出项目数（原件计为一个），然后是第一个副本所在的点；其余副本以相同间距跟随。`Fit` 则使该点成为最后一个副本的位置，其余副本平均分布在两者之间。

- `Select objects`
- `Specify base point [Displacement]`
- `Specify second point [Undo]`，重复出现直到按 Enter。`U` 撤回最后一个副本。

### ROTATE

别名：`RO`。

- `Select objects`，`Specify base point`
- `Specify rotation angle <last angle>`：以度为单位，逆时针为正；或单击一个点以朝其旋转。

### SCALE

别名：`SC`。

- `Select objects`，`Specify base point`
- `Specify scale factor`：输入例如 `0.5` 或 `2` 之类的系数。单击的点则以其到基点的距离作为系数。

### MIRROR

别名：`MI`。

- `Select objects`
- `Specify first point of mirror line`，`Specify second point of mirror line`
- `Erase source objects? [Yes/No] <N>`

### ALIGN

别名：`AL`；或{{ui:Modify}} › {{ui:More}} › {{ui:Align}}。

- `Select objects`
- `Specify first source point`，`Specify first destination point`
- `Specify second source point (Enter to continue)`，`Specify second destination point`
- `Specify third source point (Enter to continue)`，`Specify third destination point`
- 有两对点时：`Scale objects based on alignment points? [Yes/No] <N>`

参见[对齐对象](topic:modify-objects#align-objects)。

### ALIGNTO

- `Select objects`（或已有的选择），`Align [Left/Center/Right/Top/Middle/Bottom] <Left>`，`To [Selection/First/Last/Point] <Selection>`；`P` 会询问该点。选择保持不变。

### DISTRIBUTE

- `Select objects`（至少三个），`Distribute [Horizontally/Vertically] <Horizontally>`，`Space evenly [Centers/Gaps] <Gaps>`。最外侧的两个保持不动；选择保持不变。

### ALIGNPANEL

别名：`ALP`；或{{ui:Modify}} › {{ui:More}} › {{ui:Align and distribute}}。打开一个面板，通过单击来运行 ALIGNTO 和 DISTRIBUTE。

### LASER

别名：`LASERCUT`；或{{ui:View}} › {{ui:More}} › {{ui:Laser…}}。在图形上方打开激光面板：每个图层的作用（切割、刻痕、雕刻、填充、图片）、预览、可保存的 GRBL G 代码，以及通过 Web Serial 描框和发送。参见[将图形发送到激光器](topic:laser-cutting)。

### STRETCH

别名：`S`；或{{ui:Stretch}}。`Select objects to stretch`：拖出窗交（或输入 `C`，或输入 `CP` 作为窗交多边形）以框住要移动的端点。`Specify base point [Displacement]`，`Specify second point`。位于窗口内的点会移动：直线端点、多段线顶点（圆弧段保持其高度）、标注点；当圆心或插入点位于其内时，圆、椭圆、文字、点和块则整体移动。在命令之前所做的选择会保留产生它的窗交（以及套索），因此它们会以相同的方式拉伸。没有窗口时，对象整体移动。

### ARRAY、ARRAYRECT、ARRAYPOLAR

别名：`AR`；或{{ui:Array}}。`Select objects`，然后是 `Enter array type [Rectangular/POlar] <Rectangular>`（仅 ARRAY）。

- 矩形阵列从 4 列 × 3 行开始，间距为对象尺寸的 1.5 倍，并以预览显示。`Enter an option [COUnt/Spacing/COLumns/Rows/eXit] <X>`：`COU` 询问列数和行数，`S` 询问列间距和行间距（负值则向左或向下），`COL` 和 `R` 各自处理一个方向。
- 极阵列会询问 `Specify center point of array`，并从 6 个项目开始、绕一周分布，且旋转。`Enter an option [Items/Fill angle/ROTate items/eXit] <X>`：`I` 为项目数，`F` 为填充角度（+ 为逆时针，− 为顺时针），`ROT` 为 Yes 或 No。
- {{key:Enter}}（eXit）会将副本制作为普通对象。这是一个撤销步骤。
- `AS`（ASsociative）可在普通副本与保持可编辑的阵列之间切换：一个对象，之后可用 {{cmd:ARRAYEDIT}} 通过其夹点或特性进行更改。该选择会被记住（{{cmd:ARRAYASSOCIATIVITY}}）；起始为普通副本。

### ARRAYPATH

沿曲线复制。`Select objects`，然后是 `Select path curve`：直线、圆弧、圆、椭圆、多段线或样条曲线（不能是被阵列的对象之一）。路径从离对象较近的那一端开始，第一个项目即为对象的当前位置。

- `Enter an option [Method/Items/SPacing/ALign/ASsociative/eXit] <X>`，附有预览。`M`：`Divide` 将项目沿整条路径均匀分布，`Measure` 则沿路径每隔一段距离放置一个。`I`：项目数（使用 Measure 时，0 表示尽可能多地放置；超过路径长度的数字会被限制为能容纳的数量）。`SP`：沿路径的项目间距（会切换为 Measure）。`AL`：Yes 使每个项目跟随路径转动，No 则使其保持直立。
- `AS` 同 {{cmd:ARRAY}}。开启时，阵列会保留其自身的路径形状副本：之后编辑路径曲线不会移动各项目。
- 它会拒绝不是曲线的路径，以及只有一个项目的情况。

### ARRAYEDIT

更改用 ASsociative 制作的阵列。`Select array`（或先选择它）。它会打印阵列当前的状态，然后持续询问直到按{{key:Enter}}：

- 矩形：`COL` 列数及其间距，`R` 行数及其间距，`A` 列延伸的角度。
- 极阵列：`I` 项目数，`F` 填充角度，`ROT` 旋转项目 Yes 或 No。
- 路径：`M` Divide 或 Measure，`I` 项目数，`SP` 间距，`AL` 与路径对齐。
- `S`（Source）会像块编辑器一样，单独打开阵列所重复的对象。在那里绘制和编辑；{{cmd:ARRAYCLOSE}} 会保存或放弃，所有项目随之跟随。
- `REP`（REPlace）：`Select replacement objects`，`Specify base point of the replacement objects`，然后单击要替换的项目，并按{{key:Enter}}。这些项目将改为显示替换对象；替换对象会离开图形并保存在阵列中。`RES`（RESet）则使每个项目再次显示源对象。
- 每次更改都是一个撤销步骤。它会拒绝普通副本、普通块参照，以及位于锁定图层上的阵列。

同样的数值也在特性的 Array 下；阵列还有夹点：其基点移动它，第二个项目处的夹点设置间距，最后一个项目之后的夹点设置数量（极阵列：第二个项目设置数量，最后一个项目设置填充角度）。{{cmd:EXPLODE}} 会将阵列还原为普通副本。

### ARRAYCLOSE

结束 {{cmd:ARRAYEDIT}} 的 Source：`Save the changes to the array's source objects? [Save/Discard] <Save>`。若没有打开任何阵列的源对象，它会说明这一点。{{cmd:BCLOSE}} 的作用相同。

### ARRAYASSOCIATIVITY

`Enter new value for ARRAYASSOCIATIVITY (1 = arrays stay editable, 0 = plain copies)`。设定 {{cmd:ARRAY}}、ARRAYRECT、ARRAYPOLAR 和 {{cmd:ARRAYPATH}} 的起始方式；它们的选项 `AS` 会更改同一设置。该设置在此浏览器中被记住。

### OFFSET

别名：`O`。直线、圆弧、圆和多段线。

当多段线向外偏移、其直线段在某个拐角处分开时，{{cmd:OFFSETGAPTYPE}} 决定如何封闭该缺口。

- `Specify offset distance [Through] <last distance, or Through>`
- `Select object to offset [Both sides: Off, Cap: None] [Both/Cap]`（使用 Through 时不提供）：`B` 开启或关闭 Both，`C` 选择端帽：`N`（None）、`F`（Flat）或 `R`（Round）。当 Both 开启时，不再有侧边提示：一次拾取即可同时在两侧制作副本，并先在指针下方显示。一条带有 Flat 或 Round 端帽的开放直线、圆弧或多段线，会变为一个闭合的多段线（槽或墙的轮廓；圆形端头为半圆）。选择 None 则得到两个副本。闭合多段线或圆会给出其内侧和外侧副本，且没有端帽。如果某一侧无法制作（距离大于半径或内部拐角），则会显示 `Cannot offset that far`，并且不会添加任何内容。每次拾取为一个撤销步骤；两项设置都在本次会话中保留。使用 Through 时不使用 Both，因为一个点已经给定了距离和侧边。尚未试用：样条曲线和椭圆（OFFSET 不接受它们）、带宽度的多段线，以及结果会自相交的紧密曲线。
- 不使用 Both 时：`Select object to offset`，然后是 `Specify point on side to offset`（使用 Through 时则为 `Specify through point`），重复出现直到按 Enter。

### OFFSETGAPTYPE

- `Offset corner gaps: 0 extend, 1 fillet, 2 chamfer`：{{cmd:OFFSET}} 如何封闭多段线外角处的缺口。`0` 将线段延伸至相交（起始设置），`1` 以围绕旧拐角的圆弧连接它们，`2` 则以直线切割连接。内角和圆弧段不受影响。在本次会话中保留。

### EXTRIM

{{cmd:EXTRIM}} 会修剪边界某一侧的所有内容。拾取切割边（直线、圆弧、圆、多段线、椭圆、样条曲线或构造线），然后拾取要清除一侧的一点：与该边界相交的每条直线、圆弧、圆、多段线和构造线都会失去位于该侧的部分，从边界处开始。在选择侧边时，将被删除的部分会跟随指针。对于闭合边界，两侧即为内侧和外侧。仅仅与边界相接的对象，以及与之交叉的文字、填充、样条曲线和椭圆，都保持不变。这是一个撤销步骤。

### TRIMEXTENDMODE

- `Enter new value for TRIMEXTENDMODE (1 Quick, 0 Standard)`：{{cmd:TRIM}} 和 {{cmd:EXTEND}} 的起始方式。`1` Quick：每个对象都是切割边或边界。`0` Standard：会先询问边界。在 LISP 中也可用 `(setvar "TRIMEXTENDMODE" 0)`。

### TRIM

别名：`TR`。首先打印 `Current settings: Quick mode (TRIMEXTENDMODE 1), edges: No extend, dragging draws a path`。在 Quick 模式下，每个可见对象都是切割边，而未被任何对象穿过的对象会被删除；在 Standard 模式下，它先询问 `Select cutting edges (Enter = every object)`，并且只在这些边处切割。

- `Select object to trim or shift-select to extend [cuTting edges/Fence/Crossing/mOde/Edge/eRase/Undo]`，重复出现：单击要删除的部分（指针停留在其上时它会显示为灰色虚线），拖动一条穿过多个部分的路径（全部在一步中完成），或单击两个空白点以在其间设置一条栅栏。{{key:Shift}} 则改为延伸。`T` 选择切割边（Standard 模式），`F` 询问栅栏点，`C` 为两个窗口角点（部分位于其内的部分也会被删除），`O` 询问 `Enter a trim mode option [Quick/Standard]`，`E` 询问 `Enter an implied edge extension mode [Extend/No extend]`（EDGEMODE），`R` 删除你选择的对象，`U` 撤销最后一次拾取或拖动。Enter 结束。参见[修剪和延伸](topic:trim-and-extend)。

- 单击填充会切割该填充：切割边将填充区域分开，你单击的那一块被移除（原处不会留下绘制的轮廓）。填充会保留其图案或渐变；之后，若一个已链接到其边界的填充不再填充该边界，它便不再链接。若该处切割边没有分割填充、单击位于填充之外，或没有任何部分会保留（请改用 {{cmd:ERASE}}），它都会说明这一点。拖动的路径或栅栏不会切割填充。

### EXTEND

别名：`EX`。与 TRIM 方向相反：`Select object to extend or shift-select to trim [Boundary edges/Fence/Crossing/mOde/Edge/Undo]`。单击会将离它最近的一端延长至下一个边界；拖动的路径或栅栏会延长它所穿过的每个对象；{{key:Shift}} 则为修剪。`B` 选择边界（Standard 模式）。Mode 和 Edge 与 TRIM 共用。

### LINKVIEWS

别名：`SYNCVIEWS`；或{{ui:View}} › {{ui:More}} › {{ui:Link the panes' views}}，或图形标签页上的链接图标。`Link the panes' views [ON/OFF]`（Enter 切换为另一状态）：开启时，活动窗格中的平移或缩放会移动每个显示同类空间的窗格。参见[分割屏幕](topic:split-screen)。

### OPENIN3D

没有别名；或{{ui:View}} › {{ui:More}} › {{ui:Open in ModelCraft}}，由三维建模应用接收移交的图形。它会在新标签页中以 DWG 形式在那里打开（不会上传任何内容）。若浏览器阻止该标签页，它会说明这一点。

### LASSOMODE

`Enter new value for LASSOMODE (1 = lasso, 0 = rectangle)`：在空白处按下并拖动时绘制的内容。与设置 › CadCraft › 拖动以选择 相同。参见[套索选择](topic:lasso-selection)。

### FILLET

别名：`F`。直线、圆弧、圆和多段线。首先打印 `Current settings: Mode = TRIM, Radius = 0`。

- `Select first object [Undo/Polyline/Radius/Trim/Multiple]`
  - `R` 会询问 `Specify fillet radius <last>`。`T` 会询问 `Enter Trim mode option [Trim/No trim]`：选择 No trim 时，对象保持不变，只添加圆弧。
  - `M` 使命令继续为更多拐角服务，直到按{{key:Enter}}；`U` 则在不离开命令的情况下撤回最后一个拐角。
  - `P` 会询问 `Select 2D polyline [Radius]`，并对两条直线段相交的每个拐角进行圆角处理。它已有的圆角会被新半径取代；半径为 0 则将其去除。边长不足以容纳半径的拐角会被保留并计数。
- `Select second object or shift-select to apply corner [Radius]`。单击时按住{{key:Shift}}，无论半径为多少，都会得到尖角。

在你想保留的那部分上单击每个对象。两条不相交的直线会被延长。两条平行线之间会在跨越间隙处得到一个半圆，位于第一条线上离你单击点最近的那一端。圆永远不会被切断。同一多段线中相邻的两段会在多段线内部得到圆弧；多段线与另一对象的组合，则要求切割恰好落在多段线的第一段或最后一段上。

### CHAMFER

别名：`CHA`。直线以及多段线的直线段。首先打印当前的距离（或长度和角度）。

- `Select first line [Undo/Polyline/Distance/Angle/Trim/mEthod/Multiple]`
  - `D` 会询问 `Specify first chamfer distance <last>` 和 `Specify second chamfer distance <the first>`：第一个距离从你拾取的第一条线上切去，第二个距离从另一条线上切去。
  - `A` 会询问 `Specify chamfer length on the first line` 和 `Specify chamfer angle from the first line`。
  - `E`（mEthod）选择下一次倒角使用两者中的哪一种。`T`、`M`、`U` 和 `P` 的作用与 {{cmd:FILLET}} 相同。
- `Select second line or shift-select to apply corner [Distance/Angle/mEthod]`。{{key:Shift}}+单击可得到尖角。

若距离长于该线，则会被拒绝（`Distance is too large.`）。

### BREAK 和 BREAKATPOINT

别名：`BR`。`Select object`（你单击的位置即为第一点），`Specify second break point [First point]`；`F` 会询问 `Specify first break point` 和 `Specify second break point`。两点之间的部分会被去除；对于圆，则是从第一点开始逆时针的部分。BREAKATPOINT 会询问 `Specify break point`，并在该点将对象一分为二（圆除外）。

### LENGTHEN

别名：`LEN`。`Select an object to measure [DElta/Percent/Total/DYnamic]`：拾取一个对象会打印 `Current length`（圆弧还会打印其包含角），并以当前长度为默认值询问 `Enter new total length`：输入数字即立即设定（离拾取点较近的那一端移动），按{{key:Enter}}则保持不变。`DE` 会询问 `Enter delta length (negative shortens) [Angle]`，`P` 询问 `Enter percentage length`，`T` 询问 `Specify total length [Angle]`，`DY` 则为拖动。然后是 `Select an object to change, <mode and amount> [Undo/DElta/Percent/Total/DYnamic]`，重复出现：离单击点较近的那一端移动；输入一个模式字母即可更改模式。第一次时，在第一个提示处按{{key:Enter}}会询问总长度，而不是使用记住的值。适用于直线、圆弧和开放多段线。

### JOIN

别名：`J`。`Select objects to join`。首尾相接的直线、圆弧和开放多段线会变为多段线（当链条闭合时则为闭合的多段线）；位于同一条直线上的直线会变为一条直线；同一圆上的圆弧会变为一段圆弧或圆。历史记录会说明有多少对象被连接，以及有多少没有被连接。

### MATCHPROP

别名：`MA`、`PAINTER`。`Select source object`，然后是 `Select destination objects [Settings]`，以及{{key:Enter}}。复制图层和颜色；在同类对象之间，还复制文字高度和宽度、标注尺寸或填充图案。`S` 会询问 `Turn a property on or off [Color/LAyer/Text/Dimension/Hatch]`，重复出现直到按{{key:Enter}}；该选择在本次会话中被记住。

### EXPLODE

别名：`X`。多段线变为直线和圆弧，块参照变为其对象，标注变为直线、箭头和文字。仍可编辑的阵列（{{cmd:ARRAYEDIT}}）会变为其对象的普通副本。

- `Select objects`

### GROUP

别名：`G`。{{cmd:GROUP}} 为所选对象赋予一个它们共有的名称。选择对象，然后输入名称（不含空格；`?` 列出编组；按 Enter 则制作未命名的编组），并且对于已命名的编组，可选输入描述。此后，单击其中任一对象，或一个会框住其中一个对象的窗口，都会选中它们全部，因此它们会一起移动、复制和删除；每个对象仍然是独立的对象。一个对象可以属于多个编组。整个编组的副本会成为一个新的未命名编组；单独复制其中一个成员则会加入该编组。编组属于其制作时所在的空间（模型或图纸）。以 DWG 或 DXF 保存并在 CadCraft 中重新打开该文件时，编组会被保留；DXF 2000 文件也会将它们作为编组对象供其他程序使用，并且打开 DXF 或 DWG 时会读取其他程序制作的编组。

### UNGROUP

{{cmd:UNGROUP}} 会拆散编组：选择编组中的对象（它们所属的每个编组都会被拆散），或输入 `Name` 并给出编组的名称。对象保留在图形中。一个撤销步骤即可恢复编组。

### GROUPEDIT

{{cmd:GROUPEDIT}} 更改一个编组。拾取其中的一个对象，或输入 `Name` 和其名称；已经被选中的编组会按其当前状态使用。然后：`Add` 添加对象（逐个拾取，而非按编组拾取），`Remove` 移除对象，`REName` 重命名编组，更改其 `Description`，或设置 `Selectable`（单击其中一个对象时是否选中整个编组）。`eXit` 或 Enter 结束。没有任何对象的编组将被删除。

### PICKSTYLE

- `Group selection: 0 a click selects one object, 1 its whole group`：当设为 `1`（起始设置）时，单击或窗口框住编组中的对象会选中其整个编组；设为 `0` 则为单个对象，因此你可以编辑其中一个成员。在本次会话中保留。

## 剪贴板

CadCraft 自己的剪贴板：它在一个图形内、图形之间以及此浏览器中的 CadCraft 标签页之间工作。参见[复制、粘贴和副本](topic:copy-paste)。

### COPYCLIP

{{key:Mod+C}}，或{{ui:Edit}}组中的{{ui:Copy}}。将对象连同其使用的块和图层复制到剪贴板。对象保持选中。

- `Select objects to copy`（如果对象已被选中，则跳过）

### CUTCLIP

{{key:Mod+X}}，或{{ui:More}}菜单中的{{ui:Cut}}。将对象复制到剪贴板，然后删除它们（一个撤销步骤）。

- `Select objects to cut`（如果对象已被选中，则跳过）

### COPYBASE

将对象复制到剪贴板，并附带你拾取的一个基点；粘贴时该点即被放置。

- `Specify base point`
- `Select objects to copy`

### PASTECLIP

{{key:Mod+V}}，或{{ui:Edit}}组中的{{ui:Paste}}。副本跟随光标，从其范围的左下角（或中心，或 `COPYBASE` 的点；参见 [CadCraft 设置](topic:settings)）悬挂。

- `Specify insertion point`

粘贴的对象会被选中。如果图形中已有同名的块，则保留本图形中的定义。

当在 MarkupCraft 中复制的区域比 CadCraft 最后复制的内容更新（且不超过 6 小时）时，{{key:Mod+V}} 和 `PASTECLIP` 会改为粘贴该区域：参见 `PASTEAREA`。

### PASTEAREA

别名：`PAREA`。{{ui:More}}菜单中的{{ui:Paste a copied area}}。将在 MarkupCraft 中用{{ui:Copy area}}复制的区域，以其实际尺寸作为图片粘贴。参见[图形中的图片](topic:pictures)。

- `Specify the lower-left corner of the copied area`
- `Scale its paper size by (100 for a 1:100 sheet; Points: two points on it and their true distance) [Points] <1>`（仅当图纸没有图形比例时）：输入一个数字，按{{key:Enter}}采用纸张尺寸，或输入 `P`，然后是 `First point on the pasted area`、`Second point on the pasted area`，以及它们的实际距离。

### PASTEORIG

{{key:Mod+Shift+V}}，或{{ui:More}}菜单中的{{ui:Paste in place}}。在对象复制时所在的坐标处粘贴。不会询问任何内容。

### DUPLICATE

别名：`DUP`。{{key:Mod+D}}，或{{ui:More}}菜单中的{{ui:Duplicate and move}}。对象的副本会从其当前位置开始随指针移动；{{key:Esc}}则什么也不留。不使用剪贴板。

- `Select objects to duplicate`（如果对象已被选中，则跳过）
- `Specify where the copy goes (Esc leaves nothing)`：单击，输入一个点，输入 `@dx,dy`（相对于指针原来的位置），或输入一个朝向光标的距离。

### SELECT

询问 `Select objects`（附有下列所有选项），并使你所选择的内容保持选中，供下一个命令使用，或之后通过 `P` 再次使用。

### QSELECT

别名：`QS`。在浏览器中，即{{ui:Quick select}}对话框（参见[选择对象](topic:select-objects#select-by-a-rule-quick-select)）。没有对话框时，命令行会询问 `Enter object type`、`Enter property`、`Enter operator [=/<>/>/</*/Select all] <=>` 和 `Enter value`。匹配的对象会成为选择集。

### SELECTSIMILAR

别名：`SIM`。`Select objects [SEttings]`（或当前选择）：选中所有同类型、位于同一图层、颜色相同的对象（以及块名和填充图案）。`SE` 会询问 `Turn a property on or off [LAyer/COlor/NAme/PAttern/HEight]`，重复出现直到按{{key:Enter}}。

### SELLINE、SELCRV、SELARC、SELCIRCLE、SELPOLY、SELHATCH、SELBLOCK、SELPOINT、SELDIM、SELTEXT、SELCOLOR、SELLAYER、SELDUP、SELALL、SELNONE、SELINVERT、SELLAST、SELPREV

只需一个词，无需对话框：每个命令都会将你可以编辑的该类对象全部添加到当前选择集中，并打印添加了多少个、选中了多少个（“4 added, 4 selected.”）。位于锁定、冻结或关闭图层上的对象会被排除。{{cmd:SELLINE}} 选择直线；{{cmd:SELCRV}} 选择圆弧、圆、椭圆、多段线和样条曲线；{{cmd:SELARC}}、{{cmd:SELCIRCLE}}、{{cmd:SELPOLY}}、{{cmd:SELHATCH}}、{{cmd:SELBLOCK}}、{{cmd:SELPOINT}}、{{cmd:SELDIM}} 和 {{cmd:SELTEXT}} 各选择一种类型。{{cmd:SELCOLOR}} 会询问颜色（数字、`#rrggbb` 或 `BYLAYER`），或询问单击某个对象，并选中以该颜色绘制的所有对象，包括从图层取得颜色的对象。{{cmd:SELLAYER}} 询问图层名称，或单击该图层上的一个对象。{{cmd:SELDUP}} 会选中绘制了两次或更多次的对象的多余副本（即 {{cmd:OVERKILL}} 会删除的那些），而不是每组中的第一个。{{cmd:SELALL}} 添加全部内容；{{cmd:SELNONE}} 清除选择；{{cmd:SELINVERT}} 选中当前未被选中的内容；{{cmd:SELLAST}} 添加最后绘制的对象；{{cmd:SELPREV}} 添加上一个选择集中的对象。

命令之后选择集仍然保留，因此下一个命令会作用于它：`SELLAYER`、`WALLS`，然后 `ERASE`。由于每个都只是一个词，它们可以直接输入、放入脚本或工具栏宏中，并且出现在“编辑”之下。重复同一个词则不会添加任何新内容。

### FIND

没有别名；或{{ui:Edit}} › {{ui:More}} › {{ui:Find and replace}}。在浏览器中，即{{ui:Find and replace}}对话框（参见[添加文字和标签](topic:text#find-and-replace-words)）。没有对话框时：`Enter text to find`，然后是 `Enter replacement text (Enter: select what is found)`。它会在文字、属性值和标注文字中查找，范围为打开的标签页或选择集。

### SELECTALL 和 DESELECT

`SELECTALL`（别名 `AI_SELALL`，{{key:Mod+A}}）会选中打开的标签页上你可以编辑的每个对象。`DESELECT`（别名 `AI_DESELECT`、`SELECTNONE`；或{{key:Esc}}）则清除选择。

## 标注

### DIMLINEAR

别名：`DLI`、`DIMLIN`。水平或竖直距离。

- `Specify first extension line origin [Select object]`（Enter 或 `S`：`Select object to dimension`，然后单击直线、圆弧、圆或多段线的线段）
- `Specify second extension line origin`
- `Specify dimension line location [Text/Horizontal/Vertical/Rotated]`。`T` 会询问文字（`<>` 为测得的值），`H` 和 `V` 固定方向，`R` 会询问 `Specify angle of dimension line <0>`。

### DIMALIGNED

别名：`DAL`、`DIMALI`。两点之间的实际距离。

- 原点与 {{cmd:DIMLINEAR}} 相同，然后是 `Specify dimension line location [Text]`。

### DIMANGULAR

别名：`DAN`、`DIMANG`。

- `Select arc, circle or line, or Enter for a vertex`
- 圆弧：其角度。圆：`Specify second angle endpoint`。直线：`Select second line`。Enter：`Specify angle vertex`、`Specify first angle endpoint`、`Specify second angle endpoint`。
- `Specify dimension line location [Text]`：在要测量的角内单击。

### DIMRADIUS 和 DIMDIAMETER

别名：`DRA`、`DIMRAD`；`DDI`、`DIMDIA`。

- `Select arc or circle`，然后是 `Specify dimension line location [Text]`。

### DIMCONTINUE

别名：`DCO`、`DIMCONT`。从上一个线性或对齐标注继续（或询问 `Select linear or aligned dimension`）。

- `Specify second extension line origin [Undo]`，重复出现直到按 Enter。

### DIMBASELINE

别名：`DBA`、`DIMBASE`。与 {{cmd:DIMCONTINUE}} 类似，但每个标注都从第一个原点开始，并且逐层向外堆叠。

### DIMORDINATE

别名：`DOR`、`DIMORD`。`Specify feature location`，然后是 `Specify leader endpoint [Xdatum/Ydatum/Text]`。在引线上写出该特征沿 X 或沿 Y 距 UCS 原点的距离：大致向上或向下的引线读作 X，横向的引线读作 Y；`Xdatum` 和 `Ydatum` 可固定其方向。请先用 {{cmd:UCS}} 设定原点（若没有设定，则为图形的 0,0）。夹点可移动特征、原点以及引线的末端，数值随之更新。它在 DWG 和 DXF 中保存为真正的坐标标注。它会拒绝把引线端点放在特征本身上。

### DIMARC

别名：`DAR`。`Select arc or polyline arc segment`，然后是 `Specify arc length dimension location [Text]`。沿圆弧（而非弦）测量，并在数值前写入圆弧符号。它会拒绝整圆、直线或直线多段线段。DWG 将其保留为弧长标注；DXF 则保留为带有长度作为文字的角度标注，而 CadCraft 再次打开时会将其识别为弧长标注。

### DIMJOGGED

别名：`DJO`、`JOG`。`Select arc or circle`，`Specify center location override`，`Specify jog location`。用于圆心很远或位于图纸之外的曲线的半径标注：标注线从你给出的点开始，而不是从圆心开始，中间带有一个折线，但仍写出真实的半径。DWG 将其保留为带折线的半径标注；DXF 则保留为半径标注，CadCraft 再次打开时会再次带折线。

### DIMJOGLINE

别名：`DJL`。`Select dimension to add jog [Remove]`，然后是 `Specify jog location (or press Enter)`。在线性或对齐标注的线上放置一个折线符号，表示该距离未按比例绘制；数值不会改变。`Remove` 会将其去除。它会拒绝其他类型的标注。

### QDIM

没有别名。`Select geometry to dimension`，然后是 `Specify dimension line position [Continuous/Staggered/Baseline/Ordinate/Radius/Diameter/datumPoint]`。一步即可标注多个对象：直线和多段线线段的端点、圆和圆弧的圆心、点以及块参照。位于对象上方或下方的位置测量的是水平方向，位于其侧面的位置则测量竖直方向。`Continuous` 将各点连成链，`Baseline` 全部从第一点测量，`Staggered` 从中间向外嵌套成对，`Ordinate` 给出每个点距基准的距离（`datumPoint` 可选择新的基准），`Radius` 和 `Diameter` 则为所拾取的每个圆和圆弧标注。模式会被记住。它制作的所有内容是一个撤销步骤。如果点少于两个，或者对于 Radius 和 Diameter 没有圆弧或圆，它会说明这一点。

### DIMBREAK

别名：`DBREAK`。`Select dimensions to add or remove breaks`，然后是 `Break where other objects cross [Auto/Manual/Remove] <Auto>`。`Auto` 会在其他对象穿过标注线和延伸线的每一处留出缺口，并在那些对象或标注移动时重新计算缺口。`Manual`（针对一个标注）会询问两点，并在其间留出缺口。`Remove` 会去除所有缺口。缺口为标注文字高度的 1.5 倍。

### DIMSPACE

没有别名。`Select base dimension`，`Select dimensions to space`，`Enter spacing value or Auto <Auto>`。移动平行的线性和对齐标注（或绕同一顶点的角度标注）的标注线，使它们以相同的距离分开，从基准标注开始计算，各自位于其所在的一侧。`0` 将它们与基准对齐；`Auto` 为基准标注文字高度的两倍。与基准不平行的标注保持不变。

### DIMINSPECT

没有别名。`Select dimensions`，`Inspection frame shape [Round/Angular/None/remove] <Round>`，`Enter label`，`Enter inspection rate <100%>`。在数值周围绘制一个框，其前方带有标签，后方带有检验率。`remove` 将其去除。公差文字与数值保持在一起。

### DIMOVERRIDE

别名：`DOV`、`DIMOVER`。`Enter dimension variable name to override or Clear`，`Enter new value for …`，重复直到按 Enter，然后是 `Select dimensions`。仅更改所选标注的这些设置；标注样式不会改变。可接受数字或开关类的变量（`DIMTXT`、`DIMASZ`、`DIMSCALE`、`DIMDEC`、`DIMSE1` …）。`Clear` 会使所选标注恢复为其样式。它会拒绝不是此类变量的名称，以及它无法接受的值。

### DIMREASSOCIATE

别名：`DRE`、`DIMREASSOC`。`Select dimensions`，然后对每个标注依次输入其延伸线原点（`Specify first extension line origin on an object`：捕捉到线的端点或中点、多段线拐角、圆心；按{{key:Enter}}则使该点保持自由），或对于半径、直径、折线半径或弧长标注，输入 `Select arc or circle`。之后标注会与这些对象相关联：当它们移动或改变尺寸时，标注会在同一撤销步骤中跟随并重新测量。手动移动已关联的点，或删除该对象，都会解除该关联。该关联以 CadCraft 自己的数据形式保存在 DWG 和 DXF 2000 中；其他程序看到的则是普通标注。

### DIMDISASSOCIATE

别名：`DDA`、`DIMDISASSOC`。`Select dimensions`。使它们与所关联的对象脱离关系；不会有任何东西移动。

### CENTERMARK

别名：`CM`、`DIMCENTER`、`DCE`。`Select circle or arc to add center mark`，重复直到按 Enter。在圆心处绘制一个十字，并绘制四条中心线延伸到曲线外稍远处（线型为 CENTER），它们是当前图层上的普通直线；大小根据当前标注设置的箭头尺寸和整体比例确定，并按 UCS 旋转。如果圆移动，它们不会跟随。

### CENTERLINE

别名：`CL`。`Select first line`，`Select second line`。在两条直线之间绘制一条位于其中间的直线（若它们相交，则沿其角平分线），比它们略长，线型为 CENTER。它是普通直线：不会跟随那两条线。

### DIMSCALE、DIMTXT、DIMASZ、DIMDEC、DIMGAP、DIMEXE、DIMEXO

没有别名。每个都会询问 `Enter new value for … <current>`，并为**新**标注设定该尺寸：总比例、文字高度、箭头尺寸、小数位数（最多 8 位）、文字周围的间隙、延伸线超出标注线的长度、离原点的偏移。参见[设置标注尺寸](topic:dimension-settings)。

### DIMFXL、DIMFXLON

没有别名。为**新**标注设定固定长度的延伸线。`DIMFXLON` 询问 `0`（关）或 `1`（开）；`DIMFXL` 询问长度，从标注线向对象方向计算。参见[标注设置](topic:dimension-settings)。

### DIMLUNIT

标注设置：仅影响新标注的格式（1 科学计数，2 小数，3 工程，4 建筑，5 分数）。

### DIMSTYLE 和 -DIMSTYLE

别名：`DST`、`DDIM`、`D`。标注样式管理器：{{ui:Set current}}、{{ui:New…}}、{{ui:Modify…}}、{{ui:Rename…}}、{{ui:Delete}}、{{ui:Compare…}}、{{ui:Apply to selected}}。命令行中的 `-DIMSTYLE`：`Dimension style [Restore/Save/Delete/Apply/Compare/reName/List]`。参见[设置标注尺寸](topic:dimension-settings#named-dimension-styles)。

### DIMEDIT 和 DIMTEDIT

`DIMEDIT`（`DED`）：`Dimension edit [Home/New/Rotate/Oblique] <Home>`，然后是标注（或已选中的标注）。New 会询问文字（`<>` = 测量值）；Rotate 会询问角度（0 则使文字恢复原位）；Oblique 则询问延伸线相对于 X 轴的角度（Enter = 无；仅适用于线性和对齐标注）。`DIMTEDIT`（`DIMTED`）：`Dimension text [Left/Right/Center/Home/Angle] <Center>`。参见[设置标注尺寸](topic:dimension-settings#change-dimension-text-and-extension-lines)。

### DIMTEXTUNIT

别名：`DTU`。`Units in the text of new dimensions [Drawing units/mm/cm/m/km]`，或在选中标注时为 `Units in the text of the selected dimensions`。以该单位写入测得的长度，单位标记位于其后（DIMLFAC 和 DIMPOST 后缀）；`D` 则回到图形单位。参见[以 mm、cm、m 或 km 表示的标注](topic:dimension-settings#dimensions-in-mm-cm-m-or-km)。

### REVCLOUD

别名：`RC`。打印 `Arc length: … Type: …`，然后是 `Specify first point [Arc length/Object/Rectangular/Polygonal/Freehand]`。Rectangular 会询问 `Specify opposite corner`；Polygonal 为 `Specify next point (Enter closes the cloud) [Undo]`；Freehand 会跟随指针直到单击或按{{key:Enter}}；`O` 会询问 `Select object` 以及 `Reverse direction? [Yes/No] <N>`，并将对象变为云线。`A` 会询问 `Specify the length of each arc`。`R`、`P` 和 `F` 用于选择下一朵云线的类型。结果是一条由圆弧组成的闭合多段线。

### MLEADER

别名：`MLD`；或 {{ui:Leader}}。`Specify leader arrowhead location [Arrowhead size/Landing distance/Block]`，`Specify leader landing location`，然后在就地输入框中输入文字（若没有该框，则为 `Enter text (an empty line ends)`）。`Block` 会先询问块名称，多重引线会显示该块而非文字。要添加更多引线，请使用 {{cmd:MLEADEREDIT}}。在 DWG 中它保存为真正的多重引线；DXF 则保留其绘制的线条、箭头和文字。

### MLEADEREDIT

别名：`MLE`。`Select a multileader`，然后是 `Specify leader arrowhead location [Remove leaders/Block content/Text content]`：每个点都会从一个新的箭头添加一条引线，指向同一落点，直到按 Enter。`Remove leaders` 则去除你单击的引线（多重引线至少保留一条）。`Block content` 会询问块名称，并显示该块而非文字（会询问其属性）；`Text content` 则使文字恢复。每条引线都有自己的夹点。DWG 会将所有引线和块保留在同一个多重引线中。

### MLEADERALIGN

别名：`MLA`。`Select multileaders`，然后是 `Select multileader to align to [Distribute/Spacing/Use current spacing]` 和 `Specify direction`。将其他多重引线的落点（及其文字或块）移动到所拾取引线的落点沿该方向所在的直线上；箭头仍指向原处。`Spacing` 还会使它们之间距离相等；`Distribute` 会询问两点，并在两点之间均匀分布。至少需要两个多重引线。

### MLEADERCOLLECT

别名：`MLC`。`Select multileaders`，然后是 `Specify collected multileader location [Vertical/Horizontal]`（Enter 保留第一个的位置）。将多个多重引线合并为一个：块内容进入一个新块，该块将所有块并排或上下堆叠；文字内容则合并为一条注释，每个文字各占一行。第一个多重引线保留其引线；其他的则被移除。它会拒绝文字与块内容混合的情况。

### TABLE

别名：`TB`；或 {{ui:Annotate}} › {{ui:More}} › {{ui:Table}}。制作表格：这是一个对象，你可以像其他对象一样移动、复制、旋转、缩放和打印，其单元格以数据形式保存。

- `Number of data rows or [Paste/File/Style] <3>`，然后是 `Number of columns <3>`、`Text height` 和 `Top left corner of the table`。表格会在数据行上方带有一个标题行（一个合并单元格）和一个表头行。
- `P`：根据剪贴板中的电子表格单元格制作表格（单元格之间以制表符分隔的文字）。当剪贴板中有此类单元格时按 {{key:Ctrl+V}} 也会得到同样的结果，除非 CadCraft 自己的副本更新（或 CadCraft 无法判断：此时它会粘贴自己的副本并说明这一点）。`F`：根据 `.csv` 或以制表符分隔的文件制作表格。第一行成为表头行；列宽会适应文字。
- `S`：为此表格选择表格样式（参见 {{cmd:TABLESTYLE}}）。
- 它会拒绝不是整数的行数或列数，以及超过表格容量的单元格数（2,000 行、200 列、40,000 个单元格）。
- {{cmd:EXPLODE}} 会将表格变为直线和文字。在 DWG 中保存时，表格是其他程序可以编辑的真正表格对象；在 DXF 中保存时，则是绘制它的块，而 CadCraft 会再次将其作为表格打开。

### TABLEDIT

别名：`TABLEEDIT`、`TABEDIT`；或双击单元格。编辑表格。

- `Pick a cell to type in (Enter to finish) or [Row/Column/Size/Merge/Unmerge/Align/Height/Kind/CLear]`。单击一个单元格，或在选中表格时输入其名称（`B3`：B 列第 3 行；标题行为第 1 行）。在浏览器中，单元格上会打开一个框：按{{key:Enter}}保留文字，按{{key:Tab}}转到下一个单元格，按{{key:Alt+Enter}}开始新行，按{{key:Esc}}则保持单元格原样。
- 以 `=` 开头的文字是公式：`=A3+B3`、`=B3*C3`、`=Sum(B3:B9)`、`=Average(B3:B9)`、`=Count(B3:B9)`、`=Min(…)`、`=Max(…)`，可使用 `+ - * / ^`、括号以及 `sqrt`、`round` 等函数。单元格显示其值；若公式引用了自身单元格、表格之外的单元格，或引用了没有数字的单元格，则会显示 `####`，命令行会说明原因。
- `R` / `C`：在拾取的单元格处 `Insert` 或 `Delete` 行或列（数量，以及上方或下方、左侧或右侧）。公式会跟随它们所引用的单元格。
- `S`：列的宽度和行的高度。行高永远不会低于其文字所需的高度。选中的表格在每列和每行的边缘上还有一个夹点。
- `M`：从一个拾取的单元格合并到另一个；`U`：取消合并。`A`：对齐方式（`TL` 左上 … `MC` 中部中心 … `BR` 右下）。`H`：此单元格自己的文字高度（0 = 样式的高度）。`K`：将该行设为标题、表头或数据行。`CL`：清空单元格。
- 它会拒绝位于锁定图层上的表格、删除全部行或列，以及会将另一合并单元格切开的合并。

### TABLESTYLE

别名：`TS`。列出表格样式，以及每种样式被多少个表格使用，然后是 `Table style: [New/Set/Edit/Delete/Apply]`。

- 一个样式包含标题行、表头行和数据行的文字高度和对齐方式、单元格边距，以及绘制哪些边框（外框、行与行之间、列与列之间）。
- `N` 基于当前样式制作一个新样式，并将其设为当前；`S` 设定当前样式（新表格会采用它）；`E` 编辑一个样式：使用它的表格会被重绘；`A` 将当前样式赋予所选表格；`D` 删除一个样式（不能是 Standard，也不能是当前样式；曾使用它的表格会保持其外观）。
- 样式随图形保存（DWG 和 DXF）。

### TABLEEXPORT

将表格所显示的内容保存为 CSV 文件（公式保存其值）。`Select a table`，或先选择一个表格。以 `=`、`+`、`-` 或 `@` 开头的文字单元格会在前面加上一个 `'`，以免电子表格将其作为公式运行。

### TABLEPASTE

别名：`PASTETABLE`。根据剪贴板中的电子表格单元格制作表格，然后询问其左上角。与 {{cmd:TABLE}} › `Paste` 相同。

### DATALINK

别名：`DL`。`Data link: [New/List/Remove] <New>`。`N` 会询问 CSV 文件，放置其表格，并记住该文件名；`L` 列出链接，包括其文件、大小、读取时间以及使用它的表格数；`R` 移除一个链接（其表格仍保留为普通表格）。

### DATALINKUPDATE

别名：`DLU`。重新读取数据链接的文件，并重新填充与之链接的表格（行和列会被添加或删除以相匹配）。浏览器无法自行打开文件，因此它会要求你重新选择该文件。有多个链接时，它会询问是哪一个。

### FIELD

在图形中放置一个字段：自行计算结果的文字。`Field: [Date/Filename/Sheet/Property/Object/Expression/Code] <Date>`：

- `D`：当前时间，或保存、创建或打印的日期，以及格式（`yyyy-MM-dd`、`d MMMM yyyy`、`HH:mm`）。`F`：文件名，可带或不带扩展名。`S`：图纸的编号、标题，或图纸的数量。`P`：按名称的图形特性（参见 {{cmd:DWGPROPS}}）。`O`：拾取一个对象，然后选择要读取的内容（面积、长度、周长、半径、直径、图层、名称、x、y、文字、旋转、颜色）以及小数位数。`E`：一个公式。`C`：按原样输入代码的文字，例如 `Sheet %<sheetnumber>% of %<sheetcount>%`。
- 然后是 `Select a text, a table cell or a block with attributes to put it in (Enter: a new text)`：拾取的文字会在其已有内容之后添加该字段；表格单元格同理；块参照会询问使用哪个属性；{{key:Enter}} 则会询问新文字的高度和位置。
- 在屏幕上，字段带有浅灰色背景；打印和 PDF 中则从不显示。手动键入覆盖字段的文字会结束该字段。无法计算的字段会显示 `####`。
- 对象的字段通过 CadCraft 保存在对象上的键来查找对象（设置 › CadCraft › 便于合并的文件）；若关闭了键，它会拒绝。

### UPDATEFIELD

别名：`UPDATEFIELDS`。`Select the objects whose fields to update (Enter: every field) or [Settings]`。`S` 设定字段何时自动更新：输入 `O`（打开）、`S`（保存）、`P`（打印）、`R`（重新生成）的字母（起始时四项全部开启），或输入 `NONE`。

### DWGPROPS

别名：`DRAWINGPROPS`。列出图形的特性，然后是 `Change: [Title/Subject/Author/Company/Keywords/coMments/cUstom/Remove/eXit]`。前六项正是{{ui:Drawing details}}面板所显示的内容；`U` 添加你自己的名称和值，`R` 移除其中一个。字段会读取它们（`%<prop:title>%`、`%<prop:Client>%`），并立即跟随变化。若自定义名称是内置名称之一，或包含 `%`、`<`、`>`、引号或反斜杠，它会拒绝。

## 参数化

参见[约束图形](topic:constraints)和[使用参数和方程](topic:parameters)。约束作用于{{ui:Model}}标签页。

### GEOMCONSTRAINT 与 GC 命令

别名 `GCON`：`Enter constraint type [Horizontal/Vertical/Perpendicular/PArallel/Tangent/Coincident/CONcentric/COLlinear/Symmetric/Equal/Fix] <Horizontal>`，然后是该命令的提示。

- {{cmd:GCHORIZONTAL}}、{{cmd:GCVERTICAL}}：`Select an object [2Points] <2Points>`。
- {{cmd:GCPARALLEL}}、{{cmd:GCPERPENDICULAR}}、{{cmd:GCCOLLINEAR}}、{{cmd:GCCONCENTRIC}}、{{cmd:GCEQUAL}}、{{cmd:GCTANGENT}}：`Select first object`、`Select second object`（第二个会移动）。
- {{cmd:GCCOINCIDENT}}：`Select first point [Object/Autoconstrain] <Object>`，`Select second point [Object] <Object>`。
- {{cmd:GCFIX}}：`Select point [Object] <Object>`。
- {{cmd:GCSYMMETRIC}}：`Select first object [2Points] <2Points>`，`Select second object`，`Select symmetry line`。

### DIMCONSTRAINT 与 DC 命令

别名 `DCON`：`Select associative dimension to convert [LInear/Horizontal/Vertical/ALigned/ANgular/Radial/Diameter/Convert] <ALigned>`。

- {{cmd:DCLINEAR}}、{{cmd:DCHORIZONTAL}}、{{cmd:DCVERTICAL}}：`Specify first constraint point [Object] <Object>`，`Specify second constraint point`，`Specify dimension line location`，`Dimension text <d1=40>`（数字、表达式，或 `name=expression`）。
- {{cmd:DCALIGNED}}：与上相同，并附有 `[Object/Point & line/2Lines]`。
- {{cmd:DCRADIUS}}、{{cmd:DCDIAMETER}}：`Select arc or circle`。{{cmd:DCANGULAR}}：`Select first line or arc`，`Select second line`。
- {{cmd:DCCONVERT}}：`Select dimensions to convert`。

### AUTOCONSTRAIN、DELCONSTRAINT、CONSTRAINTBAR、DCDISPLAY

- {{cmd:AUTOCONSTRAIN}}：`Select objects [Settings]`。`S` 会询问距离和角度的容差。
- {{cmd:DELCONSTRAINT}}（别名 `DELCON`）：`Select objects`；它们的约束会被删除。
- {{cmd:CONSTRAINTBAR}}（别名 `CBAR`）：`Select objects [Showall/Hideall]`，然后是 `[Show/Hide]`。
- {{cmd:DCDISPLAY}}：`Enter an option [Show/Hide]`。

### PARAMETERS 和 -PARAMETERS

{{cmd:PARAMETERS}}（别名 `PAR`、`PARAM`）打开{{ui:Parameters}}面板。`-PARAMETERS`：`Enter an option [New/Edit/Rename/Delete/?] <?>`。

### SWBOUT

别名 `SWMACRO`。下载一个宏（.swb），用于在 SolidWorks 中将模型重建为一个带约束的草图。参见[将草图移入和移出其他零件建模程序](topic:solidworks-sketches)。

## 块

### ANNOSCALE

别名：`CANNOSCALE`。说明图形的注释比例以及它包含的注释性对象数量，然后询问 `New annotation scale`：输入 `1:50`、`1:100`、`2:1`、一个裸数字（`50` 即 1:50），或图形自身某个比例的名称。每个注释性文字和标注都会被调整尺寸，使其在新比例下以相同的大小打印，并在一个撤销步骤中完成；非注释性对象保持不变，不包含新比例的比例列表对象（{{cmd:OBJECTSCALE}}）也保持不变。参见[单位、图纸和比例](topic:units-papers-scales#annotate-by-scale)。

### OBJECTSCALE

别名：`OBJSCALE`。`Select annotative objects`，然后是 `Annotation scales of the selected objects [Add/Delete/Current scale/List/eXit] <Add>`。注释性文字或标注会保存一个注释比例列表。`Add` 和 `Delete` 会询问一个比例（`1:50`、`2:1`、一个裸数字，或图形自身某个比例的名称）；`Current scale` 添加图形的注释比例；`List` 打印每个对象的比例。当视口的比例在对象的列表中时，该对象会以在该比例下使其图纸高度打印出来的大小显示，屏幕和打印中均如此。最后一个比例不能删除。非注释性对象会被排除：请先在特性中开启 Annotative。这些列表以 CadCraft 自己的数据形式保存在 DWG 和 DXF 中。参见[单位、图纸和比例](topic:units-papers-scales#annotate-by-scale)。

### ANNOALLVISIBLE

别名：`ANNOALL`。`Show annotative objects at all scales [ON/OFF]`。开启（图形启动时的默认状态）：注释性对象也会在其列表中不包含的比例的视口或模型中显示，并保持其自身的大小。关闭：它不会在那里显示，且无法在模型中被拾取。该开关是一个撤销步骤；它不会保存在文件中。

### SCALELISTEDIT

别名：`SCALELIST`。`Scale list [Add/Edit/Delete/List/Reset]`，直到按{{key:Enter}}。Add：`Scale name`、`Paper units`、`Drawing units`。Edit 和 Delete 会询问比例的名称。图形自身的比例会加入视口和打印比例列表，并随图形保存。参见[单位、图纸和比例](topic:units-papers-scales#scales)。

### SPLINE、SPLINEDIT 和 PEDIT

`SPLINE`（`SPL`）：`First point of the spline [Method/Object] (Fit points)`。拟合：曲线经过的点；`Close`、`Undo`，然后是 `Start tangent` 和 `End tangent`（一个点，或按{{key:Enter}}）。Method › Control vertices 会询问阶数（1 至 5），并从控制多边形开始绘制。Object 会将多段线按其顶点转换为样条曲线。`SPLINEDIT`（`SPE`）：`[Fit data/Edit vertex/convert to Polyline/Open or Close/Reverse/Undo/eXit]`；Fit data `[Add/Delete/Move/Purge/Tangents/eXit]`；Edit vertex `[Add control point/Move/Weight/eXit]`。`PEDIT`（`PE`）：`[Close/Open/Join/Width/Fit/Spline/Decurve/Ltype gen/Reverse/Undo/eXit]`，`M` 用于多个对象；直线、圆弧和样条曲线会首先作为多段线提供。参见[样条曲线和多段线](topic:splines)。

### BLOCK

别名：`B`、`BMAKE`。

- `Enter block name`。如果已存在：`Block "…" already exists. Redefine it? [Yes/No] <N>`。
- `Specify insertion base point`
- `Select objects`。它们会被一个新块的单个引用所取代。

### WBLOCK

别名：`W`、`-WBLOCK`。将一个块、部分对象或整个图形写为一个新的 DWG 或 DXF 文件。`WBLOCK source [Block/Entire drawing/Objects] <Objects>`：

- **Objects**：`Specify insertion base point`（它将成为新图形的原点），`Select objects`，然后是 `File format [DWG/DXF/R12 DXF]` 和 `File name for the new drawing`，接着是 `What to do with the objects [Retain/Convert to block/Delete]`。Convert 会用一个引用替换它们，该引用指向一个与文件同名的块；Delete 则将其删除。
- **Block**：`Block to write out`。该块自己的对象，以其基点为原点，包括嵌套的块。
- **Entire drawing**：模型空间中的每个对象。图纸不会被写入；若需要保留图纸的副本，请使用 {{cmd:SAVEAS}}。

新文件只包含其对象所使用的图层、线型、文字和标注样式以及块，以及图形的单位。DWG 的版本即 {{cmd:SAVEAS}} 上次使用的版本。在浏览器中，文件会被下载；在 Studio 中则会打开保存对话框。

### ATTDEF

别名：`ATT`、`DDATTDEF`、`-ATTDEF`；或{{ui:Blocks}} › {{ui:More}} › {{ui:Define attribute}}。打印各模式，然后是 `Enter an option to change (Enter when done) [Invisible/Constant/Preset]`、`Enter attribute tag name`、`Enter attribute prompt`、`Enter default attribute value`（当为常量时为 `Enter attribute value`）、`Specify start point of text`、`Specify text height`、`Specify rotation angle of text`。{{cmd:BLOCK}} 会将属性定义纳入块中。

### EATTEDIT 和 ATTEDIT

`EATTEDIT`（`DDATTE`，或双击带有属性的引用；{{ui:Blocks}} › {{ui:More}} › {{ui:Edit attributes}}）：`Select a block reference with attributes`，然后是{{ui:Edit attributes}}对话框。`ATTEDIT`（`ATE`、`-ATTEDIT`）：同一引用，然后为每个属性显示 `<prompt> (<TAG>) <value>`；{{key:Enter}} 保留其值。参见[属性](topic:attributes#see-and-change-the-values)。

### ATTSYNC

`Update the attributes of which block's references [Name/Select/All] <Select>`。保留值；新属性获得其默认值，被删除的属性则被去除，位置会重置。

### BATTMAN

{{ui:Blocks}} › {{ui:More}} › {{ui:Attribute manager}}。对话框：块、属性（标记、提示、默认值、模式、顺序）、{{ui:Update the references (values kept)}}、{{ui:Apply}}。

### REFEDIT 和 REFCLOSE

{{ui:Blocks}} › {{ui:More}} › {{ui:Edit in place}}。`REFEDIT`：`Select the block reference to edit in place`（或当前选择）。`REFCLOSE`：`Save the changes to "…" [Save/Discard] <Save>`；栏中的{{ui:Save the block}}和{{ui:Discard}}也能完成同样的操作。整个编辑是一个撤销步骤。参见[属性](topic:attributes#edit-a-title-block-where-it-is-refedit)。

### PENPRESSURE

`[ON/OFF]`：笔画的压力是否设定 {{cmd:SKETCHFIX}} 和 {{cmd:SKETCHLIVE}} 所制作内容的线宽（初始为开）。参见[用笔草绘](topic:sketch-with-a-pen#pressure-sets-the-lineweight)。

### OFFICESTANDARD

别名：`OFFSTD`。说明此图形正在采用哪一种办公标准以及其来源：图形自身的记录、你团队的共享记录，或你的默认策略（文字高度 `all.anno.*`）；若都没有，则使用程序自己的尺寸。`[Import/Layers/Title block/Clear/eXit]`：`Import` 读取一个 `cc-office-standard` .json（SuperCad 和 BimCraft 写出的记录）并将其导入此图形，随图形保存于 DWG 和 DXF 中；`Layers` 添加图形缺少的办公图层，在一个撤销步骤中完成，且从不删除图层；`Title block` 列出办公字段及该图形自己的值；`Clear` 则删除图形自己的记录。注释性文字和标注高度遵循当前生效的标准。参见[单位、图纸和比例](topic:units-papers-scales)。

### BPARAMS

别名：`BPM`、`BLOCKPARAMS`。为块编辑器中的块、所选引用的块，或你指定的块（`Block name`）打开参数管理器：带有公式的参数、带有其状态的多个可见性参数，以及所选引用自己的值和状态。参见[你自己的参数和可见性状态](topic:dynamic-blocks#your-own-parameters-and-visibility-states)。`-BPARAMS` 在命令行中做同样的事：`[Parameter/Visibility/State/Assign/Reference/Done]`。

### PBLOCK

别名：`PARAMBLOCK`、`PBK`。说明块的参数各自的作用，适用于块编辑器中的块、所选引用的块，或你指定的块。`What to add [Stretch/Move/Rotate/sCale/mIrror/Array/Polar/Grip/Table/Values/remove/Done]`：每个操作都会询问其对象（在块编辑器中；按{{key:Enter}}即全选）、其点，以及作用于参数之上的公式。请先用 {{cmd:BPARAMS}} 制作参数。参见[参数化块](topic:parametric-blocks#make-your-own)。

### PBEXPORT

别名：`PBX`。将一个块及其参数写为库项目文件（`name.item.json`）：它会询问名称、种类、库类别以及一句描述。图形必须以毫米为单位。参见[参数化块](topic:parametric-blocks#share-one)。

### BEDIT 和 BCLOSE

`BE`；或{{ui:Blocks}} › {{ui:More}} › {{ui:Edit block}}。`Enter block name to edit <the selected reference's block>` 会打开块编辑器。`BCLOSE` 会询问 `Close the block editor on "…" [Save/Discard] <Save>`；横幅中的{{ui:Save block}}和{{ui:Discard changes}}也能完成同样的操作。在编辑器中所做的一切都是一个撤销步骤。

### BCONSTRUCTION

别名：`BCONS`；或{{ui:Blocks}} › {{ui:More}} › {{ui:Construction geometry}}。在块编辑器（{{cmd:BEDIT}}）中工作。选择对象（使用你已做的选择），然后是 `Make them [Construction/Normal] <Construction>`。构造对象是块的绘图辅助工具：编辑器会以灰色虚线显示它们，而放置的块不会绘制、拾取、捕捉、打印或统计它们。{{cmd:BCLOSE}} 会将它们保留在块中，而下一次 {{cmd:BEDIT}} 会将它们带回。`Normal` 会使它们再次成为普通对象。在 DWG 中，它们以隐藏对象的形式保存，并带有 CadCraft 自己的扩展数据标记（其他程序不会绘制它们，而 CadCraft 会将它们恢复为构造几何图形）；在 DXF 中则只保留标记，因此其他程序会将它们显示为普通对象。参见[动态块](topic:dynamic-blocks)。

### VIEWBASE

别名：`FLATSHOT`。三维选项卡上实体的平面二维视图：`View [Front/Top/Right/Left/BAck/BOttom/Iso]`，`Hidden lines [Show/Hide]`，比例（`1:20`、`2:1`；按{{key:Enter}}采用适合图纸的比例），然后是视图的中心。它是一个块参照，可见的边位于 VIEW-VISIBLE 上，隐藏的边则以虚线位于 VIEW-HIDDEN 上。参见[图纸上的平面视图](topic:3d-solids#flat-views-on-a-sheet)。

### PUBLISH

别名：`-PUBLISH`；或{{ui:Plot to PDF}}对话框中的{{ui:All sheets in one PDF}}。`Sheets to plot [All/Some]`：按{{key:Enter}}打印每张图纸，`S` 会询问以逗号分隔的名称。生成一个 PDF，每张图纸一页并带有一个书签，每个图形图层对应一个 PDF 图层。参见[将所有图纸合并为一个 PDF](topic:plot-pdf#every-sheet-in-one-pdf)。

### SHEETSET

别名：`SSM`、`SHEETSETMANAGER`。将你带到左侧面板的{{ui:Sheet set}}部分：来自多个图形的图纸，已编号并命名，其标题栏由图纸集填写，并作为一个 PDF 发布。参见[图纸集](topic:sheet-sets)。

### XATTACH、XREF

{{cmd:XATTACH}}（`XA`）：选择一个 DWG 或 DXF，然后是其插入点。{{cmd:XREF}}（`XR`、`-XREF`）：`Linked drawings [?/Attach/Reload/Bind/Detach] (Enter: ?)`；当有多个链接时，选择其中一个引用，或输入 `N` 及其名称。参见[链接图形](topic:files#linked-drawings-external-references)。

### COUNT

别名：`BCOUNT`；或{{ui:Blocks}} › {{ui:More}} › {{ui:Count blocks}}。`Select a block reference to count, or [All/Export] (Enter: All)`：拾取会选中并统计此空间中该块的每个引用；{{key:Enter}} 或 `A` 会列出全部；`E`，然后 `C`（统计数量）或 `A`（属性），则会下载 CSV。参见[统计块并导出明细表](topic:blocks#count-blocks-and-export-a-schedule)。

### INSERT

别名：`I`、`DDINSERT`。

- `Enter block name or [File/Library] <last block>`（不区分大小写）。`F` 会询问 DWG 或 DXF，然后是整个图形或其中一个块；已使用的名称会询问{{ui:Keep existing}}或{{ui:Rename}}。`L` 打开库面板。
- `Specify insertion point [Scale/Rotate]`。`S` 会询问 `Specify scale factor`，`R` 会询问 `Specify rotation angle`；两者都会被记住。
- 当该块已经站在对象旁边，而这些对象在别处也以相同方式重复但没有该块时，一行文字会说明建议的位置数量，并且提示会增加 `suGgested`：`G` 显示它们；在其中一个附近单击即可在那里放置块，`A` 则为全部，{{key:Enter}} 则返回。它们会采用其相邻对象的旋转和默认属性值。开放空间中对象超过 20,000 个的图形不会进行搜索。
- 然后是该块所需的每个属性的 `Enter <prompt> (<TAG>) <default>`。参见[块属性](topic:attributes)。

### LIBRARY

别名：`LIB`。打开库面板：放置项目、检查更新、查看库的致谢。不会提出任何问题。参见[从文件或库插入](topic:insert-from-file-and-library)。

### STEELMEMBER

别名：`SMEMBER`；或库的{{ui:Standard}}选项卡上的{{ui:3D member}}。`Section size <W12x26>`（与选项卡列出的一致），然后是 `Start point [Column]` 和 `End point`：在两点之间的三维选项卡上放置一个实体构件，位于地面上。`C` 会询问柱子的基点及其高度。一个撤销步骤。参见[放置钢截面和标准件](topic:steel-and-standard-parts)。

### PARTSLIST

别名：`PLIST`。`Top left corner of the parts list`，然后是 `Text height <2.5>`：绘制一个表格，列出从库中放置的每个标准件和钢截面（件号、数量、零件、标准、尺寸、长度、材料、质量）。一个撤销步骤。参见[放置钢截面和标准件](topic:steel-and-standard-parts#make-a-parts-list)。

### PURGE

别名：`PU`。删除没有被使用的块定义。不会提出任何问题。

### DELBLOCKS

或{{ui:Blocks}} › {{ui:More}} › {{ui:Delete blocks}}。`Select block to delete [Name/eXit]`：拾取一个块参照，或输入 `N` 查看带有过滤器的块列表（可选择多个），或输入 `X` / {{key:Enter}} 结束。每个引用都会被删除（在模型中、在每张图纸上以及在其他块内部），然后删除其定义；命令行会说明删除了什么，以及什么无法删除。未命名的块和链接的图形不会被提供。提示会回到下一个块；整个命令是一个撤销步骤。

### PASTEBLOCK

{{cmd:PASTEBLOCK}} 将你复制的内容（{{cmd:COPYCLIP}}、{{cmd:COPYBASE}}）粘贴为一个块：拾取插入点，一个新块的引用便会被放置在该处并保持选中。该块会获得它自己的名称（`A$C` 加一个数字）；{{cmd:RENAME}} 则给它你自己的名称。一个撤销步骤即可删除该引用和该块。

### BLOCKREPLACE

{{cmd:BLOCKREPLACE}} 会询问要替换的块和用来替代它的块（`?` 列出块），然后更改模型中、每张图纸上以及其他块内部的每个引用。每个引用都保留其位置、比例、旋转、图层，以及两个块都具有的属性的值；仅新块具有的属性则从其默认值开始，并会告诉你哪些值被丢弃。当没有任何东西再使用旧块时，它会提议将其删除。它会拒绝链接的图形，以及会使块包含自身的替换。一个撤销步骤。

### MINSERT

{{cmd:MINSERT}} 会以行和列的形式放置一个块：块名称、插入点、比例、旋转、行数和列数，以及它们之间的距离。整个集合会随旋转而转动。每个都是其自己的引用（最多 10,000 个），因此之后可以移动或删除其中任何一个。

### BLOCKSPALETTE

别名：`BLOCKSPAL`；或{{ui:Blocks}} › {{ui:More}} › {{ui:Blocks panel}}。显示{{ui:Blocks}}面板，光标位于其过滤器中。每个块都有一张小图片；最近放置的排在最前。过滤器旁边的两个按钮用于在列表和图片网格之间切换。单击一张图片（或{{ui:Insert}}）即可使用 {{cmd:INSERT}} 放置该块，或将其拖到图形上，在放下的位置放置它。

列表下方的{{ui:Libraries}}：{{ui:Add a drawing}}会获取你自己的 DWG 或 DXF 文件，并以图片列出其块，以及整个图形作为一个块。放置其中一个会将其定义（以及它嵌套的块，及其图层）复制到此图形中，如同 {{cmd:INSERT}} 的 `File` 选项一样；此处已经存在且定义相同的块会直接使用，而同名但不同的块则会询问{{ui:Keep existing}}或{{ui:Rename}}。在浏览器中，该文件会一直保留到页面关闭。在 CadCraft Studio 中，{{ui:Add a folder}}会列出文件夹中的图形，单击时打开，并且文件和文件夹都会被记住。小 x 会将库从列表中移除；文件本身不会被改动。共享的{{ui:Library}}则是另一回事：参见[从文件或库插入](topic:insert-from-file-and-library)。

### BCONVERT

或{{ui:Blocks}} › {{ui:More}} › {{ui:Convert repeats to blocks}}。查找重复出现的几何图形，并将每个副本转换为对同一个块的引用。

- `Select the objects that repeat, or [Block]`：一个副本的对象。`B` 则改为指定一个现有的块，以查找其对象的零散副本。
- `A copy may be: mirrored = No, scaled = No; layer, color, linetype and lineweight = Match … [Mirrored/Scaled/Properties]`：`M`、`S` 和 `P` 切换什么算作副本；{{key:Enter}} 开始搜索。设置会被记住。
- `Name for the new block <Block1>`，然后是 `Specify the block's base point`（{{key:Enter}} 采用所选内容的左下角）。
- 它会说明有多少其他对象组具有相同的几何形状，高亮显示它将替换的所有内容，并询问 `Yes/No`。

副本是相同的对象经过任意角度的移动和旋转（在开启时还可以经过一个系数镜像或缩放）：每个对象都必须有对应的对象，误差不超过所选内容尺寸的百万分之一。每个引用都获得其自己的旋转和比例（镜像的引用则为负的 Y 比例），以及其对象共有的图层。位于锁定图层上的对象保持不变，并被计数。它会搜索开放空间（模型或打开的图纸）。非常大的搜索会在达到工作上限时停止，并说明这一点。一个撤销步骤。

### BSEARCH

或{{ui:Blocks}} › {{ui:More}} › {{ui:Find blocks}}。`Find blocks by [Name/Attribute/Geometry] <Name>`：

- `N`：块名称的一部分，或使用 `*` 和 `?` 的模式。列出每个块，以及它在此处和整个图形中的引用。
- `A`：属性值，或 `TAG=value`。列出其引用中含有该值的块，并附上所找到的值。常量属性也会计入。
- `G`：选择对象，或一个块参照，然后列出形状至少有 85% 相似的块，最相似者在前。尺寸、旋转和镜像都不计入。该度量比较沿轮廓分布的点之间的距离，因此能找到外形相似的块；若要找到完全相同的副本，请使用 {{cmd:BCONVERT}}。

在开放空间中找到的引用会被选中，供下一个命令使用。

### BREPLACE

或{{ui:Blocks}} › {{ui:More}} › {{ui:Replace blocks}}。`Replace [Selected/All]`：`S` 会将你选中的块参照替换为你指定的块；`A` 则会询问一个块及其替代块，并更改每个引用，与 {{cmd:BLOCKREPLACE}} 相同（使用同一段代码）。引用会保留其位置、比例、旋转、图层，以及两个块都具有的属性的值；新块没有位置可以容纳的值会被丢弃，并被列出。`?` 列出块。一个撤销步骤。

### DATAEXTRACTION

别名：`EATTEXT`、`DX`；或{{ui:Blocks}} › {{ui:More}} › {{ui:Data extraction}}。将块、其属性和对象特性以表格或 CSV 文件的形式列出。

- 作用于选择集，或询问 `Select objects (Enter: everything in this space)`。
- 当选择集中同时包含两者时，为 `List: [Blocks/Objects/All]`。未命名的块、表格和材料清单永远不会被列出。
- 它会打印可供选择的列（名称、类型、图层、X、Y、旋转、比例、长度、面积、颜色、线型、空间，以及每个属性标记各一列），然后是 `Columns, by name or number with commas between`。{{key:Enter}} 会采用带星号的项目：对于块，即名称和每个属性；对于对象，即类型、图层和长度。
- `Put identical rows together with a count? [Yes/No] <Yes>`，然后是 `Put the list in a: [Table/Csv] <Table>`。表格是普通表格（可用 {{cmd:TABLEDIT}} 编辑），且不是实时的：图形更改后请再次运行该命令。
- 它会拒绝不在列表中的列。表格容纳 1,999 行数据；CSV 文件则可容纳全部。

### COUNTTABLE

统计所选内容（或开放空间）中的块参照数量，并将统计结果放入表格（`Block`、`Count`）或 CSV 文件中。若需要自动跟随图形变化的统计，请参见 {{cmd:BOMTABLE}}。

## 图纸与打印

### LAYOUT

别名：`LO`、`NEWLAYOUT`；或图形下方的{{ui:+}}按钮。一张新图纸，带有边框、标题栏和一个视口，采用 ISO A3（若图形以英寸或英尺为单位，则为 Tabloid）。不会提出任何问题。

### MVIEW

别名：`MV`。仅用于图纸（在图纸上使用 {{cmd:VPORTS}} 的效果相同）。

- `Specify corner of viewport [Polygonal/Object]`，`Specify opposite corner`。视口以标准比例显示整个模型。
- `P`（Polygonal）：单击轮廓的各角点（`Undo`、`Close`），完成后按{{key:Enter}}。少于三个角点时它会拒绝。
- `O`（Object）：`Select a closed object for the viewport's outline`：图纸上的闭合多段线、圆或椭圆。视口会采用其形状（曲线则以短直线段表示）；该对象保持不变。对于非闭合对象，它会拒绝。

### VPCLIP

剪切已经位于图纸上的视口。`Select viewport to clip`（或先选择它），然后是 `Select the object to clip to [Polygonal/Delete]`：

- 单击一个闭合的多段线、圆或椭圆，或按{{key:Enter}}（或 `P`）后单击多边形的各角点。
- `D`（Delete，仅在视口已被剪切时提供）会使其再次成为矩形：即其原有轮廓外围的框。
- 视口所显示的内容在图纸上不会移动，其比例也保持不变。模型仅在轮廓之内绘制和打印，边框会随之改变。这是一个撤销步骤。
- 被剪切的视口，除了其中心和其框的四个角以外，其轮廓的每个角点都有一个夹点（拖动框的角点会连同轮廓一起拉伸）。特性显示 Outline: Rectangle，或 Clipped 并附带角点数。
- DWG 和 DXF 2000 文件为 CadCraft 保留该轮廓。其他程序会将视口打开为围绕它的矩形；DXF R12 只保留矩形。
- 在模型标签页上，它会说明视口位于图纸上。

### VPORTS

别名：`VIEWPORTS`。在图纸上，{{cmd:SPLIT}} 同样适用，而{{ui:View}} › {{ui:More}} › {{ui:Split side by side}}、{{ui:Split stacked}}、{{ui:Four panes}}、{{ui:One pane}} 会运行它。在模型上：`Enter number of panes [SIngle/2/3/4] <3>`；`2` 会询问 `[Horizontal/Vertical] <Vertical>`（Vertical = 左右并排），`3` 会询问 `[Left/Right] <Right>`（大窗格的位置）。每个窗格保留其自身的视图和空间；单击即可使某窗格成为活动窗格。在图纸上，它等同于 {{cmd:MVIEW}}。参见[分割屏幕](topic:split-screen)。

### OPENING

没有别名。`Pick a door or window in a wall`：墙和该开口被选中（单击开口也会如此），特性会在其自己的页面上显示该开口：类型、宽度、位置、框、扇、开启方向、摇摆、角度、中梃、横梁、窗台。单击实心墙即可返回墙体。参见[绘制智能墙、门和窗](topic:walls-2d)。

### OPENINGMODE

没有别名。`Follow`（默认）或 `Stay`：当你拉伸墙体时，墙上的门和窗会怎样。Follow 保持它们与墙的起点之间的距离；Stay 则保持它们在图形中的位置，除非它们是与墙一同被拾取的。该选择保存在此浏览器中。

### VPVIEW

没有别名。仅用于图纸。

- `Select viewport`（若已选中某个则跳过），然后在模型上：`Specify first corner of the window to show`，`Specify opposite corner`。

### MAKEVIEWPORT

别名：`MKVP`；或在模型上的矩形上右键单击，然后选择{{ui:Make viewport}}。从模型中的一个窗口在图纸上制作视口。

- 窗口：已经选中的矩形（或任意一个对象），否则为 `Click one corner of the window to show (or Object)` 和 `Click the opposite corner`。
- `Which sheet? Type its name or number, or New`：新图纸带有边框和标题栏，且只包含此视口。
- `Scale`：`1:50`、标准名称或数字；{{key:Enter}} 采用窗口能适合图纸的最大标准比例。
- 对于现有的图纸：`Click where the viewport's center goes on the sheet, or press Enter to center it`。
- 视口的大小为窗口尺寸乘以比例，并注视窗口的中心。如果它比图纸的绘图区域大，它仍会被制作，历史记录会说明这一点。一个撤销步骤。参见[设置图纸](topic:sheets-and-viewports)。

### UCS

没有别名。你自己的坐标系；它不是一项编辑。`Specify origin of UCS [NAmed/OBject/Previous/World/Z/3point] <World>`：一个点即为新原点，然后是 `Specify point on X-axis (Enter keeps the angle)`。`Z`：`Specify rotation angle about Z axis <90>`。`3`：原点、正 X 轴上的一个点，以及正 Y 一侧的一个点。`OB`：`Select object to align UCS`。`NA`：`[Restore/Save/Delete/?]` 以及一个名称。视图会转动，使新的 X 轴保持水平。参见[转动视图并使用你自己的坐标](topic:ucs-and-turned-view)。

### PLAN

没有别名。`Enter an option [Current ucs/Ucs/World] <Current ucs>`：转动活动窗格的视图，使该 UCS 的 X 轴（或世界坐标的 X 轴）保持水平。图形中的任何内容都不会移动。

### TURNLEFT、TURNRIGHT、TURNWORLD

没有别名；或{{ui:View}} › {{ui:More}} › {{ui:Turn view 90° left}}、{{ui:Turn view 90° right}}、{{ui:Back to world}}。相当于 `UCS Z -90`、`UCS Z 90` 和 `UCS W`，并且视图随之转动。

### VPLAYER

没有别名。在图纸上，或在视口内部。`Enter an option [?/Freeze/Thaw/Reset/Vpvisdflt]`：`F`、`T`、`R` 会询问图层名称（以逗号分隔，可用 `*` 和 `?` 通配符），然后是 `[All/Select/Current] <Current>` 视口；Reset 会使每个图层回到其“在新视口中冻结”的默认值；`V` 设定该默认值（`[Frozen/Thawed]`），{{cmd:MVIEW}} 会使用它。`?` 列出在当前视口中被冻结的图层。图层面板中的视口列对单个视口也有相同作用。参见[在一个视口中冻结图层](topic:sheets-and-viewports#freeze-a-layer-in-one-viewport)。

### MSPACE

别名：`MS`；或在视口内双击。仅用于图纸。通过视口处理模型：所选的视口、图纸上唯一的视口，或 `Click inside the viewport to work in`。在其中的平移和缩放会更改视口的视图（显示被锁定的视口则保持其视图，而图纸会移动）；新视图会作为一个撤销步骤被写入。参见[通过视口编辑模型](topic:sheets-and-viewports#work-on-the-model-through-a-viewport)。

### PSPACE

别名：`PS`；或在视口外双击，或单击图形下方的标签页。回到图纸。

### PLOT

别名：`PRINT`、`PUBLISH`、`EXPORTPDF`；或 {{key:Mod+P}}。打开{{ui:Plot to PDF}}对话框。参见[打印为 PDF](topic:plot-pdf)。

### HTMLOUT

别名：`WEBPAGE`。打开{{ui:Plot to PDF}}对话框，其中的{{ui:Download web page}}会将打印的图纸或模型保存为一个 `.html` 文件，可在任何浏览器中离线打开。参见[保存为网页](topic:plot-pdf#save-as-a-web-page)。

### PLOTSTYLES

别名：`STYLESMANAGER`、`PSTABLES`；或{{ui:Plot to PDF}}对话框中的{{ui:Edit tables…}}。打开{{ui:Plot style tables}}：每种颜色的打印方式（颜色、灰度、墨色、线宽），与图形一同保存。{{ui:New named table}}则改为制作一个带有名称的样式表（图层或对象选择一种样式）；{{ui:Import…}}读取 `.json`、`.ctb` 或 `.stb` 文件；{{ui:Export plotter file}}写入 `.ctb` 或 `.stb`；{{ui:Only colors this drawing uses}}则隐藏图形中没有任何内容以之打印的颜色。参见[打印样式表](topic:plot-pdf#plot-style-tables)和[命名打印样式](topic:plot-pdf#named-plot-styles)。

### PAGESETUP

别名：`PSETUP`；另外还有{{ui:Sheets}} › {{ui:More}} › {{ui:Page setup}}，以及{{ui:Plot to PDF}}对话框中的{{ui:Manage…}}。打开页面设置管理器：保存在图形中的打印选择的命名集合（纸张、方向、打印内容、比例、偏移、打印样式表、线宽）。

- {{ui:New…}}制作一个，{{ui:Modify…}}更改它（或双击其行），{{ui:Delete}}删除它，{{ui:Set current}}则使其成为打开的图纸（或模型标签页上的模型）所使用的打印设置。每张图纸都保留其自己的当前设置。
- {{ui:Copy from a drawing…}}读取一个 DXF 或 DWG 文件，并添加其中的页面设置（若名称已存在，则加上“(2)”；其自带的纸张尺寸也会一同加入）。
- {{ui:Paper sizes you added}}列出你自己的纸张尺寸：名称、以毫米计的宽度和高度，以及打印机无法打印的页边距。它们会出现在每个纸张列表中。正被某个设置使用的纸张无法删除。
- DWG 和 DXF 2000 文件将每张图纸的设置保留为图纸自己的打印设置，将命名的设置保留为页面设置对象，以便其他程序读取。DXF R12 中没有存放它们的位置：CadCraft 会在其中保留自己的副本。
- 每项操作都是一个撤销步骤。参见[打印为 PDF](topic:plot-pdf#page-setups)。

### CHSPACE

{{cmd:CHSPACE}} 通过视口在图纸与模型之间移动对象，并经过缩放和转动，使它们从另一侧看起来相同。在图纸上，选择对象即可将其移到模型中（当图纸有多个视口时，请选择视口）。当你通过视口处理模型（{{cmd:MSPACE}}）时，所选对象会移到图纸上。它会说明对象变大或变小了多少倍。视口保留在其图纸上。一个撤销步骤。

### ISODRAFT

{{cmd:ISODRAFT}} 将等轴测绘图设为 `ON` 或 `OFF`，或直接切换到 `Left`、`Top` 或 `Right` 平面。开启时：正交（{{key:F8}}）使直线沿该平面的两个轴（左：90° 和 150°；上：30° 和 150°；右：30° 和 90°），极轴追踪（{{key:F10}}）遵循相同的轴，捕捉到栅格（{{key:F9}}）使用等轴测栅格，栅格（{{key:F7}}）则以 30°、90° 和 150° 的线绘制。{{cmd:ELLIPSE}} 增加 `Isocircle`：给出圆心和半径（或 `Diameter`），即绘制圆在当前平面上所显示的椭圆。图形仍是平面的：这些是绘制透视图的辅助工具，而不是三维模型。该设置仅用于本次会话，不保存在文件中。

### ISOPLANE

{{cmd:ISOPLANE}} 选择等轴测绘图所在的平面：`Left`、`Top` 或 `Right`。按 Enter 切换到下一个平面。在等轴测绘图开启时，{{key:F5}} 在命令中途执行相同的操作；关闭时，{{key:F5}} 则交给浏览器处理。

## 查询

### CAL

打印一个计算的值，其读取方式与在任何需要输入长度的地方相同。

- `Expression`：输入它，例如 `12'6"+3/4"` 或 `(24'-0")/3`，然后按{{key:Enter}}。CadCraft 会打印 `= 12'-6 3/4"   (150.75 drawing units)`。参见[输入值中的算术运算](topic:coordinate-entry#arithmetic-in-a-typed-value)。

### DIST

别名：`DI`；或{{ui:View}} › {{ui:More}} › {{ui:Measure distance}}。

- `Specify first point`，`Specify second point`。打印距离、角度、Delta X 和 Delta Y。

### AREA

别名：`AA`；或{{ui:View}} › {{ui:More}} › {{ui:Area}}。打印面积和周长。

- `Specify first corner point [Object/Add area/Subtract area] <Object>`
  - 单击或输入各角点；在 `Specify next point (Enter closes) [Undo]` 处按{{key:Enter}}即可闭合轮廓。`U` 撤回最后一个角点。
  - 按{{key:Enter}}或 `O`，然后是 `Select object`：圆（打印其周长）、椭圆、多段线（开放的多段线会以一条直线闭合用于计算面积，并打印其长度）或填充（扣除孔洞）。
  - `A`（Add area）和 `S`（Subtract area）保留一个累计总数：提示以 `(ADD mode)` 或 `(SUBTRACT mode)` 开始，每个面积被加上或减去，并在每次之后打印 `Total area = …`。在这些模式下，`O` 会拾取对象直到按 Enter，而在第一个提示处按 {{key:Enter}} 会结束命令。

### MEASUREGEOM

别名：`MEA`。`Enter an option [Distance/Radius/Angle/ARea] <Distance>`；每次测量后会再次询问，默认选项为 `eXit`。

`Quick` 会在你移动指针时围绕指针进行测量：测量指针到右、上、左、下方最近对象的距离（沿当前 UCS 的轴），并随你移动而绘制；当其中两个相邻对象为直线且相交时，还会测量其角度。单击会将四个距离、可用的宽度和高度以及角度写入历史记录；按 Enter 则返回选项。它读取屏幕上的内容。

- `D`：两点，与 {{cmd:DIST}} 相同。
- `R`：`Select arc or circle`；打印半径和直径。
- `A`：一段圆弧（其包含角）、一条直线然后是第二条直线（它们之间的角度，朝向其远端），或按 {{key:Enter}} 然后三个点（顶点，然后是两端）。
- `AR`：与 {{cmd:AREA}} 相同，计算一个面积。

### ID

没有别名。`Specify point`；打印其 X 和 Y。

### LIST

别名：`LI`、`LS`。`Select objects`；打印每个对象的类型、图层和主要尺寸。

### MASSPROP

{{cmd:MASSPROP}} 为你所选的面域和闭合对象给出截面特性，合并计算：面积、周长、边界框、形心、绕穿过原点的 X 轴和 Y 轴的惯性矩、惯性积、回转半径、绕形心的相同惯性矩，以及主惯性矩及其轴的方向。面域中的孔洞按孔洞计算。数值以图形单位给出，对于由直线和圆弧构成的轮廓是精确的；椭圆和样条曲线则以短直线段计算，并会说明这一点。报告之后，它会询问是否将其写入文本文件。不闭合的对象会被排除，并会说明数量。

## 视图、文件与其他

### ZOOM

别名：`Z`。

- `Specify corner of window, enter a scale factor (nX) [Extents/All/Window/Previous/Scale/Center]`。单击两个角点即为窗口。`E`、`A` 或 Enter：整个图形。
- `P`（Previous，或工具栏中的{{ui:Previous}}）回到之前的视图，每个标签页最多 10 个视图；一连串滚轮步进或一次平移计为一个视图。
- 像 `2`、`2x` 或 `0.5x` 这样的数字（或 `S` 后接数字）会以屏幕中央为中心放大或缩小该倍数。
- `C` 会询问 `Specify center point` 和 `Enter height or magnification (nX)`。

### PDFATTACH、PDFIMPORT 以及 PDF 命令

别名：`PDFATT` 为 {{cmd:PDFATTACH}}，`PDFIM` 为 {{cmd:PDFIMPORT}}。{{cmd:PDFATTACH}} 会将一页 PDF 放在图形下方（文件、页、插入点、比例、旋转）；{{cmd:PDFIMPORT}} 则将页面的线条、曲线、填充和文字转换为图层上的图形对象，图层以该 PDF 命名，并且可以是真实尺寸、输入的比例，或根据两点和一个实际距离进行缩放。{{cmd:PDFCLIP}} 剪切底图，{{cmd:PDFADJUST}} 设置淡化、对比度、单色或将其关闭，{{cmd:PDFLAYERS}} 切换 PDF 自身的图层，而 {{cmd:PDF}} 则使 CadCraft 重新获取图形底图所用的文件。参见[PDF 底图](topic:pdf-underlay)。

### AUTOCOMPLETE

别名：`AUTOC`。图形自动补全：在没有命令运行时，一个灰色幽灵会显示图形自身的模式所表明的下一步。{{cmd:AUTOCOMPLETE}} 可将其设为 `On` 或 `Off`（也可在设置 › CadCraft 中设置），或 `Show` 显示它现在会建议的内容。**Tab** 将幽灵绘制为一个撤销步骤，**Esc** 则在图形改变之前将其忽略。它在最新的对象中找出三类内容：以相等步长重复绘制两次或更多次的内容的下一个副本（立柱、柱子、楼梯的踢面和踏面）、多段线楼梯的下一级，以及房间或墙链缺失的一侧。在 {{cmd:LINE}} 或 {{cmd:PLINE}} 的过程中，幽灵即为**下一个点**：楼梯的下一级（踢面、踏面、踢面……）、矩形的第四个角、使其闭合的点，或再一个相等的步长。将光标移到其附近并按 **Tab**，如同你在那里单击了一样；然后继续，或按 Enter。它在本计算机上依据规则计算，不使用任何模型。

### AUTOSHEET

别名：`ASH`。自行排布的图纸。{{cmd:AUTOSHEET}} 会获取图形的各部分（你命名的视图、模型中各个独立的部分，或整个模型），选择纸张尺寸（或你给出的尺寸），为每个部分赋予标准比例（所有部分使用同一比例，或每个部分能容纳的最大比例），并将视图按行放置在新图纸上，每个视图下方都带有标题栏和说明（名称和比例）。无法容纳在一张图纸上的内容会获得其自己的图纸。这是一个撤销步骤。它在本计算机上依据规则计算。

### PHOTOSKETCH

别名：`PSK`。将草图照片转为图形。选择一张纸上手绘草图的照片（JPEG、PNG 或 TIFF）。{{cmd:PHOTOSKETCH}} 会找到纸张的四个角，校正透视，采用你指定的纸张尺寸（`Paper`，或最接近的标准尺寸）以及草图的 `Scale`（1 : n），然后将笔迹描成线条、圆弧和圆，每种笔的颜色（黑、红、蓝、绿）对应一个图层。如果找不到纸张的边缘，它会将整张照片作为图纸，并会说明这一点。字母会被忽略。这是一个撤销步骤。它使用经典的图像处理在本计算机上完成，不使用任何模型，也不会发送任何内容到任何地方。另请参见扫描图形相关命令。

### AUTODIM

别名：`ADIM`。按规则自动标注。{{cmd:AUTODIM}} 会根据所选对象（或整个图形）的水平和竖直边缘进行标注：沿你选择的边（`Sides`）形成标注链，其外侧一个总尺寸，每个开口的宽度（共线墙线之间的间隙），每种尺寸孔洞的直径，以及（使用 `Grid` 时）轴网线之间的间距。已经存在的标注不会被重复制作。这是一个撤销步骤。它在本计算机上依据规则计算，不使用任何模型。

### GRIDMOVE

别名：`GM`。移动轴网线会带动整个组。{{cmd:GRIDMOVE}} 会移动一条轴网线（位于名称包含 grid 或 axis 的图层上的线）以及挂在其上的内容：端点位于该线上的墙会拉伸以跟随它，沿其布置的墙整体移动，柱子（位于该线上的块参照和圆）、其编号泡和标签随之移动，而其上各点的标注则测量新的间距。给出两点（只计算跨越该线的部分），或 `Distance`。一个撤销步骤即可将其全部恢复。它在本计算机上依据规则完成。

**制作轴网线。** 轴网线没有单独的对象：轴网线就是轴网图层上的普通直线。制作一个名称包含 grid 或 axis 的图层（例如 `A-GRID`）并将其设为当前图层，绘制一条 {{cmd:LINE}}，并在其一端用 {{cmd:TEXT}} 放置其标记（A、B、1、2 …），若希望有编号泡，则将其放在一个圆内。随后 {{cmd:WALLGRID}}（墙体 › 锁定到轴网线）会将墙锁定到它，而 {{cmd:GRIDMOVE}} 则会连同其上的一切一起移动它。{{cmd:GRID}} 则是另一回事：位于图形后方的虚线绘图栅格。

### DETAILS

别名：`DET`。会找到你的细部。{{cmd:DETAILS}} 保存你公司自己的细部：`Add` 会将本图形的一个块放入列表，`List` 和 `Remove` 管理它，`Find` 则根据所选内容（或你最后绘制的内容）的图层、块名、填充图案和注释中的文字，与每个细部的名称和注释相比较，对它们进行排序，因此窗楣会找到你的窗台泛水。选择一个编号并给出一个点即可放置它。开启 `Hint`（也可在设置 › CadCraft 中开启）后，选中与某个细部相匹配的内容，状态栏中会出现一行提示。该列表保存在此浏览器中，位于本计算机上，搜索的也是这个列表。`Share` 也会将其放入你的“文档”文件夹（`.cadcraft/firm-details.json`，附带每个块所在的图形）：`Pull` 添加团队拥有而你没有的内容，`Push` 添加你拥有而他们没有的内容，`Both` 则两者都做，并且双方都不会删除任何内容。首先请打开“文档”文件夹（{{cmd:DOCUMENTS}}）；当该文件夹是团队云计划文件夹时，整个团队共享同一列表。图库面板中的细部项目有一个**添加到我公司的细部**按钮，可将其放入同一列表。它依据文字在本计算机上计算，不使用任何模型。

### SKETCHFIX

别名：`SKF`。笔绘草图变为精确的几何图形。每次按下并拖动一笔徒手画（笔、鼠标或手指），然后按 Enter。每一笔都会被识别为直线、圆、圆弧、矩形或多段线：近乎水平和竖直的线会被精确地调整为水平和竖直，闭合的圆形笔画会变为圆，具有四个直角拐角的闭合笔画会变为矩形，而笔画的端点会被拉拢，并对齐到图形中已有的端点上。这是一个撤销步骤。它依据规则在本计算机上完成，不使用任何模型。

### SCANATTACH 以及扫描图形命令

别名：`SCA` 为 {{cmd:SCANATTACH}}，`SCS` 为 {{cmd:SCANSCALE}}，`SCL` 为 {{cmd:SCANALIGN}}，`SCD` 为 {{cmd:SCANDESKEW}}，`SCC` 为 {{cmd:SCANCLEAN}}，`SCR` 为 {{cmd:SCANCROP}}，`SCE` 为 {{cmd:SCANERASE}}，`SCT` 为 {{cmd:SCANTRACE}}，`SCI` 为 {{cmd:SCANINFO}}；{{cmd:RASTERSNAP}} 没有别名。它们作用于一张图片，每个都是一个撤销步骤。{{cmd:SCANATTACH}} 插入 PNG、JPEG、TIFF（单页或全部）或作为图片的 PDF 页。{{cmd:SCANSCALE}} 通过拾取的两点和实际距离缩放图纸。{{cmd:SCANALIGN}} 将其移动并转动，使其对齐两点（`Scale the sheet to fit` Yes/No）。{{cmd:SCANDESKEW}} 显示图纸长线的角度，并在你 `Accept` 或给出 `Value` 后将其转动一次。{{cmd:SCANCLEAN}} 将其转为黑白（`Threshold` Auto/Adaptive/Level，`Specks`），然后 `Run`。{{cmd:SCANCROP}} 保留一个窗口。{{cmd:SCANERASE}} 擦除 `Rectangle`、`Polygon` 或 `Lasso`。{{cmd:SCANTRACE}} 将线条和圆弧描到一个新图层上（`Tolerance`、`Window`、`Arcs`、`Leftovers`、`Run`），并报告它找到了什么，以及它以光栅形式留下了什么。{{cmd:SCANINFO}} 列出原始文件及各步骤。{{cmd:RASTERSNAP}} 将捕捉到扫描图纸线条的功能开启或关闭。参见主题“扫描图形与描图”。

### REGEN 和 REGENALL

别名：`RE` 为 {{cmd:REGEN}}，`REA` 为 {{cmd:REGENALL}}。从图形重新构建屏幕上绘制的内容：{{cmd:REGEN}} 为你正在查看的标签页（在图纸上，也包括其视口所显示的模型），{{cmd:REGENALL}} 则为每个标签页、每个分割屏幕窗格以及每个已打开的图形。当脚本或非常大的更改之后画面显得陈旧，或助手编辑了图形时使用它们；图形本身不会被改动，因此无需撤销。

### NAMEDVIEW

别名：`NV`、`VIEWS`。`Enter an option [?/Restore/Save/Window/Delete] <Restore>`，然后是视图的名称。`S` 保存屏幕上的视图，`W` 保存你拾取的窗口，`R` 显示已保存的视图，`D` 删除一个视图，`?` 列出此标签页的视图。以已有的名称保存会替换它；每次更改都是一个撤销步骤。视图属于保存它们的标签页。DWG 和 DXF 文件会保留它们（VIEW 表）；图纸的视图会回到第一张图纸，因为文件并未说明它们属于哪张。

### UNDO 和 REDO

别名：`U` 为 {{cmd:UNDO}}；{{cmd:REDO}} 没有别名。也可使用 {{key:Mod+Z}} 和 {{key:Mod+Y}}。

### LAYER

别名：`LA`。跳转到{{ui:Layers}}面板。

### LINETYPE、LWEIGHT、LTSCALE

{{cmd:LINETYPE}}（`LT`）：`Enter linetype for new objects` —— `ByLayer`、`ByBlock` 或一个名称（`?` 列出它们：Continuous、图形自带的线型，以及 DASHED、HIDDEN、CENTER、PHANTOM、DOT、DASHDOT、BORDER、DIVIDE，并附其 `2`（半）和 `X2`（倍）尺寸）。{{cmd:LWEIGHT}}（`LW`）：新对象的线宽（以毫米计），或 `ByLayer`、`ByBlock`、`Default`。{{cmd:LTSCALE}}（`LTS`）：图形的线型比例（可撤销）。{{cmd:LWDISPLAY}}（`LWT`）：`Show lineweights [ON/OFF]` —— 与状态栏中的{{ui:LWT}}按钮相同。参见[线宽和线型](topic:units-papers-scales#line-weights-and-linetypes)。

### RENAME、LAYMRG、LAYDEL

{{cmd:RENAME}}（`-RENAME`、`REN`）：`Enter object type to rename [LAyer/Block]`，`Enter old name`，然后是新名称；对象或引用随之更新。{{cmd:LAYMRG}}：`Select object on layer to merge or [Name]`，直到按{{key:Enter}}，然后 `Select object on target layer or [Name]` 和 `Y`。{{cmd:LAYDEL}}：`Select object on layer to delete or [Name]`，然后 `Y`：该图层以及其上的每个对象都会被删除（不包括图层 0、DEFPOINTS 或当前图层）。每个命令都是一个撤销步骤。参见[用图层组织图形](topic:layers#rename-merge-and-delete-layers)。

### LAYISO、LAYUNISO、LAYOFF、LAYFRZ、LAYMCUR、LAYON、LAYTHW

通过拾取对象操作图层；也可在{{ui:Layers}}面板的{{ui:Tools}}菜单中使用。{{cmd:LAYISO}}：`Select objects on the layer(s) to be isolated`，然后按{{key:Enter}}：其他所有图层都会关闭。{{cmd:LAYUNISO}} 将它们重新打开。{{cmd:LAYOFF}} 和 {{cmd:LAYFRZ}}：`Select an object on the layer to be turned off`（或冻结），反复进行；`U` 撤回最后一次，{{key:Enter}} 结束。{{cmd:LAYMCUR}}：`Select object whose layer will become current`。{{cmd:LAYON}} 打开所有图层，{{cmd:LAYTHW}} 解冻所有图层。每个命令都是一个撤销步骤。参见[用图层组织图形](topic:layers#work-on-layers-by-picking-objects)。

### LAYWALK

打开图层遍历窗口（也可在{{ui:Layers}}面板中选择{{ui:Tools}} › {{ui:Layer walk}}）：列出图层及其对象数量；{{key:Up}} 和 {{key:Down}} 每次显示一个图层，且不改变图形。{{ui:Select objects}}标记你拾取的对象所在的图层；{{ui:Purge ticked}}删除空图层（一个撤销步骤）；{{ui:Restore on exit}}决定关闭时图层是否保持所示的状态。没有窗口时，它会在命令行中列出数量。参见[用图层组织图形](topic:layers#walk-through-the-layers)。

### LAYERSTATE、LAS、-LAYERSTATE

{{cmd:LAYERSTATE}}（`LAS`）打开{{ui:Layer states}}对话框：已保存状态的列表，一个名称和注释，{{ui:Save current layers}}、{{ui:Rename}}、{{ui:Delete}}，以及带有每个属性复选框（开或关、冻结、锁定、打印、颜色、线型、线宽、在新视口中冻结、打印样式、透明度、图层说明、当前图层）的{{ui:Restore}}，以及{{ui:Turn off layers that are not in the state}}。对话框会说明恢复会改变多少个图层。一个状态会以名称保存每个图层的设置；恢复是一个撤销步骤，并且当前图层永远不会因此被关闭或冻结。`-LAYERSTATE` 会在命令行中询问，供脚本使用：`Layer state option [? / Save / Restore / REname / Delete / DEscribe]`。Save 会询问名称（`?` 列出），名称已被占用时询问 `Replace it?`，然后是注释（无则按 Enter）。Restore 会询问名称、`Properties to restore [All / Choose]`（Choose 接受一个列表，例如 `on, frozen, color`），以及 `Turn off layers that are not in the state? [Yes / No]`。同样的列表也在{{ui:Layers}}面板和{{ui:Layer manager}}中，作为{{ui:Layer states}}下拉列表（选择一个状态即可恢复它；Save current layers as 和 Manage states 位于其末尾）。状态在 DXF 和 DWG 中作为 CadCraft 自己的记录与图形一同保存。参见[图层状态](topic:layers#layer-states)。

### NEW、OPEN、SAVE、SAVEAS、DXFOUT

{{cmd:NEW}} 开始一个空白图形，{{cmd:OPEN}} 打开一个 DWG 或 DXF，每个都在图形上方自己的标签页中打开（未被修改的新图形会被使用，而不是新开一个标签页）。关闭一个有未保存更改的标签页时，会先询问。参见[分割屏幕](topic:split-screen)。

{{cmd:SAVE}}（别名 `QSAVE`，也可用 {{key:Mod+S}}）以图形的格式下载一份副本：若它是从 DWG 打开的则为 DWG，若是从 DXF 打开则为 DXF。新图形使用此浏览器中“另存为”上次选择的格式，否则为 DWG。

{{cmd:SAVEAS}}（也可用 {{key:Mod+Shift+S}}）会打开{{ui:Save a copy as}}对话框：选择{{ui:DWG}}（及其{{ui:Version}}）、{{ui:DXF R12}}，或{{ui:DXF 2000}}中你选定的版本（2000、2004、2007、2010、2013 或 2018），以文本或二进制格式，然后点击{{ui:Save}}。该选择对本图形以及此浏览器中的新图形都会保留。在此保存的图形会以你离开时的视图打开（设置中的{{ui:When a saved drawing opens}}）；DXF 会保留 CadCraft 不绘制的对象：参见[文件：可以打开什么，可以保存什么](topic:files#saving)。

{{cmd:DXFOUT}} 总是下载一份 DXF R12 副本，不会改变 {{cmd:SAVE}} 所用的格式。

参见[文件：可以打开什么，可以保存什么](topic:files#saving)。

### TOUR

别名：`TUTORIAL`。再次开始六步的第一个图形导览。参见[入门](topic:getting-started#prefer-to-be-guided)。

### TOOLBARDOCK

别名：`TBDOCK`。`Toolbar position [Top/Bottom/Left/Right]`。参见[设置](topic:settings#toolbar-position)。

### COMMANDLINE

别名：`CMDLINE`。`Command line [Docked at the bottom/Floating/One line/History lines shown/Command history (F2)]`：使命令行停靠或浮动，使其变为一行，询问要显示多少行历史记录（0 至 12），或打开历史记录。参见[设置](topic:settings#command-line)。

### TOPAREA

`Top area [Standard/Compact]`：图形上方的栏保持原样，或变为紧凑。参见[设置](topic:settings#top-area)。

### POLARANG

`Enter polar angle step in degrees <90>`：{{ui:Polar}}追踪线对齐的步长（大于 0，最多 180）。保存在此浏览器中。

### UNITS

别名：`UN`。长度的书写和输入方式。

- `Enter length format [Scientific/Decimal/Engineering/Architectural/Fractional] <current>`
- Architectural 和 Fractional：`Enter denominator of smallest fraction to display (1, 2, 4, 8, 16, 32, 64, 128 or 256)`。其他格式：`Enter number of decimal places (0 to 8)`。

新标注遵循它。一个撤销步骤。与{{ui:Current settings}}中的{{ui:Length format}}和{{ui:Precision}}相同；参见[英尺和英寸](topic:units-papers-scales#feet-and-inches-and-fractions)。

### GDSIN

别名：`GDS`。查看 IC 版图（GDSII 流文件）：实验室工具，仅用于查看和测量。

- 文件选择器接受一个 `.gds` 文件；若有多个顶层单元，则为 `Enter the top cell to draw`。
- 每个图层和数据类型都会成为一个图形图层（`GDS 1`、`GDS 2/5`），引用和阵列被平铺放置，使用文件中的用户单位（通常为微米）。一个撤销步骤。不进行仿真或检查，也不会将文件写回。

### DIAGRAM

别名：`TEXTDIAGRAM`、`T2D`。由文字生成图表。

- 一个框接受文字（或在命令行中用 `;` 分隔语句的一行）：Mermaid 流程图、PlantUML 组件图、D2 或“从-到”列表。
- `Specify the top left corner of the diagram`，然后是 `Specify the text height`。

块和连接器是图层 `Diagram` 上的普通对象，在命令结束时被选中。一个撤销步骤。参见[根据文字绘制图表](topic:text-to-diagram)。

### OLELIST

别名：`OLES`。DWG 所携带、而 CadCraft 无法自行放置的 OLE 对象。

- 列出每一个：编号、类型、大小、是否保存了图片。
- `Enter an option [Place/eXit] <eXit>`：Place 会询问编号、左下角和宽度，并绘制一个带有该图片的框。一个撤销步骤；所保留的对象不会改变。参见[图片](topic:pictures#objects-from-other-programs-ole)。

### SHXFONTS

别名：`SHX`。你自己的 SHX 字体。

- `Enter an SHX font option [Folder/Files/List/Remove/Reverse/Clear] <List>`

{{ui:Folder}}会读取文件夹中的每个 `.shx`（CadCraft Studio；每次启动时重新读取），{{ui:Files}}接受你选择的文件（浏览器），{{ui:Reverse}}则将一种字体的字母按从后往前的顺序排列。指定了已加载字体的文字样式会以它绘制。参见[用你自己的 SHX 字体绘制文字](topic:shx-fonts)。

### LIMITS

图形的预期大小。

- `Specify lower left corner or [ON/OFF] <current>`：一个点、`ON` 或 `OFF`。
- `Specify upper right corner <current>`。

栅格会填满界限，{{cmd:ZOOM}} All 会显示它们，并且当界限为 ON 时，界限之外的点会被拒绝（`**Outside limits`）。一个撤销步骤；保存在 DWG 和 DXF 中。参见[设置图形界限](topic:drawing-limits)。

### AUNITS

别名：`ANGUNITS`。角度的显示和输入方式。

- `Enter angle format [Decimal degrees/Degrees-minutes-seconds/Surveyor's bearings] <current>`
- `Enter number of decimal places (0 to 8)`，或对于另外两种格式为 `Enter precision`（0 度，2 分，4 秒，或 5 至 8 位小数的秒）。

一个撤销步骤；保存在 DWG 和 DXF 中。与{{ui:Current settings}}中的{{ui:Angle format}}相同。参见[输入和显示方位角与角度](topic:bearings-and-angles)。

### APPLOAD

别名：`AP`；或{{ui:View}} › {{ui:More}} › {{ui:Load application…}}。{{ui:Load applications}}对话框：加载 `.lsp` 例程和 `.dcl` 对话框文件，卸载它们，从历史记录中重新加载它们，以及启动套件。例程中的 `(defun c:NAME …)` 命令随后与其他任何命令一样工作。参见[加载应用程序](topic:load-applications)和[运行 LISP 例程](topic:run-lisp)。

### ALIASEDIT、REINIT

{{cmd:ALIASEDIT}}（或{{ui:View}} › {{ui:More}} › {{ui:Edit aliases…}}）打开你的别名文件（`ALIAS, *COMMAND` 行）；{{ui:Save}}会将其应用。{{cmd:REINIT}}会再次应用它。参见[编辑命令别名](topic:command-aliases)。

### MARKMENU

打开标记菜单，即在指针处的一圈最多八个命令（快捷键为 {{key:Alt+M}}）。在你于{{ui:Settings}} › {{ui:CadCraft}} › {{ui:Marking menu}}中开启它之前，它是关闭的；关闭时输入此命令，命令会说明这一点。参见[标记菜单](topic:marking-menu)。

### OPTIONKEYS

别名：`OPTKEYS`；或{{ui:Settings}} › {{ui:CadCraft}} › {{ui:Option letters}} › {{ui:Edit…}}。打开你的选项字母文件（`COMMAND.OPTION, LETTERS` 行，例如 `ARRAY.PO, P`）；{{ui:Save}}会将其应用，{{cmd:REINIT}}则再次应用。参见[为命令选项设置你自己的字母](topic:option-letters)。

### LISPEDIT

别名：`VLIDE`；或{{ui:View}} › {{ui:More}} › {{ui:LISP editor}}。打开 LISP 编辑器，这是一个与图形并排保持打开的窗口。

- 文本：行号，光标处括号的配对括号会被标出（若无配对则为红色），{{key:Enter}} 会将新行缩进到打开括号之下，{{key:Tab}} 输入两个空格，{{key:Esc}} 则离开文本。
- {{ui:Load into the drawing}}（{{key:Ctrl+Shift+Enter}}）：读取每个表达式，与 {{cmd:APPLOAD}} 对文件的处理方式相同，并使其 `c:` 命令可用。该文件会显示在 {{cmd:APPLOAD}} 的列表中。
- {{ui:Run selection}}（{{key:Ctrl+Enter}}）：对所选的表达式求值，或对光标所在的表达式求值。
- {{ui:Stop}}：结束正在运行的例程。
- {{ui:Console}}：例程所打印的内容，以及每个错误及其所在行；单击错误即可跳转到该处。文本每次运行一个顶层表达式，因此行号属于该表达式，或若在其内部，则为调用错误中所指函数的那一行。
- {{ui:New}}、{{ui:Open}}、{{ui:Save}}（{{key:Ctrl+S}}）：一个 `.lsp` 文件。文本同时也保存在此浏览器中，因此关闭窗口不会丢失它。
- 文本旁边：该例程定义的函数、它调用但此 LISP 尚未具备的函数、它调用但既未在其中定义也不是内置的函数，以及已内置和未内置函数的完整列表。

括号未闭合或字符串未结束的文本不会被运行：该行会被指出。没有逐步调试器、断点或监视窗口。参见[运行 LISP 例程](topic:run-lisp)。

### HELP

别名：`?`。在命令行历史中打印每个命令、其别名以及一行说明。它不会打开本帮助：为此请按{{key:F1}}或单击{{ui:Help}}。

## 选择对象提示

在任何 `Select objects` 提示下：单击对象，用两次单击绘制窗口（从左到右）和窗交（从右到左），或按下并拖动套索（拖动时按{{key:Space}}：窗口、窗交、栅栏），{{key:Shift}}+单击则移除，然后按{{key:Enter}}结束。你也可以输入 `ALL`（全部）、`L`（最后一个对象）、`P`（Previous：上一个命令所用的对象）、`F`（Fence：一条点的线所穿过的对象；`U` 撤回一个点）、`W`（Window）、`C`（Crossing）、`R`（Remove 模式：拾取会将对象移出；提示为 `Remove objects`）以及 `A`（再次 Add）。`?` 列出它们。它们不会显示在提示中。在重叠的对象上按 {{key:Tab}} 会高亮显示下一个；单击即可拾取它。参见[选择对象](topic:select-objects)。

### ACCESS

别名：`AX`。无视觉绘图。{{cmd:ACCESS}} 可开启或关闭无障碍模式（`On`、`Off`），并切换捕捉声音（`Sound`）和语音命令（`Voice`）；它会先说明当前状态。当无障碍开启时，每个命令和结果都会通过你的屏幕阅读器朗读，并且绘图区域有一个键盘光标。帮助主题“无视觉绘图”列出了相关按键。

### DESCRIBE

别名：`DESC`。说明图形包含什么：有多少对象，属于什么种类，有多大，有多少个图层，以及选中了什么。只读；不改变任何内容。

### WHEREAMI

别名：`WHERE`。以图形单位说明光标所在的位置。

### NEARBY

说明光标附近有什么，最近的在前，每项附带其距离和所在的一侧。

### SAYSEL

说明选中了什么，每个对象一句（直线长度、端点和角度；圆的半径和圆心；文字按其所写内容）。

### VOICE

开启或关闭语音命令。它们在本计算机上识别；若浏览器无法做到这一点，除非你在设置中选择浏览器的在线服务，否则语音将保持关闭。

### TOUCHCROSSHAIR

别名：`TCX`。用于以手指绘图的偏移十字光标，使指尖不会遮住你拾取的点。开启时，图形上的一根手指不会拾取：它会移动一个位于手指上方且偏向一侧的十字光标。对象捕捉和追踪都跟随该十字光标。抬起手指不会拾取任何内容，十字光标则保持在原处。要拾取，请按图形角落中的{{ui:Click}}按钮，或用第二根手指点击图形的任何位置。在移动另一根手指时按住{{ui:Click}}以拖动（选择窗口、套索、夹点）。一根手指按住不动，或按下{{ui:Enter}}按钮，即为 Enter。两根手指的平移和缩放与之前相同。靠近底边和远侧边缘时，十字光标会向手指靠拢，因此图形的每个部分都可以到达。笔和鼠标始终直接拾取。

{{cmd:TOUCHCROSSHAIR}} 会说明当前状态，并询问 `ON`、`OFF`、`Auto`（仅当手指是唯一指针时开启，因此带鼠标的计算机上为关闭）、`Distance`（十字光标与手指的距离，24 至 240 像素）或 `Side`（`Left`：向上并向左，适合右手；`Right` 适合左手；按钮会移到另一角落）。同样的选项也在设置 › CadCraft 中，并且在带触摸屏的设备上，状态栏中有一个{{ui:Offset crosshair}}开关。这些选择保存在此浏览器中。

### WHOHAS

说明谁打开了某个图形。在计算机上的 CadCraft Studio 中，打开 DWG 或 DXF 时会在其旁边写入一个小的锁定文件（`Plan.dwg.cclock`：谁、从何时起、哪个版本），在图形打开期间每分钟刷新一次，并在关闭图形时将其删除。打开别人已经打开的图形时，会说明是谁、从何时起，并提供{{ui:Open read-only}}（随后保存时会要求一个新名称）、{{ui:Open anyway}}（另一人会在其下次刷新时得到通知）或{{ui:Cancel}}三个选项。覆盖别人已打开的文件之前会先询问。超过五分钟未刷新的锁定会被视为过期：另一副本已在未保存的情况下关闭，或计算机处于睡眠状态。

对于 DWG，Studio 还会写入其他 DWG 程序所使用的两个锁定文件（`Plan.dwl` 和 `Plan.dwl2`：谁、哪台计算机、何时），并在关闭图形时将其删除。当图形旁边存在另一程序的锁定文件对时，打开它会说明是谁在使用，并提供相同的三个选项；覆盖它之前会先询问。它们的文件绝不会被改动或删除。在设置、文件、“Lock files other programs read”中可以将其关闭。

{{cmd:WHOHAS}} 会询问 `Current`（当前打开的图形）、`File`（选择一个）、`FOlder`（选择一个文件夹：列出其中在某处被打开的每个图形）、`Path`（输入完整路径）或 `Name`（其他人看到的名称；当你已登录时为你的账户名称）。Studio 只能访问你选择的文件夹：对于从未被选择的文件夹中打开的图形，它会提示一次无法将该图形记为已打开；`FOlder` 会选择文件夹，此后在那里锁定即会生效。锁定只是给人看的备注，而不是屏障：其他程序仍然可以写入该文件。在浏览器中没有可以查找的文件夹，命令会说明这一点。

### OVERKILL

删除重复对象，并整理重叠的直线和圆弧，适用于充满重复线条的图形。`Select objects to clean up`，按{{key:Enter}}，然后再次按{{key:Enter}}即可使用所显示的设置进行清理，或先更改其中一项：

- `Tolerance`：两个坐标必须多接近才算相同（起始为 0.000001；0 表示完全相同）。
- `Ignore`：两个对象在其他方面相同但可以不同的特性。输入名称即可切换它：`Color`、`LAyer`、`LType`、`ltScale`、`LWeight`、`THickness`、`TRansparency`，或 `None` / `All`。完成后按{{key:Enter}}。
- `Overlap`：开或关。开启时，沿同一直线重叠的直线会变为一条线（完全位于另一线内部的直线则直接删除），而位于同一圆上重叠的圆弧会变为一段圆弧；闭合一整圈的圆弧会变为圆，位于圆上的圆弧则被删除。
- `Ends`：开或关。开启时，仅首尾相接的同一直线上的直线以及同一圆上的圆弧会变为一段。

每种类型的对象都会检查重复项：当两个对象的几何形状在容差内相同，且其图层、颜色、线型、线型比例、线宽、厚度、透明度和高度都相符（不计你所忽略的项目）时，它们即为重复。直线和开放多段线在反向绘制时也会匹配。绘制顺序中的第一个对象保留，并保留其自身的特性。该命令会报告它检查了多少对象，删除了多少个：重复项、合并的重叠部分、首尾相连的线段。一次 {{cmd:UNDO}} 即可全部撤回。设置一直有效，直到你关闭图形窗口。

它会保留不动的内容：位于锁定图层上的对象和隐藏对象。它不会合并带有高度（Z）的直线（其完全相同的重复项仍会被删除），也不会处理多段线内部的线段（它们不会被精简），也不会处理位于多段线线段上的直线，以及反向绘制的闭合多段线。

### CLEANUP

查找几乎相接的端点，以及几乎水平、竖直、平行或成直角的直线，并修复你选择的那些。别名：无。在正常情况下（有窗口时），{{cmd:CLEANUP}} 会打开它：两个容差字段，**Scan**，发现项列表，以及 **Fix ticked**、**Fix all** 和 **Skip**。没有窗口时（脚本），它会在命令行中按类型列出数量，附带选项 `Gap`、`Angle`、`Kinds`，然后按{{key:Enter}}列出，或输入 `Fixall`。

- gap（间隙）：两个自由端点比间隙更近但并不相等。修复方式：两端都移到两条直线相交的拐角，两端都移到中点，或将任一端移到另一端上。
- stops short / runs past（未到达 / 超出）：一个端点位于另一对象实体的间隙之内。修复方式：将其延伸至该对象，或将其修剪回该对象。
- almost level / almost plumb（近似水平 / 近似竖直）：一条直线，或直线多段线线段，位于水平或竖直角度之内（在当前 UCS 中）。修复方式：绕其中点或绕任一端转动它；与其他直线相接的端点会随之移动。
- almost parallel / almost square（近似平行 / 近似垂直）：一条直线与和它共享一个端点的直线的平行或直角角度之内。修复方式：较短的直线绕共享端点转动。

完全的差异永远不会成为发现项，大于容差的间隙或角度则永远不会被触碰，角度的修正最多为 10°。锁定图层会被报告并保持不动；块内容、链接的图形、样条曲线和椭圆不做检查。多段线的顶点会在保留其相邻线段的凸度的情况下移动。Fix all 是一个撤销步骤。另请参见 {{cmd:OVERKILL}}（重复和重叠）以及 {{cmd:AUDIT}}（损坏的对象）。

### QRCODE

将文字或链接的二维码放置为普通几何图形。别名：无。{{cmd:QRCODE}} 会询问 `Text or link`，然后显示设置，并询问插入点（整个方形的左下角），附有跟随光标的预览，以及旋转角度。在点之前输入或拾取的选项：

- `Ecc`：纠错级别 L、M、Q 或 H（起始为 M）。级别越高，能承受的损坏越多，但二维码也越大。
- `Size`：整个方形的边长，**包括页边距**。开启页边距时，深色部分会变小：对于 29 × 29 的二维码（第 3 版）且 Size 为 30，深色部分的宽度为 30 × 29/37。
- `Module`：改为指定一个小方块的边长。第 3 版的二维码在 Module 1 且无页边距时为 29 × 29。
- `Margin`：二维码周围的 4 个浅色方块，开或关（起始为开）。
- `Outline`：以闭合的多段线代替实心方块。激光雕刻的是填充而不是轮廓，因此雕刻时请保持此项关闭。
- `Invert`：在整个方形（包括页边距）上交换深色和浅色。

文字以 UTF-8 文本保存；制作第 1 至 10 版中能容纳它的最小版本（级别 L 最多 271 字节，级别 H 最多 119 字节）。过长的文字会被拒绝，并给出能容纳的字节数。二维码是当前图层上的一个块参照，其中每行深色方块对应一个实心图形，因此它的打印、导出和雕刻方式与任何图形相同。设置在会话期间保留。

要更改二维码，请选中它并再次运行 {{cmd:QRCODE}}：原文字会被提供，位置、大小和旋转保持不变，新图案在一个撤销步骤中取代旧图案。{{cmd:EXPLODE}} 会将其变为普通的实心图形（之后便无法再更改）。在 DXF 或 DWG 中，二维码是任何程序都可以打开的几何图形；CadCraft 还会随之保存文字和设置，因此文件返回时可以再次更改它。未涵盖：在小尺寸下用手机扫描打印或雕刻的二维码（依赖之前请先测试一个）、汉字模式、微型二维码，以及超过第 10 版的文字。“QR code”是其所有人的注册商标。

另请参见 {{cmd:TEXT}} 和[将图形发送到激光器](topic:laser-cutting)。

### XDLIST

别名：`XDL`。`Select objects`，然后对每个带有扩展数据的对象：其类型和句柄、仍可容纳多少字节，以及按应用名称列出的每一项（一个数字、代码、其种类和值）。CadCraft 自己的记录（以 CADCRAFT 开头的应用名称）也会被列出，并标记为只读。没有扩展数据的对象会被跳过。选择保持不变，因此 {{cmd:XDATA}} 可以使用它。

### XDATA

`Select objects`，`Application name`，然后是 `Add`、`Replace`、`Edit`、`Remove` 或 `List`。

- `Add` 和 `Replace` 会询问项目，直到 `Done`：`String`（文字，最多 255 个字符）、`Real`、`Integer`（-32768 至 32767）、`Long`（32 位整数）、`Point`、`lAyer`（一个已存在的图层名称）、`Handle`（本图形中某个对象的句柄，十六进制）、`Begin` 和 `End`（控制括号，必须成对）。Add 会将项目放在已有项目之后；Replace 则将它们替换为该应用的数据。
- `Edit` 会列出第一个对象的项目，并询问要更改哪一个编号，然后是同类的新值。
- `Remove` 会询问项目编号，或输入 0 以删除该应用的全部数据。

新的应用名称会先被注册（参见 {{cmd:REGAPP}}）；历史记录会说明这一点。一个对象最多可容纳 16,384 字节的扩展数据（XDLIST 会显示剩余量）；超出的更改会被拒绝，并且不会有任何变化。CadCraft 自己的应用名称以及其他程序自己的名称不能写入。一次 {{cmd:UNDO}} 即可撤回数据和注册。扩展数据保存在 DWG 和 DXF 文件中。句柄在图形打开期间保持不变；保存文件时句柄会重新编号，因此需要再次找到某个对象的例程应当保存一个名称或一个键。LISP 读写相同的数据：参见[运行 LISP 例程](topic:run-lisp)。

### REGAPP

`Application name to register`。注册一个名称，以便在其下附加扩展数据；随图形保存（在 DWG 或 DXF 中，它位于应用表中）。单独按 Enter 会列出已注册的名称。LISP 的 `regapp` 也能完成同样的操作。

### DRAWORDER

更改哪些对象绘制在前面。`Select objects to re-order`，{{key:Enter}}，然后是 `Above objects`、`Under objects`、`Front` 或 `Back`（{{key:Enter}} = `Back`）。`Above objects` 和 `Under objects` 会询问参照对象：所选内容会紧接在其中最靠前的对象之前，或紧接在其中最靠后的对象之后。所选对象在它们之间保持自己的顺序。一个撤销步骤。顺序随图形保存在 DWG 和 DXF 中，即对象被写入的顺序。

在屏幕上，每个对象都按图形的绘制顺序绘制，与打开该文件的其他程序绘制它的方式相同：实心填充、宽多段线或文字遮罩会覆盖其后的线条和文字，而位于其前面的内容则会覆盖它。当一条线与一段文字交叉时，两者都会显示。图片和附加的 PDF 页面保持在线条之下。在非常大的图形中，若填充与线条相互重叠并交替超过 256 次，则前 256 次保持其顺序，其余的填充会绘制在线条之下，以保证重绘速度。

从其他程序打开的图形会保留该程序保存的绘制顺序（DWG 和 DXF 2000 及更高版本中的 sort-entities 表），适用于模型空间、每张图纸以及每个块；打开报告会说明这一点。由 CadCraft 保存的图形则将其顺序保存为其对象的顺序。被撤销的删除会将对象放回其在顺序中的原位置，而不是放在所有内容之前。<!-- ORS.4 -->

### TEXTTOFRONT

将开放空间中的文字、标注和引线带到其他一切内容之前：`Text`、`Dimensions`、`Leaders` 或 `All`（{{key:Enter}} = `All`）。一个撤销步骤。若没有可移动的内容，或它们已在最前，它会说明这一点。

### HATCHTOBACK

将开放空间中的每个填充都送到其他一切内容之后，使填充在保存的文件中不再覆盖线条和文字。没有提示。一个撤销步骤。

### ISOLATEOBJECTS

别名：`ISOLATE`。仅显示所选对象：开放空间中的其他一切都会隐藏，直到 {{cmd:UNISOLATEOBJECTS}}。与 {{cmd:LAYISO}} 不同，它作用于你拾取的对象，无论它们位于哪个图层，并且不更改任何图层。隐藏的对象不会被绘制、拾取、捕捉、缩放到或打印，而接受 `ALL` 的命令会略过它们。在对象被隔离的同时你所绘制的内容会照常显示。

这只在本次会话中有效：它的设置不会随图形保存，它也不是一个撤销步骤，再次打开图形时会显示一切。在对象被隐藏时，状态栏会显示一个带有其数量的按钮；单击它即可再次显示它们。

### HIDEOBJECTS

隐藏所选对象，直到 {{cmd:UNISOLATEOBJECTS}}。与 {{cmd:ISOLATEOBJECTS}} 的规则相同：仅限本次会话，不保存，也不是一个撤销步骤。

### HISTORY

别名：`HIST`；或{{ui:View}} › {{ui:More}} › {{ui:History…}}。历史记录面板（CadCraft Studio）：Studio 在你打开和保存此图形时保留在本计算机上的版本，以及从云端打开的图形在云端的版本。对于每一个版本：{{ui:Open}}（在自己的标签页中打开）、{{ui:Restore}}（先询问；当前的图形会被保留）、{{ui:Compare}}（新增、删除和更改的内容，在图形上以颜色显示），以及 {{ui:Name}} / {{ui:Rename}} / {{ui:Remove name}}。{{ui:Name this drawing as it is now}}会以你选择的名称保留图形；已命名的版本永远不会因副本和大小限制而被丢弃，移除名称也绝不会移除该版本。参见[历史记录：版本与所作更改](topic:history#name-a-version)。

### UNISOLATEOBJECTS

别名：`UNISOLATE`、`UNHIDE`。再次显示被 {{cmd:ISOLATEOBJECTS}} 或 {{cmd:HIDEOBJECTS}} 隐藏的每个对象，并说明有多少个回来了。

### LAYLOCKFADE

设置锁定图层上的对象的外观，以及点击是否能到达它们。它会说明当前状态，然后接受：

- 0 至 90 之间的数字：淡化的百分比（起始为 50）。0 则关闭淡化。
- `ON` 或 `OFF`：开或关淡化，保留其数量。
- `Pick`，然后是 `Yes` 或 `No`：在没有任何命令运行时，单击能否选中锁定图层上的对象？`No`（默认）：它们根本无法拾取。`Yes`：单击或窗口会选中它们，以便{{ui:Properties}}可以显示它们；它们仍然无法被更改，而命令自身的 `Select objects` 永远不会选中它们。

无论哪种设置，对象捕捉都能找到锁定图层上的对象。打印永远不会淡化。这两项设置属于你，而不属于图形，并且也在{{ui:Settings}}的{{ui:Locked layers}}下。

### BURST

分解块参照，并保留其属性所表示的内容。`Select block references to burst`，{{key:Enter}}：每个引用都会被块的对象取代，并且每个可见属性的值都会变为该属性自己图层上的普通文字（位于图层 0 上的属性会落在该引用的图层上，与块的其他位于图层 0 上的对象一样）。不可见的属性会被丢弃。块内的块仍为块参照。一个撤销步骤；它会报告被分解的引用以及已转换为文字的属性值。

它会拒绝按名称指定的链接图形（需先绑定它，或用 {{cmd:NCOPY}} 从中复制），并且不影响其他所选对象。对于块参照，{{cmd:EXPLODE}} 会得到相同的对象；{{cmd:BURST}} 则只作用于块参照，并统计属性文字。

### TXT2MTXT

别名：`T2M`。将单行文字合并为一段段落文字。`Select single-line text to join`，{{key:Enter}}，然后是 `Paragraph`（各行连在一起，并按最宽行的宽度换行）或 `Lines`（每段文字仍为其自己的一行）；{{key:Enter}} 采用上次使用的选项。各行按从上到下、再从左到右的顺序排列，沿顶部文字的方向。段落从顶部文字的左上角悬挂，并采用其高度、旋转、样式、图层和颜色。一个撤销步骤。

已经是段落文字的文字、空白文字以及所选内容中的其他对象保持不变，并且命令会说明有多少个。

### NCOPY

将对象从块参照或链接的图形中复制到图形中，而不分解任何内容。`Pick an object inside a block reference or a linked drawing`：离拾取点最近的对象会在其显示的位置被复制，无论它位于多少层块之中；可以继续拾取更多对象，然后按{{key:Enter}}。接下来是 `Base point to move the copies`：按{{key:Enter}}则使副本留在原处，或给出一个基点和第二点。整个命令是一个撤销步骤。

副本会采用其显示所在的图层：块内位于图层 0 上的对象会落在它所在的引用的图层上，而 ByBlock 颜色则变为该引用的颜色。从链接的图形复制时，图层 `Plan|Walls` 会变为 `Plan$0$Walls`（即链接所赋予的名称），并使用该链接图层的颜色、线型和线宽制作。属性的值会作为文字复制。位于锁定图层上的块参照无法被拾取。

### FLATTEN

将所选对象的高度（Z）和厚度设为 0。`Select objects to flatten`，{{key:Enter}}。它还会将所选内容所使用的块定义内部的对象（以及那些块之内的块）压平，因此对这些块的每个引用都会改变；链接的图形保持不变。一个撤销步骤；它会报告有多少对象发生了改变，若没有任何对象具有高度或厚度，它也会说明这一点。

CadCraft 在二维图形中保留第三维的内容包括：圆、圆弧、椭圆、点、文字、块参照、填充、引线和多段线（它们的标高）上的高度，直线两端的高度，以及直线、圆、圆弧、多段线、点和文字上的厚度（与文件中的一样）。{{cmd:FLATTEN}} 恰好清除这些内容。它不会触及三维选项卡上的三维模型、三维面或实体；而倾斜平面上绘制的对象，在文件打开时已被带入图形平面。

### BREAKLINE

绘制一条带有断线符号的直线，用于被截短的视图。它会说明当前的大小和延伸，然后是 `First point of the break line`（或先用 `Size` / `Extension` 更改它们）、`Second point`，以及 `Where the break symbol sits`：沿直线单击，或按{{key:Enter}}取中点。结果是当前图层上的一条多段线：直线，在每个点之外延伸了延伸长度，并带有一个 Z 形的笔画，其高度为大小，长度为大小的一半。

`Size` 和 `Extension` 会作为你的设置被记住（大小起始为两倍的标注文字高度乘以标注比例；延伸起始为大小的一半）。{{key:Enter}} 会重复该命令。

### AUDIT

检查打开的图形是否有损坏并进行修复。对于几乎相接的端点，以及偏离了几分之一度的直线，请参见 {{cmd:CLEANUP}}。{{cmd:AUDIT}} 会检查模型中的每个对象、图纸上的对象和块内部的对象，以及图层表，并按种类列出它所发现的问题：

- 非有限的数字或荒谬地大的数字；
- 没有尺寸的对象：长度为零的直线、半径为零的圆、只有一个点的多段线、没有字母或高度的文字、比例为零的块参照；
- 位于图形中不存在的图层上的对象；指向不存在的块的引用；图形中不存在的文字和标注样式名称以及线型名称；
- 直接或通过其他块而包含自身的块；
- 共享同一标识、键或文件句柄的对象；
- 缺少其测量起点的标注，以及边界不是闭合轮廓的填充。

然后它会询问 `Fix them? [Yes/No]`。`No` 不做任何更改。`Yes` 会在一个撤销步骤中修复所有问题：无法绘制的内容会被删除（错误的数字、没有尺寸、缺失的块、损坏的标注、没有可用边界的填充，以及闭合块环的那个引用）；缺失的图层会被创建；无法识别的样式和线型名称会恢复为默认值；共享的键会被替换。它会打印被删除的对象数量和被修复的对象数量。同样的发现也会出现在问题面板中，每项都有自己的{{ui:Repair}}。

它不会拒绝任何内容，但它只检查 CadCraft 自己绘制的内容：为其他程序保留的数据（三维实体、OLE 对象）不会被打开。

### RECOVER

打开损坏的 DXF 或 DWG。{{cmd:RECOVER}} 会询问文件，读取可以读取的内容而不是拒绝该文件，列出它跳过或假定的内容，然后像 {{cmd:AUDIT}} 选择 `Yes` 时那样检查并修复图形。

- DXF：不属于代码与值对的行会被跳过，直到这些对再次对齐；没有结束的段会被关闭；被截断的文件会读取到截断处；被截断的二进制 DXF 会读取到其最后一个完整的值。当某个段、块或对象仍然无法读取时，它会被省略并被命名，读取则继续跳过它。
- DWG：未能通过检查或无法解码的对象会被省略，丢失的对象列表则通过遍历对象数据重建。

磁盘上的文件不会被改动。恢复的图形以未保存状态打开：请以新名称保存它。若完全无法读取任何内容的文件会被拒绝，并给出原因。

### LEGACYTEXT

将用旧的 8 位越南语字体输入的文字转换为 Unicode。简短名称 `TEXTTOUNICODE` 和 `VNTEXT`。

较早的越南语图形以西文字符保存其文字，只有字体能将其转换为越南文：ABC 字体中的 TCVN3 文字（`.VnTime`、`.VnArial`，以及名称以 `H` 结尾的大写字体），以及 VNI 字体中的 VNI 文字（`VNI-Times`）。在打开图形后，CadCraft 会按其文字样式的字体、对象的字体或段落文字中某段的字体，立即将此类文字显示为其正确的读法；文件中仍保存着旧的字符。

{{cmd:LEGACYTEXT}} 会说明它在每种编码中找到了多少段文字，并询问 `Convert … to Unicode?`。`Yes` 会改写每一段（模型、图纸、块、属性值和属性定义），并为文字样式赋予一个 Unicode 字体（根据旧字体的类型选择 Times New Roman、Arial 或 Courier New），在一个撤销步骤中完成。段落文字内部的格式会被保留。

当没有任何文字使用已知字体（样式丢失了字体名称）时，它会询问 `Read selected texts as [Tcvn3/Vni/None]`：选择编码并选中文字。已经是 Unicode 的文字保持不变。标注文字的覆盖以及多重引线文字不会被转换。

### CONIC

别名：`CON`。绘制一段精确的圆锥曲线弧（椭圆、抛物线或双曲线的一段），作为一个对象。`Start point`、`End point`，然后是 `Apex`：两端切线相交的点。最后，`Point the curve passes through, or [Rho]`：单击一点，曲线即经过它；或输入 `R` 和 0.001 至 0.999 之间的数字；或按{{key:Enter}}保留上一个 rho（首次为 0.5）。Rho 是曲线中部距离起点与终点连线中点的程度，以到顶点之路径的比例计：小于 0.5 为椭圆的一段（顶点位于正方形的角上时为 0.4142，即四分之一圆），0.5 为抛物线，大于 0.5 则为双曲线的一段。

圆锥曲线是一条样条曲线：二阶，三个控制点，权重为 1、w、1，其中 w = rho / (1 − rho)。DXF 2000 和 DWG 将其保留为真正的有理 SPLINE，因此其他程序将它作为样条曲线打开。{{ui:Properties}}会显示其种类和 rho；其夹点可以移动起点、顶点、终点以及 rho（曲线上的夹点）。与所有样条曲线一样，偏移、修剪、延伸、圆角、打断和连接都不能作用于它：请先对其使用 {{cmd:EXPLODE}}。参见[样条曲线和多段线](topic:splines)。

### TWEEN

别名：`TW`。在两条曲线之间制作中间曲线。`Select the first curve`，`Select the second curve`（直线、圆弧、圆、多段线或样条曲线），然后是 `Number of curves in between [Match/Refit]`（1 至 500）。Match 选择一条曲线上的点如何与另一条曲线上的点对应：按 `Parameter`（默认：每条曲线都被调整为与另一条相契合而不改变其形状，中间曲线被精确地混合；两个圆则得到圆）或按 `Length`（沿各自曲线长度处于相同比例的点配对；结果在容差范围内拟合）。Refit 会在你给定的容差范围内，以更少的控制点重新拟合每条新曲线。如果两条曲线的方向相反，则第二条会被转向，以免扭转。新曲线是第一条曲线所在图层上的样条曲线；两条原曲线都保留。

### TEXTPATH

别名：`ARCTEXT`、`TEXTONPATH`。将文字沿曲线排列。`Select a line, arc, circle, polyline, spline or ellipse`，`Enter the text`，文字高度（当当前文字样式有固定高度时跳过），然后是预览和选项：Side（字母位于曲线的上方或下方）、Offset（曲线与文字之间的间隙）、Justify（Left、Center、Right，或 Fit，即将字母分布于整条曲线上）、SPacing（字母之间额外的间距）、Reverse（反向排列），以及在闭合曲线上的 Point（文字在曲线上何处对正；若无此项，则为顶部）。按{{key:Enter}}即可放置。在圆上，文字起始时居中于顶部，从外侧阅读。在开放曲线上，则从左到右阅读。

每个字母都是当前图层上、使用当前文字样式的普通单行文字，并且这些字母构成一个组，因此在开启编组选择时，单击即可选中它们全部。DWG 和 DXF 将其保留为普通文字，它们的打印方式与显示方式相同。如果你更改曲线，它们不会跟随：请删除它们并重新运行该命令。若要更改文字内容，同样如此。从右到左的文字和阿拉伯文字会被拒绝，因为其字母会相连。在多段线的尖锐拐角处，字母在内侧可能会相接或重叠。

### PLINECONVERTMODE

`Enter new value for PLINECONVERTMODE (0 Lines, 1 Arcs)`。{{cmd:SPLINEDIT}}（转换为多段线）和 {{cmd:PEDIT}} 将样条曲线变为多段线的方式。0（通常的设置）给出短直线段，每个节点跨度中的段数由你输入决定。1 则给出圆弧多段线（凸度段）：你输入容差，即曲线与多段线之间允许的最大距离，而圆弧以相切的方式彼此相接，使曲线保持平滑。在相同容差下，圆弧所需的段数要少得多，这正是 CNC、激光和路由器程序所需要的。该设置在本次会话中有效；在精度提示处你也可以输入 `A`（Arcs），在容差提示处输入 `L`（Lines）。

### PLINECONVERTTOL

`Enter the tolerance for converting a spline to arcs (0 = from the spline's size)`。当 {{cmd:PLINECONVERTMODE}} 为 1 时，样条曲线与替代它的圆弧多段线之间的最大距离。0（通常的设置）表示样条曲线尺寸的 0.01%。

### ETRANSMIT

别名：`ARCHIVE`、`ETR`。将打开的图形及其使用的所有内容打包为一个 zip，以便将工作发送给顾问或印刷店：它链接的图形（以及那些图形所链接的图形，直到其尽头）、其图片、PDF 底图、其文字样式所指定的字体文件、其图纸所指定的打印样式表文件，以及一份列出每个文件的报告文本。打包图形内部的路径会被改为相对路径，因此 zip 在另一台计算机上也能按原样打开；已经适用的路径则保持原样书写。你磁盘上的图形不会被改动：打包所用的是一个按 {{cmd:SAVE}} 的方式保存的副本。在 CadCraft 中已加载的链接图形，会保存在打包的图形之内。

在 CadCraft Studio 中，只要程序被允许，文件就会从图形旁边读取。在浏览器中，以及 Studio 不被允许读取的任何内容，对话框会在“Not found: pick them”下列出文件，并附有{{ui:Pick the files}}和{{ui:Pick a folder}}。同名的文件会在你选择的文件夹中的任何位置被找到。找不到的字体仅列在报告中：它们将从打开图形的计算机上读取。若 DWG 的路径必须更改，它将由 CadCraft 的 DWG 写入器重新写入；报告会说明是哪些文件。

### GISIMPORT

别名：`GIS`、`SHPIN`。导入 GIS 数据。选择一个 shapefile（.shp 及其 .dbf，若有 .prj 和 .shx 也一并选择，或选择包含它们的 zip），或一个 GeoJSON 文件。一个对话框会询问：坐标系（使用文件中的数字，或转换为你选择的坐标系：GeoJSON 必需，因为它使用经度和纬度）、比例（一个坐标单位对应的图形单位；起始为图形的单位）、图层（每个文件图层一个图层，或每个字段值一个图层，并带有一个名称前缀），以及属性（每个对象上的扩展数据、块属性、两者都有或都没有，以及哪些字段）。

点变为点，线变为多段线（每个部分一条），面则变为闭合的多段线，即外环和孔洞，可直接用于 {{cmd:HATCH}}。高程不会被保留：图形为二维。扩展数据以应用名称 CCGIS 写为 `field=value` 字符串。块属性使用名为 GIS_ 的块以及该图层的名称，并为每个字段配有一个不可见的属性；点以该块作为其符号，线和面则在其第一个点和中心处放置该块。整个导入是一个撤销步骤。CivilCraft 使用相同的读取器读取同样的文件。

### PREVIEWFILE

别名：`PVF`。选择 DWG 或 DXF 文件，查看每个文件中保存的预览图片，然后打开你想要的那个。保存时会将屏幕上视图的一张小图片写入 DWG 文件（除 2007 之外的所有版本）以及 DXF 2000 及更高版本的文件；可在设置、文件中的“Preview picture in saved files”关闭它。历史记录面板显示它在本计算机上保留的每个版本的图片。其他程序的文件也会显示它们的图片。在文件管理器（Windows 资源管理器、Finder）中显示这些图片的功能尚未构建。
