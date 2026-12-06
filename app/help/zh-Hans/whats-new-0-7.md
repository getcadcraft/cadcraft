---
title: 0.7 版的新功能（早期版本）
summary: PDF 底图与 PDF 导入，带自动描图的扫描图形，使用 SPLINE、SPLINEDIT 和 PEDIT 的真正样条曲线，标注样式管理器，保留格式的文字，WBLOCK 与你自己的比例，其他程序的三维实体，扫描配准，激光面板，USD 导出，CadCraft Studio 中的历史记录与打印，引导式的第一个图形，工具栏可位于任一侧或以较少行数显示，以及更多面向 AI 助手的功能。
keywords: whats new 0.7, earlier release, release notes, changelog, changes, 0.7, version, new features, pdf, pdfattach, pdfimport, underlay, scan, scanattach, scantrace, trace, raster, rastersnap, spline, splinedit, pedit, dimstyle, dimedit, dimtedit, mtext, formatting, wblock, scalelistedit, scale list, acis, 3d solids, registerscans, register scans, icp, e57, las, laser, grbl, g-code, usd, usdout, history, versions, compare, print, printer, png, svg, plot style, linetype, tour, cheat sheet, command map, toolbar position, toolbar rows, toolbardock, regen, regenall, trackpad, swipe, code page, cyrillic, korean, chinese, japanese, electrical, rcd, p&id, pid, acad.lsp, acaddoc.lsp, support folder, assistants, mcp, units, portuguese, 0.7 版, 新功能, 更新日志, 发行说明, 变更, PDF, 底图, 扫描, 描图, 样条曲线, 多段线, 标注样式, 文字格式, 块写入, 比例列表, 三维实体, 扫描配准, 激光, 历史记录, 打印, 样式表, 线型, 导览, 速查表, 命令对照, 工具栏位置, 工具栏行数, 代码页, 支持文件夹, 助手, 单位, 葡萄牙语
from: 1d6cefd0
---

以下是 CadCraft 0.7 相对于 0.6 的变化。其中许多内容是应 Discord 上的请求而加入的。列表按区域分组，最重要的内容在前。

## 新增

### PDF 与扫描图形

- **将 PDF 页面放在图形下方。** {{cmd:PDFATTACH}}（`PDFATT`）会以其真实尺寸或你输入的比例放置一页。可以捕捉到它的线条、淡化它、将其转为单色（{{cmd:PDFADJUST}}）、对其进行剪切（{{cmd:PDFCLIP}}），并切换 PDF 自身的图层（{{cmd:PDFLAYERS}}）。它会以线条、填充和文字的形式打印，DWG 或 DXF 2000 则会将其保留为指向该文件的链接。用{{ui:Open}}打开 PDF 时会询问是附加还是导入它。参见 [PDF 底图与 PDF 导入](topic:pdf-underlay)。
- **将 PDF 页面转换为图形对象。** {{cmd:PDFIMPORT}}（`PDFIM`）会在以 PDF 命名的图层上生成线条、多段线、圆、圆弧、实体填充和文字，可按真实尺寸、输入的比例，或根据两点和一个实际距离进行缩放，且全部在一个撤销步骤中完成。参见 [导入一页](topic:pdf-underlay#import-a-page)。
- **扫描图形。** {{cmd:SCANATTACH}}可导入 PNG、JPEG 或 TIFF（单页或全部页），或作为图片的 PDF 页面。然后可以通过两点进行缩放（{{cmd:SCANSCALE}}）、对齐（{{cmd:SCANALIGN}}）、根据其自身的长线进行校正（{{cmd:SCANDESKEW}}）、转为黑白并去除杂点（{{cmd:SCANCLEAN}}），还可以裁剪并擦除其中的部分。每个步骤都是一个撤销步骤，原始文件会被保留。参见 [扫描图形与描图](topic:scanned-drawings)。
- **将扫描描成线条和圆弧。** {{cmd:SCANTRACE}}会以你设定的容差，将扫描中的线条绘制为线条和圆弧，放在一个名为 SCAN-TRACE 的新图层上，并保留文字和填充不变。报告会说明它生成了什么、留下了什么，但这并不表示结果正确：请对照图纸进行核查。{{cmd:RASTERSNAP}}可让对象捕捉找到扫描图中的端点、角点和交点。不会向任何地方发送内容，也不使用经过训练的模型。参见 [描图](topic:scanned-drawings#the-trace)。

### 绘图与编辑

- **真正的样条曲线。** {{cmd:SPLINE}}（`SPL`）可通过点绘制曲线，或通过控制点绘制（阶数 1 至 5），并带有端点切线；{{cmd:SPLINEDIT}}（`SPE`）可移动、添加和删除拟合点或控制点，设置权重，闭合、打开、反转，或将样条曲线转换为多段线。DWG 和 DXF 文件中的样条曲线会以样条曲线打开，DWG 和 DXF 2000 则会将它们保存为样条曲线。参见 [样条曲线与多段线](topic:splines)。
- **PEDIT。** {{cmd:PEDIT}}（`PE`）可闭合和打开多段线，将线条和圆弧连接到多段线上，设置统一的宽度，通过顶点拟合曲线或沿顶点拟合样条曲线，并可用 Decurve 将其还原，还能反转，以及一次编辑多个多段线。参见 [编辑多段线](topic:splines#edit-a-polyline)。
- **WBLOCK。** {{cmd:WBLOCK}}（`W`）可将一个块、部分对象或整个图形写入一个新的 DWG 或 DXF，且只包含它们所用的图层、样式和块。参见 [将块或对象写入单独的文件](topic:blocks#write-a-block-or-objects-to-a-file-of-their-own)。
- **REGEN 与 REGENALL。** {{cmd:REGEN}}（`RE`）会根据图形重绘你所在的标签页，{{cmd:REGENALL}}（`REA`）则重绘每个标签页、窗格和已打开的图形。参见 [REGEN 与 REGENALL](topic:commands#regen-and-regenall)。

### 文字与标注

- **文字保留其格式。** 来自其他程序的段落文字会保留每个词的颜色、粗体和斜体、下划线、堆叠分数以及高度：它们会在屏幕和 PDF 中绘制，在编辑文字时保留，并被写回保存。参见 [来自其他程序的段落文字中的格式](topic:text#formatting-inside-paragraph-text-from-other-programs)。
- **标注样式管理器。** {{cmd:DIMSTYLE}}（`D`）可以制作、更改、比较和应用命名的标注样式；更改某个样式会更改使用它的每个标注。{{cmd:DIMEDIT}}（`DED`）可恢复文字、输入新文字、转动文字或倾斜延伸线；{{cmd:DIMTEDIT}}则可将文字左移、右移或移至中心。参见 [命名标注样式](topic:dimension-settings#named-dimension-styles)。
- **你自己的比例。** {{cmd:SCALELISTEDIT}}（`SCALELIST`）可向视口和打印比例列表中添加诸如 1:75 之类的比例；它们会保存在图形中（DWG 和 DXF 2000），来自其他程序的图形则会带来它自己的列表。参见 [比例](topic:units-papers-scales#scales)。
- **其他字母表中的文字。** 以西里尔文、韩文、中文、日文或越南文代码页保存的 DXF 文件，现在会连同其文字一起打开，中文、日文和韩文文字会在 PDF 中打印（打印在首次需要时会获取一个较大的字体）。参见 [字体](topic:text#font)。

### 打印与输出

- **打印样式表的更多设置。** 对每种颜色，样式表现在还可以设置线型、线端和线段连接，以及一种可将实心填充打印为图案线的填充样式；样式表拥有自己的线宽列表和线型比例。参见 [打印样式表](topic:plot-pdf#plot-style-tables)。
- **打印，以及 PNG 和 SVG 文件。** 打印对话框提供{{ui:Print…}}、{{ui:Download PNG}}（300 dpi）和{{ui:Download SVG}}。在 CadCraft Studio 中，它会列出计算机上的打印机、其纸张以及份数。参见 [打印](topic:plot-pdf#print) 和 [图片与 SVG 文件](topic:plot-pdf#picture-and-svg-files)。

### 三维与点云

- **来自其他程序的三维实体。** 图形模型空间中的实体、面域和实体体，会在三维选项卡上以只读方式显示，并且保存为 DWG 时会原样写回。CadCraft 尚未绘制的曲面上的面会被列出，而不是被猜测。参见 [来自其他程序的实体](topic:3d-solids#solids-from-other-programs)。
- **配准多次扫描。** {{cmd:REGISTERSCANS}}（`REGSCAN`）可将从不同位置获取的扫描放入同一坐标框中，方法可以是点对，也可以是输入的目标坐标；使用 ICP 进行细化，将配准结果保存为一个小型项目文件，并将配准后的点云写入一个 LAS 或 E57 文件。参见 [将多次扫描配准为一个](topic:register-scans)。
- **USD 导出。** {{cmd:USDOUT}}，或{{cmd:EXPORT3D}} › {{ui:USD}}，可将三维选项卡中的实体写为 `.usda`、`.usdc` 或 `.usdz`。参见 [将三维模型导出为 USD](topic:usd)。
- **三维选项卡中的计算。** 在三维选项卡的工具需要输入距离的地方，你可以像在命令行中一样输入一个计算式。参见 [输入值中的算术运算](topic:coordinate-entry#arithmetic-in-a-typed-value)。

### 制作

- **将图形发送到激光器。** {{cmd:LASER}}，或{{ui:View}} › {{ui:More}} › {{ui:Laser…}}，会在图形上方打开一个面板：每个图层可以切割、刻痕、雕刻线条、填充形状、雕刻图片，或不发送，并设置其功率、速度和遍数。预览会跟随你的编辑，{{ui:Save G-code…}}会写入 GRBL 激光模式的 G 代码；在 Chrome 或 Edge 中，面板可以描框作业并通过 USB 发送。设置保存在图形中（DWG 和 DXF）。参见 [将图形发送到激光器](topic:laser-cutting)。
- **电气插件中的建筑安装符号。** 数据、电话和电视插座，钥匙开关和定时开关，恒温器，出口标志，探测器，报警按钮和蜂鸣器，风扇，热水器，炉灶，电动汽车充电点，电表和分配箱，以及 RCD 和 RCBO 符号。一个电路可以带有一个 RCD，配电盘表中有 RCD 一列，检查功能会指出没有 30 mA 或更小 RCD 的插座电路。这是规划提醒，而非规范检查。
- **P&ID 插件。** P&ID 可绘制工艺图：带有连接点的符号，工艺线和信号线，标签，管线编号，以及管线、设备、仪表和阀门列表（CSV 或工作簿）和检查。它随 CadCraft 提供，并在你于{{ui:Settings}} › {{ui:General}} › {{ui:Add-ons}}中开启之前处于关闭状态。它是绘图辅助工具，而非工程批准，其文字目前仅提供英文。

### 入门与屏幕

- **引导式的第一个图形。** {{cmd:TOUR}}（或起始卡片上的{{ui:Take the tour}}）会在真实的图形中引导你完成六个步骤：一条线、一个圆、一次移动、一次修剪、一次删除和一个标注。CadCraft 首次在空图形状态下打开时会自动开始。参见 [更喜欢有人引导？](topic:getting-started#prefer-to-be-guided)
- **速查表与命令对照。** [速查表](topic:cheat-sheet)将 40 个日常命令集中在一页上，也提供可打印的 PDF；[命令对照](topic:command-map)则按 A 至 Z 列出命令及其简称。
- **工具栏可位于任一侧。** {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Toolbar position}}：顶部（与之前相同）、底部、左侧或右侧，或输入 {{cmd:TOOLBARDOCK}}。参见 [工具栏位置](topic:settings#toolbar-position)。
- **工具栏行数。** {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Toolbar rows}}：自动换行、2 行或 1 行，适用于 CadCraft 工具栏以及经典绘图和功能区样式。{{key:Shift+Ctrl+F1}}可在它们之间切换，{{key:Ctrl+F1}}可在按钮显示内容之间切换，{{cmd:TOOLBARROWS}}和{{cmd:TOOLBAR}}则可进行设置。起始提示带有一个关闭按钮。感谢 GJoe2 以拉取请求的形式提交此功能。参见 [工具栏行数](topic:settings#toolbar-rows)。

### 在 CadCraft Studio 中

- **历史记录。** {{cmd:HISTORY}}（`HIST`），或{{ui:View}} › {{ui:More}} › {{ui:History…}}：Studio 在你打开和保存图形时保留的副本，以及你从云端打开图形时该图形的云端版本。可以打开或还原其中一个，或比较两者，新增、删除和更改的内容会以颜色显示。参见 [历史记录](topic:history)。
- **acad.lsp 与 acaddoc.lsp。** 在 {{cmd:APPLOAD}} 中选择一个支持文件夹：CadCraft 启动时会加载这两个文件（每个新图形标签页还会再次加载 acaddoc.lsp），之后运行 `S::STARTUP`。参见 [从支持文件夹加载 acad.lsp 和 acaddoc.lsp（Studio）](topic:load-applications#load-acadlsp-and-acaddoclsp-from-a-support-folder-studio)。
- **独立窗口中的打印对话框。** 其标题栏上的一个按钮可将它移入一个可放在另一台显示器上的窗口。参见 [移动对话框](common:arrange-panels#move-a-dialog)。

### 面向 AI 助手

- **按名称使用文件，位于你选择的文件夹中。** 在 CadCraft Studio 中，助手可以按名称打开、保存和打印文件，并将助手所要求的文件交给命令（从文件 INSERT、COUNT 的导出、SAVEAS、PLOT），但只限于你在{{ui:Settings}} › {{ui:CadCraft}} › {{ui:Assistants}} › {{ui:Folders it may use}}下添加的文件夹之内。参见 [允许它使用你所选文件夹中的文件](topic:use-with-ai-assistants#let-it-use-files-in-folders-you-choose)。
- **调用更少。** 助手可以一次输入完整的命令行，在调用之间保持命令打开，按类型和图层统计对象数量而无需列出它们，并且一步完成带有属性值的块放置。
- **无需窗口。** `cadcraft` 命令行可以写入 SVG 打印件，并且一次转换、打印、检查或描述许多文件。MCP 包尚未发布。参见 [无需打开 CadCraft 即可处理文件](topic:use-with-ai-assistants#work-on-files-without-opening-cadcraft)。

## 已更改

- **触控板可以平移。** 在触控板上双指移动，二维视图会跟随它们；捏合和鼠标滚轮可缩放。参见 [鼠标、触控板和触摸](topic:mouse-trackpad-touch)。
- **保留 OLE 对象。** DXF 中嵌入的对象会以其图片或带标签的框显示，并由 DXF 2000 写回保存。DWG 中的对象会被保留，并在你另存为 DWG 时写回，但目前尚未显示。之前它们在保存时会丢失。参见 [来自其他程序的对象（OLE）](topic:pictures#objects-from-other-programs-ole)。
- **新图形的单位**遵循你在{{ui:Settings}} › {{ui:General}} › {{ui:Units}}中选定的单位。

## 已修复

- 打开时为空的图纸，或丢失了某个视口并以整个模型代替的图纸，现在会以其真实的视口打开。与其内容没有链接的图纸会被保留，并且打开报告会说明这一点。
- 较旧代码页中的 DXF 文件曾显示为乱码的西里尔文和韩文文字，现在已能正确读取。
- 来自其他程序的段落文字在打开时会丢失其格式，并在保存时以纯文本写回。

## 所有应用

- **单位。** {{ui:Settings}} › {{ui:General}} › {{ui:Units}}为长度、面积、体积、角度和坡度各提供一个列表，其大小与单位定义给出的精确值相符（美国测量英尺是其自己的单位）。关闭你从不使用的单位，它们就会离开单位列表；选中一个单位，新的工作即以它开始。文件始终保留其自身的单位。在 CadCraft 中，所选单位会在它是图形可以携带的单位时设定新图形的单位；CadCraft 自己的{{ui:Units}}框尚未跟随此开关。图形一旦有了单位，你输入的长度即可带有任何单位的标记。参见 [单位、输入值与单位列表](common:unit-lists)。
- **更紧凑的布局与可收起的面板。** {{ui:Settings}} › {{ui:General}} › {{ui:Layout density}} › {{ui:Compact}}可在屏幕上容纳更多内容（触摸屏和手机保留其大按钮）。每个侧边面板都有一个细窄的标题栏：将其拖动即可停靠或浮动该面板，将其放到另一个面板的标题栏上即可共享一个框架并以标签页显示，将其固定即可滑向边缘，或将其隐藏并从边缘再次调出。参见 [让布局更紧凑](common:arrange-panels#make-the-layout-denser)。
- **对话框可以移动。** 将对话框按其标题栏拖出，使其不遮挡图形；它会回到你离开时的位置。双击标题栏可使其重新居中。参见 [移动对话框](common:arrange-panels#move-a-dialog)。
- **AI 助手的使用案例。** 十个供你自己的助手使用的完整请求（整理图形、打印图纸集、检查图形、向模型提问、汇总工程量、尝试零件变体……），每个都列出了它所调用的工具和所需的权限，并且每个都经过我们的测试重放。应用本身不包含 AI。参见 [AI 助手的使用案例](common:assistants-recipes)。
- **语言。** **Português (Portugal)** 是{{ui:Settings}} › {{ui:General}} › {{ui:Language}}中的新语言。它、**Português (Brasil)**、**Español (México)**和 **Bahasa Indonesia** 现在拥有应用的全部文字，但都是尚未经母语者审阅的草稿。帮助主题仍为英文。
- **CadCraft Studio** 会说明更新检查为何失败（你的系统尚无文件、无网络、签名无效），而不是只显示“Done”；并且在你关闭“新增内容”卡片后，直到出现更新版本之前，不会再次显示它。

## 本版本尚未包含

- **0.7 未经代码签名。** 签名以及 Microsoft Store 包已推迟到 0.8，因为证书验证尚未完成。请对照 getcadcraft.com/download 上每个文件旁的 SHA-256。在 Windows 上，如果 SmartScreen 阻止安装程序，请选择{{ui:More info}}，然后选择{{ui:Run anyway}}。在 Mac 上，首次运行时请右键单击 CadCraft Studio 并选择{{ui:Open}}。CadCraft Studio 尚未在应用商店中提供，也还没有 iPad 或 iPhone 版本。
- {{ui:Units}}中的角度和坡度列表已保存，但目前尚无任何框会读取它们。
- DWG 的 OLE 对象会被保留但不显示，并且 OLE 对象中的图元文件图片不会被绘制。
- 从其他程序读取打印样式表（CTB 文件），需要等待一个样本文件。
- 以 `\M+` 代码写成的较旧亚洲文字可以读取，但尚未在其他程序的文件中核对。
- PDF 底图：页面中的图片在屏幕上显示，但不会被打印；助手的打印会将底图排除在外；其他程序如何读取保存的剪切和比例，尚未在这些程序中核对。
- 历史记录：CadCraft 尚未将其保存发送到云端，因此云端版本是从其他设备和网页保存的。历史记录仅在 CadCraft Studio 中可用。
- Studio 在重新启动后是否保留 acad.lsp 支持文件夹，尚未核对；如果它要求，请在 APPLOAD 中重新选择该文件夹。
- 配准功能只在模拟扫描上测试过，尚未在真实扫描仪的数据集上测试。
- 双指平移只用模拟的触控板事件测试过，尚未在真实触控板上测试。
- {{cmd:PEDIT}}没有“编辑顶点”选项（请使用夹点或特性）。偏移、修剪、延伸、圆角、打断和连接目前还不支持样条曲线；样条曲线的高度（Z）不会被保留。
- 新的段落文字尚不能设置格式代码，并且 SVG 打印会将带格式的文字显示为一种颜色。
- WBLOCK 的“整个图形”选项只写入模型，不写入图纸。当前的标注样式不会保存在文件中：图形打开时会以 Standard 为当前样式。
- 功能区菜单样式尚无图层、颜色或线型列表：请使用{{ui:Layers}}面板和{{ui:Properties}}。
- 点云仍未保存在图形中，也不会被打印；E57 文件最多可打开 600 万个点和 512 MB。
- CadCraft 保存的 DWG 文件尚未在 AutoCAD 本身中核对过。

其余内容请参见[尚未实现](topic:not-built-yet)。
