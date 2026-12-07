---
title: 0.9 版的新功能（早期版本）
summary: 跟随边界的填充、图层组、分层楼板、带门和窗的二维智能墙、文字样式和格式化文字编辑器、浮动命令行、栅格捕捉、十种绘制圆弧的方法，以及文档面板。
keywords: whats new 0.9, earlier release, whats new, 0.9, release notes, changelog, hatch, associative hatch, hatchedit, pat file, pattern file, layer groups, laygroup, floors, stacked floors, floorlayers, smart walls, wall, door, window, wall tools, text style, style, mtext editor, paragraph text, formatting, floating command line, command line, top area, compact, snap to grid, grid snap, f9, arc, documents panel, check out, uk steel sizes, draw.io, thai text, dxf r12, what's new, changes, 0.8, 0.8.1, version, new features, autocomplete, ghost, tab, sketchfix, photosketch, autosheet, details, gridmove, autodim, tags, redline, merge, git, fossil, access, draft without sight, screen reader, limits, bearings, aunits, shx, diagram, ole, history, compare, in words, properties, feet and inches, stretch, languages, input devices, problems, live, assistants, 0.9 版, 新功能, 发行说明, 更新日志, 变更, 填充, 关联填充, 图案文件, 图层组, 楼层, 智能墙, 门, 窗, 墙工具, 文字样式, 格式化文字编辑器, 浮动命令行, 顶部区域, 栅格捕捉, 圆弧, 文档面板, 签出, 英国钢材规格, 泰文, 语言, 输入设备, 问题面板, 实时, 助手
from: 40e66785
---

以下是 CadCraft 0.9 相对于 0.8.1 的变化。CadCraft 是 CadCraft Studio 0.9 中的二维和三维绘图应用，该 Studio 包含八个应用。0.9 完成了平面绘图，增加了文字样式和真正的文字编辑器，并为屏幕提供了更多空间。

## 新增

### 平面绘图

- **跟随边界的填充。** {{cmd:HATCH}}会链接到限定它的边界。移动、旋转或缩放边界，填充及其图案即随之移动；重塑边界，则会重新计算填充。{{cmd:HATCHEDIT}}（`HE`）可在之后更改填充，并建立或结束这种链接。参见 [填充和填充区域](topic:hatch)。
- **填充图案文件。** 在 {{cmd:HATCH}} 的 `Pick internal point` 提示下，输入 `F`（图案文件）并选择一个 `.pat` 文件。目前只测试过以常用格式编写的文件。
- **图层组。** 在{{ui:Layers}}面板的{{ui:Tools}}中：{{ui:New group}}、{{ui:Add ready-made groups}}、{{ui:Group by name}}和{{ui:Find a layer}}；或输入 {{cmd:LAYGROUP}}（`LG`）。参见 [用图层组织图形](topic:layers#group-layers)。
- **分层楼板。** {{cmd:FLOORS}}（`FLR`），或{{ui:View}}组的{{ui:More}}菜单中的{{ui:Floors…}}。图纸上的视口可以在特性中的{{ui:Floor shown}}下显示某一层楼。{{cmd:FLOORLAYERS}}会将楼层转换为图层，以便发送给他人的文件使用。参见 [在一个图形中分层布置楼板](topic:floors)。
- **二维智能墙、门和窗。** {{cmd:WALL}}（`WA`）、{{cmd:DOOR}}（`DR`）、{{cmd:WINDOW}}（`WN`）以及{{cmd:DELOPENING}}。角、T 形连接和交叉处都会为你自动计算。墙会记录它们如何连接，特性中增加了起点/终点禁止连接、定位线以及可编辑的长度。参见 [绘制二维墙、门和窗](topic:walls-2d)。
- **平面墙的墙工具。** 输入 {{cmd:WALLRECT}}、{{cmd:WALLPOLY}}、{{cmd:WALLARC}}、{{cmd:WALLTRACE}}、{{cmd:WALLDIM}}、{{cmd:WALLOFFSET}}、{{cmd:WALLSPLIT}}、{{cmd:WALLGRID}} 以及其余命令。它们目前还没有工具栏按钮。参见 [二维墙体的形状、剖切、偏移和锁定](topic:wall-tools-2d)。

### 文字

- **文字样式。** {{cmd:STYLE}}（`ST`），或{{ui:Draw}}工具栏上的{{ui:Text style}}：带有字体、高度、宽度系数和倾斜度的命名样式。参见 [用文字样式设置文字的字体和大小](topic:text-styles)。
- **格式化的段落文字编辑器。** {{cmd:MTEXT}}、{{cmd:TEXTEDIT}}，或在文字上双击，都会打开一个文本框，其中包括字体、大小、粗体、斜体、下划线、删除线、颜色、对齐方式，以及度、正负和直径符号，并带有{{ui:OK}}和{{ui:Cancel}}。参见 [设置段落文字格式](topic:format-paragraph-text)。
- **由 draw.io XML 绘制图表。** {{cmd:DIAGRAM}}（`T2D`）也可以读取粘贴的 draw.io XML。参见 [根据文字绘制图表](topic:text-to-diagram)。
- **PDF 打印中的泰文。** 以前它会打印为问号。

### 更多空间与绘图辅助

- **浮动、更薄的命令行与紧凑的顶部区域。** 拖动命令行的把手即可使其浮动，拖动其上边缘可减少行数，{{key:F2}}可打开历史记录。{{ui:Settings}} › {{ui:CadCraft}} › {{ui:Command line}}以及顶部区域的选择提供相同的设置。参见 [设置](topic:settings#command-line)。
- **对象捕捉菜单。** 在状态栏中右键单击{{ui:Snap}}，或输入 {{cmd:OSNAP}}。
- **捕捉到栅格。** 状态栏中的{{ui:Grid snap}}按钮，或{{key:F9}}：当没有对象捕捉获取该点时，拾取的点会被对齐到最近的栅格点。
- **十种方式绘制圆弧，以及继续。** {{ui:Draw}}工具栏上的{{ui:Arc}}或 {{cmd:ARC}}：三点圆弧，起点/圆心/终点系列，以及圆心/起点/终点系列，并且可从最后一条线、圆弧或多段线继续（在起点处按{{key:Enter}}）。
- **文档面板。** {{cmd:DOCUMENTS}}（`DOCS`），或{{ui:View}}组的{{ui:More}}菜单中的{{ui:Documents…}}：为项目文件夹中的每个图形显示修订版本、状态和签出情况。它以居中的对话框打开。参见 [文档](topic:documents)。

### 文件

- **英国钢材规格。** 标准面板中有 976 种截面，可按图纸中的方式输入（例如 `305x165x40 UB`）。
- **南非规范包**（绘图惯例和建筑法规）作为建筑法规插件的规范包提供。其中的数值未经核实。
- **CadCraft 的插件**，按需添加，默认关闭：室内照明设计、芯片设计（从 HDL 到版图）、路由器雕刻、电路仿真、滚子链链轮，以及建筑法规国家规范包。

## 修复

- 移动、旋转或缩放填充时，其图案会被留在原处。
- {{cmd:GRIDMOVE}}会带动仅从轴网线开始的整段平面墙。现在墙体会根据其端点判断。
- 即使关闭了图形界限，栅格也只显示在图形界限之内。
- 侧边面板中的块列表可以滚动；不是块的名称会列出以其开头的块（“Did you mean”）。
- AutoCAD 曾拒绝打开的 DXF R12 文件（“Unknown group 1001 for table”），现在可以在此打开。
- 非常大的文件（约 70,000 个实体及以上）曾因“Maximum call stack size exceeded”而无法打开，现已修复。
- 来自 AutoCAD 2018 及更高版本、且维护版本较高的 DWG 文件，曾因“bad BITLONG code 11”而无法打开，现已修复。
- 在段落文字框中，为选定部分输入的新大小会保留选择。

## 所有应用

为每个带有提示的控件添加工具提示，提供可关闭的起始提示，标签栏在放不下时可滚动，浏览器标签页标题会跟随已打开的图形（`<drawing> - CadCraft | CadCraft`）。{{ui:Settings}} › {{ui:Layout}}现在是一个包含两行选项的下拉列表。{{ui:Settings}}中的语言列表比 0.8 更长。实时协同编辑、图库集合以及重量和温度单位，在 Studio 说明中有描述。

## 诚实的限制

- 段落文字没有项目符号或编号列表、制表符标尺，也没有对齐方式。打印的 PDF 以 Helvetica 排版文字。
- 平面墙是直的，因此圆弧会绘制为短墙。墙工具的社区人工核查尚未完成。
- 图层组不以 AutoCAD 自身的格式写入，因此 AutoCAD 显示为扁平列表。除非你运行 {{cmd:FLOORLAYERS}}，否则其他程序会一起显示所有楼层。
- 文档面板尚未由两个人在真实的共享文件夹上试用。路由器雕刻尚未在任何真实机器上运行。照明估算已对照光子追踪核对，而非其他程序。工程类插件只是检查辅助工具，并不能替代工程师的审查。
- 英语以外的语言都是机器草稿，部分新词仅有英文。

## 更早的版本：0.8 与 0.8.1

以下是 CadCraft 0.8 和 0.8.1 相对于 0.7 的变化。0.8（2026 年 11 月 1 日）增加了基于你自己的图形工作的绘图辅助功能，它们依据你计算机上的规则运行，不使用任何模型；0.8.1（2026 年 11 月 2 日）则修复了其发布后报告的错误。

### 新增

**能够接续你思路的绘图**

- **幽灵提示显示接下来会发生什么。** 在没有命令运行时，一个灰色虚线的幽灵会显示你的图形自身的模式所表明的下一步：以相同间距的下一根立柱、楼梯的下一级、房间缺少的墙。按{{key:Tab}}可将其作为一个撤销步骤绘制，或按{{key:Esc}}将其取消。它只查看最新的对象，因此在大型图形上依然流畅。可在{{ui:Settings}} › {{ui:CadCraft}}中，或使用{{cmd:AUTOCOMPLETE}} `Off` 将其关闭。
- **绘制线条时的下一个点。** 在 {{cmd:LINE}} 或 {{cmd:PLINE}} 的过程中，幽灵即为下一个点：楼梯的下一级、矩形的第四个角，或使其闭合的点。将光标移到其附近并按{{key:Tab}}，如同你在那里单击了一样。
- **笔绘草图变为精确几何图形。** {{cmd:SKETCHFIX}}：用笔、鼠标或手指绘制粗略的线条，每一笔都会变为一条整洁的线、圆、圆弧、矩形或多段线，并捕捉到已绘制的内容。参见 [用笔草绘并获得精确几何图形](topic:sketch-with-a-pen)。
- **草图照片变为图形。** {{cmd:PHOTOSKETCH}}（`PSK`）会在照片中找到纸张，校正透视，应用你给出的纸张尺寸和比例，并将笔迹描到每种笔颜色对应的图层上。字母不会被描出。
- **按规则标注尺寸。** {{cmd:AUTODIM}}（`ADIM`）会沿你选择的边制作连续标注链、总尺寸、开口宽度、孔径，以及（使用 `Grid` 时）轴网间距。它绝不会重复已经存在的标注。
- **移动轴网线，整个系统随之跟随。** {{cmd:GRIDMOVE}}（`GM`）：终止于轴网线的墙会随之拉伸，沿其布置的墙、柱、其编号泡以及标签会一起移动，且其上的标注会测量新的间距。一个撤销步骤。

**图纸、细部与标记**

- **自动排布的图纸。** {{cmd:AUTOSHEET}}会获取你命名的视图（或模型中各个独立的部分），选定纸张尺寸和标准比例，并将视图放置到带有标题栏和名称与比例说明的新图纸上。所有内容仍可编辑。参见 [为我排布图纸](topic:lay-out-sheets-for-me)。
- **在你绘制时提供你公司的细部。** {{cmd:DETAILS}}（`DET`）会保存你自己的细部块。当你选中的内容与其图层、块名和注释中的文字相匹配时，状态栏会予以提示；选取它并放置即可。{{cmd:DETAILS}} › Share 会将你的列表放入“文档”文件夹，并导入你团队添加的内容。设置可关闭这些提示。
- **块上的标记。** {{cmd:TAGS}}定义一个标记（其种类、可取的值、适用的块），将其设置到你所选的块参照上，并将它们列为可保存为 CSV 的明细表。这些定义保存在 DWG 中。参见 [标记](topic:tags)。
- **图形界限。** {{cmd:LIMITS}}为图形设定一个矩形：栅格会填满它，而“全部缩放”会显示它。界限显示为轮廓，并与图纸界限一同保存在 DWG 和 DXF 中。参见 [设置图形界限](topic:drawing-limits)。

**与他人及其他程序协作**

- **将标记转为修订。** {{cmd:REDLINE}}会读取 MarkupCraft 写出的包，并列出每一项更改。逐项接受或拒绝并附上备注；被接受的项会在一个撤销步骤中获得修订云线和修订日志，并且你可以保存一个答复文件，用以在 MarkupCraft 中关闭这些标记。参见 [将标记转为修订](topic:redline-to-revision)。
- **git 和 Fossil 可以合并的图形。** 在{{ui:Settings}} › {{ui:CadCraft}}中开启{{ui:Merge-friendly files}}后，每个对象都会获得一个永不改变的键（文件约大 10%）。`cadcraft merge base ours theirs` 会逐对象合并两人对同一 DWG 或 DXF 的编辑，并且只报告两人更改了同一内容的位置。参见 [合并一个图形的两人编辑](topic:merge-drawings)。
- **用文字说明更改了什么。** 在历史记录中，比较会给出一份通俗的列表：更改的位置、区域的大小、新增、删除或更改的内容，以及被编辑的文字。参见 [用文字说明更改内容](topic:changes-in-words)。
- **方位角与角度。** 在任何需要角度的地方，你都可以输入测量员的方位角，例如 N45°23'30"E，或以度、分、秒输入；AUNITS 设定角度的显示方式。参见 [输入和显示方位角与角度](topic:bearings-and-angles)。
- **你自己的 SHX 字体。** 给 CadCraft 一个 SHX 字体文件夹，指定这些字体的文字样式便会以它们绘制，在屏幕和打印中均如此。参见 [用你自己的 SHX 字体绘制文字](topic:shx-fonts)。
- **由文字生成图表。** {{cmd:DIAGRAM}}可读取 Mermaid 流程图、PlantUML 组件图、D2 或“从-到”列表，并绘制可编辑的块和连接器。参见 [根据文字绘制图表](topic:text-to-diagram)。
- **DWG 中的 OLE 对象。** {{cmd:OLELIST}}会列出 DWG 所携带、而 CadCraft 无法自行放置的 OLE 对象，并可在你指定的位置放置一张图片的副本。参见 [图片](topic:pictures#objects-from-other-programs-ole)。
- **你的计算结果与图形保存在一起。** 计算表和设计依据与类表一同保存在 DWG 中。

**无需视觉的绘图**

- 在{{ui:Settings}}中开启{{ui:Drafting without sight}}（或输入 {{cmd:ACCESS}} 并回答 `On`）。CadCraft 会通过你的屏幕阅读器朗读每个命令和结果，描述图形以及光标附近的内容，让你用键盘移动光标并拾取点，并为每个捕捉和夹点播放声音。在你的浏览器能够识别计算机上的语音之处，还可以语音输入命令。参见 [无视觉绘图](topic:draft-without-sight)。

**所有应用**

- **语言。** 54 种语言；其中十种是新增的（立陶宛语、拉脱维亚语、波斯尼亚语、马拉地语、泰卢固语、阿尔巴尼亚语、南非荷兰语、菲律宾语、斯瓦希里语、乌兹别克语）。英语以外的语言在母语者审阅之前均为机器草稿。
- **输入设备。** 触控板、笔、3D 鼠标、游戏手柄和 MIDI 控制器。
- **工具栏行数与属性表。** {{ui:Settings}} › {{ui:General}} › {{ui:Toolbar rows}}在其他应用中提供自动换行、2 行或 1 行。CadCraft 在{{ui:Settings}} › {{ui:CadCraft}}中保留其自己的设置（参见 [工具栏行数](topic:settings#toolbar-rows)）。共享的属性表位于其他三个应用中，而不在 CadCraft 中。
- **问题面板、实时协作与插件。** 一个在每个应用中都会发出警告的共享问题面板，CadCraft Studio 中一个显示谁在何处的实时视图（参见 [与他人共同编辑一个图形](topic:work-live)），以及插件列表。
- **连接你的 AI。** 从 CadCraft Studio 一次连接所有八个应用，每个应用可设为只读、建议或编辑级别，并附有以通俗语言记录助手所做操作的日志。CadCraft 自身没有 AI，而每个应用中的“询问”功能都会使用你所连接的 AI。

### 0.8.1 中修复的问题

- 在英尺和英寸图形中，特性显示的是 150 而不是 12'-6"。由应用自行读取的字段现在会再次保留其文字。
- 类（classes）部分被误读为错误类型的 DWG 文件（GitHub cadcraft#5）现在可以正确打开。
- 十字光标不再显示在弹出窗口之后。
- Studio 及打包版本可以在运行时切换语言。此前它们仅有英文。尚未在每个平台上测试：如果语言没有改变，请告诉我们。
- **竖向平板**会将多余的网格高度让给画布，并且图纸模式在 760 px 或更小时启动。
- 使用交叉窗口的 STRETCH，以及 LIMITS，曾在 Studio 0.8.0 上被报告存在问题，但在 0.8 网页版中已经是正确的；报告者的安装程序版本较旧。Studio 0.8.1 包含了这些修复。

### 本版本尚未包含

- **0.8 和 0.8.1 未经代码签名。** Windows 可能会发出警告（选择{{ui:More info}}，然后选择{{ui:Run anyway}}）；在 Mac 上，右键单击 CadCraft Studio 并选择{{ui:Open}}。应用商店版本暂缓，iPad 和 iPhone 版本未针对 0.8.1 重新构建。
- **笔绘草图和草图照片**仅在模拟照片和鼠标上测试过，尚未用真正的笔、触摸屏或纸上的手绘草图测试。
- **无视觉绘图**已通过自动检查测试，尚未用屏幕阅读器或盲人测试人员测试。
- **共享细部**尚未经过两人核查，并且以团队云计划文件夹作为“文档”文件夹的功能尚未构建。
- **合并**适用于 CadCraft 的 DWG 和 DXF 文件；对其他应用文件的同样支持尚未构建。
- **跨窗口撤销：** CadCraft 会报告每个已完成的步骤，但 Studio 尚未提供适用于所有应用的单一撤销；每个应用撤销它自己的步骤。
- **DWG 的 OLE 对象**会被保留，但不会在原处绘制。
- **从其他程序读取打印样式表（CTB 文件）**已经构建，但尚未用其他程序的文件核对。
- **连接你的 AI：** Studio 中的一键连接、面向浏览器 AI 的托管连接器、Studio 内你自己的 API 密钥，以及已发布的 MCP 包，均不在本版本中承诺提供。

有关此版本之前的版本，请参见 [0.7 版的新功能](topic:whats-new-0-7)。
