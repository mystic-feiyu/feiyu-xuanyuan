# 肥鱼玄玄 · 桌面版（Windows 单 exe）

`肥鱼玄玄.exe` 是单文件、离线可用的 Windows 桌面程序：内置 WebView2 窗口加载同一份 `app.html`（与根目录 `肥鱼玄玄.html` 内容一致），首页可进入「肥鱼六爻」「肥鱼择日」「肥鱼星盘」三个内置模块，以及 23 个东玄西玄提示词工具（共 27 个功能），右下角「记录」是三个模块互通的人物库；数据保存在本机 `%LOCALAPPDATA%\FeiYuXuanXuan\`（localStorage），不联网。

## 使用

- 直接双击 `肥鱼玄玄.exe`。
- 首次运行会在 `%LOCALAPPDATA%\FeiYuXuanXuan\` 释放 `app.html` 并创建 WebView2 数据目录。
- 如果系统缺少 WebView2 Runtime，会自动改用本机 Edge 的 `--app` 模式打开；两者都没有时会弹窗提示安装 WebView2 Runtime。
- 模块内点左上角「‹」或按 Esc 返回首页；在首页按返回键退出应用。

## 重新构建

需要 .NET 8 SDK（Windows）：

```bat
dotnet restore
dotnet publish -c Release -o publish
```

产物为 `publish\肥鱼玄玄.exe`（自包含单文件，约 68MB，无需安装 .NET 运行时）。

## 文件说明

- `XuanXuan.csproj`：项目文件（WinForms + WebView2，单文件自包含发布）
- `Program.cs`、`MainForm.cs`：窗口与 WebView2 初始化、HTML 释放、Edge 回退
- `app.html`：内嵌的页面（与根目录 HTML 相同）
- `app.ico`、`app.manifest`：图标与 DPI 清单

## 素材说明

图标与鲸鱼娘形象素材来自开源仓库 [TreapGoGo/deepseek-whale-girl](https://github.com/TreapGoGo/deepseek-whale-girl)（鲸鱼娘开源资产库）；本项目为非官方二创，不代表 DeepSeek 官方立场。
