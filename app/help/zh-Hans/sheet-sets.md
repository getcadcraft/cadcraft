---
title: 图纸集
summary: 将多个图形中的图纸汇集到一个编号列表中，根据图纸集填写它们的标题栏，将整个集合发布为一个 PDF，并将图纸集打包为 zip 压缩文件。
keywords: sheet set, sheet set manager, ssm, sheetset, ccsheets, dst, sheet list, sheet index, title block, fields, publish, renumber, archive, etransmit, transmittal, subsets, cover sheet, drawing list, 图纸集, 图纸集管理器, 图纸列表, 图纸索引, 标题栏, 字段, 发布, 重新编号, 归档, 传递单, 子集, 封面图纸, 图形列表
from: 1223e30b
---

## 你将学到的内容

如何从多个图形文件中收集图纸（布局）形成一个**图纸集**，为它们编号并命名，让它们的标题栏自动填写，将整个集合发布为一个 PDF，并将所有内容打包为一个 zip 以便发送。

图纸集存放在一个独立的小文件中，即 `<name>.ccsheets`，位于存放图形的文件夹中。集合文件以该文件夹为起点的路径列出图纸，因此你可以移动或复制整个文件夹。

:::note
要打开文件夹进行读写，需要 Chrome 或 Edge（它们可以让页面在你选择的文件夹中工作），或使用桌面应用。其他浏览器只能以只读方式打开图纸集：你可以查看和发布它，而集合文件会以下载的方式提供，而不是保存。
:::

## 创建图纸集

1. 在左侧面板中找到{{ui:Sheet set}}部分，并打开其{{ui:Set}}菜单。输入 {{cmd:SHEETSET}}（或 `SSM`）也会带你到达那里。
2. 选择{{ui:New set…}}。为该集合命名，如果你愿意，还可以填写项目名称和编号。
3. 选择存放图形的文件夹。集合文件会保存在那里。

稍后要打开某个集合，请选择{{ui:Open set…}}，然后选择同一个文件夹。如果该文件夹中有多个集合，CadCraft 会询问你要哪一个。

## 添加图纸

1. 选择{{ui:Add sheets from a drawing…}}，然后选择文件夹中的一个图形。
2. CadCraft 会在后台读取该图形（它不会在屏幕上打开），并列出其中的图纸。勾选你想要的图纸，然后单击{{ui:OK}}。
3. 选择一张图纸，然后按{{key:F2}}（或{{ui:Rename and renumber…}}），为其赋予编号和标题，例如 `A-101` 和 `Floor plan`。

{{ui:New sheet from template…}}会根据另一个图形中的图纸（其标题栏和视口）制作一个新图形，并以新图纸命名，然后将其添加。该集合会记住你用作模板的图形。

## 整理图纸集

- **子集**用于分组图纸，例如 Architectural › Plans：选择放置它的位置，然后选择{{ui:New subset…}}。
- **顺序**：将图纸拖到列表中的其他位置，或拖到某个子集上以将其移入。使用键盘时，选择图纸并按{{key:Alt+Up}}或{{key:Alt+Down}}。
- **打开图纸**：双击它（或按{{key:Enter}}）。其图形会在其自己的标签页中打开，并位于该图纸上。
- **移除**：选择它并按{{key:Delete}}。图形本身不会被更改。
- **撤销**：{{ui:Undo set change}}和{{ui:Redo set change}}可逐步浏览你在集合中所做的更改。
- **重新编号**：{{ui:Renumber sheets…}}会按列表顺序为每张图纸编号，或只为某个子集的图纸编号：一个前缀、一个起始值和一个步长（`A-` 和 `101` 得到 A-101、A-102 ……）。

每次更改都会立即保存到集合文件中。

## 根据字段编号图纸

不必手动为图纸编号，而是让一条规则根据图纸的字段生成每个编号，这样当图纸移至另一层级或专业时，它会自动获得新编号。

1. 为每张图纸设置字段：选择它，单击{{ui:Rename…}}，然后在{{ui:Fields of this sheet}}中每行写一个字段，例如 `DISCIPLINE = A` 和 `LEVEL = 1`。整个集合共享的字段（例如 `DISCIPLINE = A`）可以放在集合的{{ui:Properties…}}中。
2. 打开面板的菜单，然后单击{{ui:Numbering rule…}}。
3. 编写规则，例如 `{DISCIPLINE}-{LEVEL}{SEQ:2}`。`{SEQ}` 在其他字段读数相同的图纸之间递增，因此第 1 层获得 A-101、A-102，第 2 层则重新从 A-201 开始。`{SEQ:2}` 以两位数字书写；`{SUBSET}` 是图纸所在子集的名称。
4. 选择字段更改时会发生什么：{{ui:Renumber the sheets}}会在每次更改后让编号继续遵循规则；另一种选择则是立即按一次编号。

该规则保存在集合文件中。当它自动重新编号时，请更改图纸的字段，而不是其编号。

## 根据集合填写标题栏

当标题栏的属性使用某个字段的名称作为标记时，其文字会从集合中获取：

| 标记 | 显示内容 |
|---|---|
| `SHEETNUMBER`（或 `SHEET_NO`、`DWG_NO`） | 图纸的编号 |
| `SHEETTITLE`（或 `TITLE`、`SHEET_TITLE`） | 图纸的标题 |
| `SHEETDESC` | 图纸的说明 |
| `PROJECTNAME`（或 `PROJECT`） | 项目名称 |
| `PROJECTNUMBER`（或 `PROJECT_NO`、`JOB_NO`） | 项目编号 |
| `SHEETSETNAME` | 集合的名称 |
| `SHEETINDEX`、`SHEETCOUNT` | “3 of 12”，以及 12 |
| 你自己的字段，例如 `CLIENT` | 你在{{ui:Set fields…}}中为它填写的内容 |

{{ui:Set fields…}}保存项目名称和编号，以及你自己的字段，每行一个，格式为 `NAME = value`。

{{ui:Update drawings}}会将编号、标题和字段写入集合中每个图形的标题栏，并按集合的设定重命名每张图纸的布局标签（默认为编号和标题，例如 `A-101 Floor plan`；{{ui:Set fields…}} › {{ui:Layout tab names}}可更改此设置）。每个图形都会就地保存，并保持其自身的格式和版本。重新编号或重命名图纸后，请再次运行它，标签和标题栏就会随之更新。

## 封面图纸上的图纸列表

在列表中选择封面图纸，然后选择{{ui:Put the sheet list on this sheet}}。一张包含每张图纸（编号和标题，位于其子集之下）的表格会放在该图纸的左上角。{{ui:Update drawings}}和{{ui:Publish to PDF}}会使其保持最新。它是一个块，即 `CC_SHEETLIST`：像任何块参照一样移动它。

## 同时更改多张图纸

单击一张图纸，然后**按住 Shift 单击**另一张，即可选中两者之间（按树形结构显示的顺序）的所有图纸；或**按住 Ctrl 单击**（在 Mac 上为 Cmd+单击）以添加或移除一张。使用键盘时：**Shift+方向键**扩展选择，**Ctrl+A**选中你所在子集的所有图纸，**Esc**则回到单张图纸。在子集上按住 Shift 单击，会选中其中的图纸。面板底部会显示选中了多少张，例如“12 selected”。

选中多张图纸时，菜单会将它们作为一个可撤销的步骤统一处理：

- {{ui:Rename and renumber…}}（或 F2，或 Enter）会为这一批图纸打开一个窗口，标题为“12 sheets”。在所有图纸上值相同的字段会显示该值；值不同的字段会显示*Varies*，且只有在你输入内容时才会更改。标题、说明、修订版本、发布日期、绘制者、审核者以及你自己的字段都可以更改；编号、文件和布局则不可以，因为每张图纸各有自己的编号、文件和布局。若要为每张图纸添加你自己的字段，请在列表中写入 `PHASE = Tender`；若要从所有图纸中移除它，请写入 `PHASE =`，等号后不写任何内容。
- {{ui:Renumber sheets…}}提供*The selected sheets*：它们将按树形结构中的顺序编号。如果某个编号已被选择范围之外的一张图纸使用，则不会有任何更改，历史记录会指出该图纸。
- {{ui:Move selected sheets to a subset…}}和{{ui:Remove}}会一起移动或移除它们。移除不会改变图形。
- {{ui:Publish only the selected sheets}}会生成仅包含这些页面的一个 PDF。

图纸的标题栏通过标记为 `CHECKEDBY`（也可为 `CHECKED_BY`）、`DRAWNBY`、`REVISION` 和 `DATE` 的属性显示字段；{{ui:Update drawings}}会将它们写入。

## 发布图纸集

{{ui:Publish to PDF}}会生成一个 PDF，每张图纸一页，按集合的顺序排列，每页使用该图纸自己的纸张尺寸，并为每张图纸设置一个书签（“A-101 — Floor plan”）。当选中某个子集时，CadCraft 会询问是只发布该子集，还是全部发布。即使你尚未更新图形，PDF 中的标题栏也会根据集合填写；发布不会改变图形本身。PDF 会被下载。

{{ui:Publish to DWG…}}会将每张图纸写为一个独立的 DWG（DWG 2018）：包含模型以及该张图纸，其标题栏根据集合填写，并以其编号和标题命名（`A-101 Level 1 floor plan.dwg`）。选择{{ui:DWG}}，或选择{{ui:DWG + PDF}}以在它们旁边同时生成集合的 PDF。`publish.json` 会列出每个文件及其大小和 SHA-256。当集合所在的文件夹可写（CadCraft Studio，或你在浏览器中选择的文件夹）时，文件会放入名为 `<set name> - published` 的文件夹中；否则它们会作为一个 zip 下载。每个 DWG 中都会包含视口的[图层覆盖](topic:viewport-overrides)。

## 归档图纸集

{{ui:Archive as a zip}}会打包图纸集文件、它所使用的每个图形，以及这些图形所链接的内容（链接的图形，以及它们再链接的图形，还有图片），并保留它们的文件夹结构，同时包含一个列出所有文件的 `Transmittal.txt`。不在集合文件夹中的链接会在其中被列为缺失。链接会先按图形中的路径查找，然后按文件夹中任意位置的文件名查找。

## 图纸集文件

`.ccsheets` 文件是 JSON 格式，可以用任何文本编辑器阅读：

```
{
  "format": "cadcraft-sheetset", "version": 1,
  "name": "Riverside Clinic",
  "properties": { "PROJECTNAME": "Riverside Clinic", "PROJECTNUMBER": "2026-014" },
  "layoutNames": "number-title",
  "sheets": [],
  "subsets": [ { "id": "plans", "name": "Plans", "sheets": [
    { "id": "p1", "file": "plans/Level 1.dwg", "layout": "A-101 Level 1 floor plan", "number": "A-101", "title": "Level 1 floor plan" }
  ] } ]
}
```

路径相对于集合所在的文件夹，文件夹之间使用 `/`。CadCraft 在打开文件时会检查它：绝对路径、没有文件或布局的图纸，或非纯文本的内容都会被省去，历史记录会说明这一点。

## 故障排除

| 你看到的 | 原因 | 解决方法 |
|---|---|---|
| “This folder is read only here” | 浏览器无法写入该文件夹 | 使用 Chrome 或 Edge，或使用桌面应用；在此期间，{{ui:Download the set file}}会保留你的更改 |
| PDF 中缺少某张图纸：“has no layout named …” | 该图纸的布局在其图形中已被重命名或删除 | 打开图形并检查其标签；移除该图纸后重新添加 |
| 标题栏保持为空 | 其属性使用了其他标记 | 将属性标记重命名为上述字段名称（BEDIT） |
| “already has a layout named … so that tab was not renamed” | 同一图形的两张图纸将获得相同的标签名称 | 为其中一张图纸赋予另一个编号或标题 |
