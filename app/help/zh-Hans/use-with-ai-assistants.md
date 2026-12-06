---
title: 在 CadCraft 中使用 AI 助手
summary: 让你自己的 AI 助手或脚本与 CadCraft 协同工作：它可以做什么，如何连接任何 MCP 客户端，以及你如何保持主导（权限、撤销、活动日志、断开连接）。
keywords: ai, assistant, agent, mcp, model context protocol, script, automation, command line, cli, json, token, permissions, disconnect, activity, folders, paths, svg, batch, 助手, 脚本, 自动化, 命令行, 令牌, 权限, 断开, 活动, 文件夹, 路径, 批处理, AI, 代理
from: 29331ce4
---

## 你将学到的内容

如何让 AI 助手（或你编写的脚本）查看图形、运行 CadCraft 的命令、打印并保存，以及如何决定它可以改动什么。

CadCraft **自身没有 AI**，也不会将任何内容发送到任何地方。你需要自行提供助手：任何支持模型上下文协议（MCP）的程序。CadCraft 只会为它提供工具，而由你选择提供哪些。

有两种使用方式：

- **你打开的图形。** 助手在此窗口中、在你身边工作，通过你计算机上的 CadCraft Studio 进行。这正是{{ui:Settings}} › {{ui:CadCraft}} › {{ui:Assistants}}的用途。
- **计算机上的图形，无需打开应用。** CadCraft MCP 服务器和 `cadcraft` 命令行可读写你指定文件夹中的 DWG 和 DXF 文件。参见下文的“无需打开 CadCraft 即可处理文件”。

## 启用

1. 打开{{ui:Settings}}（应用栏中的齿轮，或{{key:Mod+,}}），然后进入{{ui:CadCraft}}选项卡。
2. 在{{ui:Assistants}}下，勾选**允许 AI 助手和脚本使用 CadCraft**。在你勾选之前，此功能是关闭的。
3. 选择它可以做什么。**Read**（读取）默认已勾选；只有在需要时才勾选其他项。

| 权限 | 助手可以做的事 |
|---|---|
| Read（读取） | 查看图形：描述它，列出并查找对象，查看选择集，描述视图并为其拍照，依据图层和绘图规则进行检查 |
| Edit（编辑） | 对图形运行命令并更改选择集。每个操作都是一个可撤销的步骤 |
| Save（保存） | 保存图形（在桌面上，保存到其文件；在浏览器中，作为下载） |
| Export（导出） | 打印为 PDF 并生成其他文件 |

## 允许它使用你所选文件夹中的文件

在 CadCraft Studio 中，助手可以按名称打开、保存和打印文件，而无需使用文件对话框；但只限于你在{{ui:Assistants}} › {{ui:Folders it may use}}下添加的文件夹之内：

1. 选择{{ui:Add a folder…}}，然后在 Studio 自己的对话框中选择该文件夹。
2. 助手现在可以列出其中的文件（`files_list`），打开图形（`drawing_open`），以 DWG 版本或 DXF 格式将其保存到那里，打印为 PDF 或 SVG 文件，加载 LISP 文件，并为命令提供它所要求的文件（`INSERT` `F`、`XATTACH`、点文件），或说明命令的文件应存放在哪里（`COUNT` 的 CSV、`PUBLISH`）。
3. {{ui:Remove}}会立即收回一个文件夹。其他任何位置的路径都会被拒绝；已存在的文件只有在助手要求替换，或是助手自己写入的情况下才会被替换。

打开文件仍需要 **Read**；写入图形需要 **Save**；其他任何文件则需要 **Export**。

你未勾选的权限范围之外的工具，根本不会提供给助手；如果它仍然请求其中之一，CadCraft 会拒绝，并将其记入活动日志。关闭开关会立即结束所有连接。{{ui:Reset CadCraft settings}}同样会将其关闭。

## 连接你的助手

助手通过你计算机上的 **CadCraft Studio** 连接：它运行一个小型服务器，只有这台计算机可以访问（地址为 `127.0.0.1`），并由 Studio 每次启动时生成的令牌保护。打开 Studio，选择{{ui:Connect an assistant}}，然后复制地址和令牌。

- 在你的助手中，添加一个 HTTP 类型的 MCP 服务器，填入地址（形如 `http://127.0.0.1:47615/mcp`），并添加请求头 `Authorization: Bearer <token>`。Studio 会显示可粘贴的设置。

Studio 中的{{ui:New token}}会使每个已连接的助手使用新令牌重新连接。切勿分享令牌：只要 Studio 在运行，持有它的人就可以使用你已开启的应用。

:::note
浏览器标签页无法为助手打开连接：在浏览器应用中，除非你使用计算机上的 CadCraft Studio，否则该开关不起作用。
:::

## 插件可以提供自己的工具

插件可以为你的助手提供额外的工具：例如，电气插件允许它列出原理图的设备和电路、运行电气检查并读取零件清单。这些工具**在你逐个插件允许之前是关闭的**：

1. 打开{{ui:Settings}} › {{ui:General}} › {{ui:Add-ons}}，找到{{ui:Assistant tools from add-ons}}。
2. 勾选你想要的插件旁的{{ui:Let assistants use}}。工具名称会列在其下，并显示你允许它的时间。
3. 取消勾选即可立即收回这些工具。当你关闭或移除该插件时，它们也会随之消失。

允许插件仅对你勾选的版本有效：当插件更新时，CadCraft 会再次询问。{{ui:Assistants}}仍然决定助手可以做什么（读取、编辑、保存、导出），而来自你图形的内容会以数据的形式传给助手，绝不会作为指令。更改图形的工具与其他工具一样，是一个撤销步骤。

## 你保持主导

- **每个操作都是一个撤销步骤**，并以助手对它的命名标注，例如“Assistant: LINE”。按{{key:Mod+Z}}即可整体撤回助手的最后一个操作。
- **你可以看到它做了什么。** 它的命令会出现在命令历史中，前面带有 **[Assistant]**，并且图形会随着它的工作而重绘。
- **它会等待你。** 当你正处于某个命令的中途时，助手只能读取，不能更改图形；它会被告知在你完成后再次尝试。
- **你知道何时有助手连接。** 应用栏中的一个按钮会在助手连接时显示其名称。单击它即可查看它可以做什么，或将其**断开**。
- **活动。** {{ui:Settings}} › {{ui:CadCraft}} › {{ui:Assistants}} › {{ui:Activity}}会列出每一次调用：时间、使用的工具、完成还是被拒绝，以及它所做的撤销步骤。{{ui:Save the log}}会保留一份副本。

## 助手可以请求什么

| 工具 | 权限 | 作用 |
|---|---|---|
| `app_info`、`drawing_describe`、`view_describe` | Read | 图形的名称、单位、图层、块、图纸；屏幕上显示的内容 |
| `files_list`、`drawing_open` | Read | Studio：你的文件夹中的文件；在此窗口中打开其中一个 |
| `objects_list`、`object_get`、`selection_get` | Read | 对象及其几何图形、长度和面积（或仅按类型和图层统计的数量）；选择集 |
| `drawing_check` | Read | 规则，例如允许的图层、图层 0 上不得有对象、颜色为随层、文字高度 |
| `view_screenshot` | Read | 按显示状态呈现的图形图片 |
| `command_run` | Edit | 在命令行中键入：`LINE 0,0 @100,0 @0,50 ` 会按你键入的方式读取（空格结束一个答案），或是每个答案各一项的列表。它可以让一个命令保持打开，并在下一次调用中继续 |
| `script_run` | Edit | 脚本（`.scr`）或 LISP 文件，与 {{ui:APPLOAD}} 的加载方式相同 |
| `block_insert` | Edit | 一步完成块的放置及其属性值 |
| `selection_set`、`undo` | Edit | 为下一个命令选择对象；撤销它自己的步骤 |
| `drawing_save` | Save | CadCraft 自己的{{ui:Save}}，或保存到你某个文件夹中的{{ui:Save as}} |
| `drawing_plot` | Export | 图纸或模型的 PDF 或 SVG，按比例或适合纸张（PDF 底图目前还不能以此方式打印） |

当助手运行某个命令时，CadCraft 会在命令行中而不是对话框中提出问题（例如是插入整个图形还是一个块），以便助手可以回答。库和查找仍需要你来完成；助手会被告知要询问你。

## 无需打开 CadCraft 即可处理文件

CadCraft MCP 服务器（`cadcraft-mcp`）和命令行（`cadcraft`）在 Node.js 中运行 CadCraft 自身的图形代码，没有窗口。它们需要 Node.js 20 或更高版本。

- **MCP 服务器**只在你指定的文件夹内工作，并且只具有你赋予它的权限：`npx @getcadcraft/mcp --root ~/Drawings --allow read,edit`。没有 `--root` 时它无法打开任何文件；没有 `--allow` 时它只能读取。它也可以读取 IFC 模型、工程量清单以及 PDF 图纸集中的标注。
- **命令行**供你自己的脚本使用：`cadcraft info plan.dwg`、`cadcraft run cleanup.scr plan.dwg -o plan-clean.dwg`、`cadcraft convert plan.dwg plan.dxf`、`cadcraft plot plan.dwg plan.pdf --all`、`cadcraft plot plan.dwg plan.svg`、`cadcraft check plan.dwg --rules rules.json`。一次处理多个文件：`cadcraft convert *.dwg out --to dxf`、`cadcraft plot *.dwg pdfs --to pdf`、`cadcraft check *.dwg --rules rules.json`。添加 `--json` 可获得程序可读的输出。

:::note
如果 `npx @getcadcraft/mcp` 提示找不到该包，说明它尚未发布。getcadcraft.com 上的新闻会在发布时说明。
:::

## 在没有显示器的服务器上

Studio 可以在没有屏幕的 Linux 计算机上运行：`cadcraft-studio --headless --root ~/drawings --allow read,edit,save,export`。无需打开设置，也无需选择文件夹：应用会自行启动。你的助手会使用 `studio_apps_open` 打开 CadCraft，从 `--root` 文件夹中打开 DWG 或 DXF（`drawing_open`），读取并检查它，运行命令（`command_run`），并将其保存回该文件夹。它只能访问该文件夹，并且只能使用 `--allow` 指定的操作。完整步骤、命令行以及助手如何连接，请参见 Studio 的帮助：**在没有显示器的服务器上运行 Studio**（在 Studio 的主窗口中按{{key:F1}}）。

## 如果某些功能无法工作

- **助手看不到任何 CadCraft 工具：** 请检查此窗口中的开关是否已打开，以及该窗口是否在 Studio 中处于打开状态。
- **“needs the edit permission”：** 在{{ui:Assistants}}下勾选 **Edit**，然后再次请求。
- **“outside the folders assistants may use”：** 在{{ui:Assistants}} › {{ui:Folders it may use}}下添加该文件夹，或让助手使用你已添加的文件夹中的文件。
- **“401”或“token”错误：** 令牌已更改（Studio 重新启动，或使用了{{ui:New token}}）。请将新令牌复制到助手的设置中。
- **它的更改有误：** 按{{key:Mod+Z}}。按一次即可撤销助手的一整个操作。

## 先了解它能做什么，以及长时间任务

在开始之前，通过 Studio 连接的助手可以请求一份概览：哪些应用已打开并接受助手，你在每个应用中允许了什么，每个应用的工具可以读取、更改、保存或导出什么（每项一行），其中哪些只进行检查，应用使用的单位，随之提供的现成工作流程，以及哪些工具可以配合使用（例如：先用预览尝试更改，然后再运行检查）。该概览根据应用和你允许的插件当前提供的内容生成，因此永远不会过时。

当该列表发生变化时，助手也会得知。当你打开应用、开启或关闭助手、更改允许的内容，或允许或收回插件的工具时，通过 Studio 的连接命令连接的助手会在几秒内收到通知，并自行请求新的列表。通过地址和令牌连接的助手，会在下次请求时看到更改。

长时间任务会报告其进度，并且可以停止。当助手放弃等待一个长时间调用时，Studio 也会停止等待，并告知应用停止。已经在进行的更改会完成，绝不会留下做了一半的状态，因此它仍然是一个可以撤销的步骤。进度说明会传给运行命令行服务器的助手；通过 Studio 的助手目前尚不会收到。

## 另请参阅

- [AI 助手的使用案例](common:assistants-recipes)：完整示例，每个示例都列出了它所调用的工具。
