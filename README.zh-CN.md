<p align="center"><img src="assets/icons/nex-icon-green-gray.svg" alt="Nex" width="128"></p>

<h1 align="center">Nex</h1>

<p align="center">
  <b>终端 Rex 的开源克隆版本</b><br>
  <a href="README.md">English</a> | 简体中文
</p>

<p align="center"><img src="docs/screenshots/main.png" alt="Nex：一个标签页分成两个面板" width="800"></p>

Nex 是 [Rex](https://www.superlogical.com/rex)（Superlogical 出品的终端）的开源克隆版本。它把 Rex 的设计和使用方式带到一个
人人都能阅读、构建和修改的终端里：会话、标签页和分屏在关闭窗口后继续运行，键盘优先的命令面板，以及安静、紧凑的界面。
Nex 基于 [Native Shell](https://nsh.dev) 构建，内部使用 Ghostty 的终端引擎（libghostty-vt）。

- **会话、标签页与分屏。** 会话包含标签页，标签页里的面板可以向右、左、下、上或自动分屏。拖动调整大小、平均分配、
  放大单个面板、交换面板、把面板移到其他标签页。关闭窗口后程序继续运行。
- **Ghostty 终端。** 真彩色、宽字符与组合字符、备用屏幕、括号粘贴、鼠标上报、Kitty 键盘协议、同步输出、
  超链接（OSC 8）、提示符标记（OSC 133）和工作目录（OSC 7）。
- **快。** 每帧只重绘有变化的行，输出再多也只画一次。制表符与方块字符以图形绘制，线条无缝衔接。
- **命令面板。** 按名称或缩写查找所有操作（`splr` → Split Pane Right），并显示快捷键。子页面可以重命名标签页或会话、
  跳转目录、插入路径、切换主题、把面板移到其他标签页。
- **会话切换器。** 输入名称即可过滤、切换或新建会话。
- **查找。** 搜索屏幕与回滚缓冲区，高亮所有匹配。
- **选择与链接。** 按词、按行、矩形选择，选中即复制，Ctrl 点击（⌘ 点击）打开链接。
- **活动状态。** 程序与编码代理可以上报工作中、等待中、出错、完成（OSC 7501）、进度（OSC 9;4）和通知（OSC 9 / 777），
  显示在标签页、面板标题和活动弹窗上，也会发出通知。
- **主题。** Rex 的 Merino Light / Dark 与多款内置主题，主题编辑器，导入 Ghostty 与 iTerm2 主题文件，窗口随主题着色。
- **Windows 上的 Shell。** 可将 PowerShell 7、Windows PowerShell、Nushell 或命令提示符设为默认 Shell，并通过工具栏 + 旁的 ⌄
  或命令面板的 New Tab with Shell… 用任意一个打开标签页。macOS 与 Linux 使用登录 Shell。
- **安全关闭。** 关闭面板、标签页或会话前会说明将结束什么，默认保持运行。

## 安装

macOS（Apple 芯片）：

```sh
curl -fsSL https://huacnlee.github.io/nex/install.sh | sh
```

Windows（x86_64），在 PowerShell 中运行：

```powershell
irm https://huacnlee.github.io/nex/install.ps1 | iex
```

两者都会在校验文件后为当前用户安装最新版本，之后 Nex 会自行更新。需要卸载时，下载脚本并加上 `--uninstall`
（Windows 上为 `-Uninstall`）运行。暂时没有 Linux 安装包，请[从源码构建](CONTRIBUTING.md#commands)。

## 快捷键

macOS 上沿用 Rex 的快捷键。Windows 与 Linux 上 ⌘ 对应 Ctrl+Shift，因此 Ctrl+字母始终交给终端里的程序。
所有快捷键都可以在“设置 → 快捷键”中修改。

| 操作 | macOS | Windows / Linux |
|---|---|---|
| 命令面板 | ⇧⌘P | Ctrl+Shift+P |
| 切换会话 | ⌘K | Ctrl+Shift+K |
| 新建标签页 | ⌘T | Ctrl+Shift+T |
| 向右 / 向下分屏 | ⌘D / ⇧⌘D | Ctrl+Shift+D / Ctrl+Shift+E |
| 放大面板 | ⇧⌘↩ | Ctrl+Shift+Z |
| 关闭面板 | ⌘W | Ctrl+Shift+W |
| 查找 | ⌘F | Ctrl+Shift+F |
| 复制 / 粘贴 | ⌘C / ⌘V | Ctrl+Shift+C / Ctrl+Shift+V |
| 设置 | ⌘, | Ctrl+, |

### 两套键位：Default 与 Omarchy

Nex 有两套键位，在“设置 → 快捷键 → 键位”中选择。**Default** 是上面 Rex 的快捷键。**Omarchy** 使用
[Omarchy](https://omarchy.org) 的 Super 快捷键：窗口对应面板，工作区对应标签页；Default 的快捷键同时保留可用。
Linux 默认使用 Omarchy，macOS 与 Windows 默认使用 Default（Windows 自己占用了大部分 Super 快捷键）。

| 操作 | 按键 |
|---|---|
| 分屏 | Super+Enter |
| 关闭面板 | Super+W |
| 聚焦左、右、上、下的面板 | Super+←/→/↑/↓ |
| 与左、右、上、下的面板交换 | Super+Shift+←/→/↑/↓ |
| 放大面板 | Super+F |
| 变窄 / 变宽 | Super+- / Super+= |
| 变矮 / 变高 | Super+Shift+- / Super+Shift+= |
| 切换到标签页 1–9 | Super+1…9 |
| 把面板移到标签页 1–9 | Super+Shift+1…9 |
| 下一个 / 上一个标签页 | Super+Tab / Super+Shift+Tab |
| 命令面板 | Super+Space |
| 快捷键设置 | Super+K |

## 构建

开发与构建说明见 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 致谢

- Superlogical 的 [Rex](https://www.superlogical.com/rex)，Nex 遵循它的设计。
- [Ghostty](https://ghostty.org) 的 libghostty-vt，终端引擎。
- [Native Shell](https://nsh.dev)，Nex 使用的框架。
- [Lucide](https://lucide.dev)，图标。

Nex 是独立项目，与 Superlogical 及 Rex 作者无任何关联，未获其认可或支持。
