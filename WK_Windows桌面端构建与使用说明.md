# WK Windows 单机桌面版 · 构建与使用说明

## 一、软件定位与核心改造概览

**WK** 基于 Kaneo 二次开发定制，专为 **Windows 单机离线办公场景**（如投标项目管理、研发任务推进）打造，**100% 本地运行、不连接任何外部服务器**：

1. **技术架构**：**Tauri v2（Windows WebView2 原生壳）+ Bun 编译单文件伴随服务 + 嵌入式 PGlite 数据库 + 本机磁盘大附件直存**。
2. **品牌与视觉**：全局启用 **WK** 品牌与专属蓝白圆角图标，默认简体中文，移除云端计费、外部代码仓 Webhook、邮件邀请及多余内部技术信息。
3. **本地解锁密码页**：
   - 首次打开自动静默完成建库与空间初始化，进入简洁的 **WK 本地解锁密码页**。
   - **初始默认解锁密码**：`123456`（进入软件后可在左下角 **「设置 → 密码与备份」** 中随时修改密码）。
   - 左下角侧边栏内置 **「锁定屏幕」** 按钮，离开工位可一键锁屏。
4. **内置项目模板**：
   - 点击侧边栏新建项目时，可选择 **「投标项目标准模板」**（推荐）、**「研发推进模板」** 或 **「通用空白项目」**。
   - **投标项目标准模板**自动预置：
     - **5 个推进阶段**：`待拆解` → `编写与备料` → `交叉核对` → `定稿待投递` → `已开标归档`；
     - **4 个标书自定义字段**：`分册归属`（商务资信 / 技术方案 / 报价文件 / 合册与封标）、`废标红线项`、`开标截止日`、`页码与索引已核`；
     - **6 项标准防废标核查清单任务**（同步支持看板、列表与甘特图排期视图）。
5. **本机附件打开与全量快照备份**：
   - 单文件上传上限放宽至 **2 GB**，所有标书文档、图纸、扫描件直接落盘存储在本机。
   - 点击任务描述或评论中的附件卡片，直接调用 **Windows 系统默认软件**（如 Word / WPS / PDF 阅读器 / CAD）打开。
   - 在 **「设置 → 密码与备份」** 中支持 **「立即备份」** 与 **「打开备份目录」**，一键打包项目数据库与全部附件，方便拷入 U 盘或移动硬盘归档。
6. **防进程残留与防数据损坏**：
   - 采用 **Windows Job Object 内核级父子进程绑定 + 标准输入管道断连监听**双重机制：正常退出时自动执行 `CHECKPOINT` 安全落盘；即使通过任务管理器强制结束进程，伴随引擎也会同步终止，绝不残留后台进程。

---

## 二、两种生成 Windows 安装包（`.exe`）的方式

### 方式 A：免本地配环境 —— 使用 GitHub Actions 云端自动编译（推荐）

无需在自己电脑上安装 Rust、Visual Studio C++ 或 Node 环境，约 8～12 分钟即可直接下载编译好的 `WK_1.0.0_x64-setup.exe`：

1. 在 GitHub 创建一个 **Private（私有）仓库**。
2. 将本源码包解压后推送到该私有仓库的 `main` 分支：
   ```powershell
   git init
   git branch -M main
   git add .
   git commit -m "init WK Windows desktop"
   git remote add origin https://github.com/<你的账号>/<你的私有仓库>.git
   git push -u origin main
   ```
3. 打开仓库顶部的 **Actions** 标签页，等待 **Build WK Windows Desktop (.exe)** 工作流变绿完成（也可点击右侧 **Run workflow** 手动触发）。
4. 点进构建记录底部的 **Artifacts**，下载 **`WK-Windows-x64-Setup`** 即可获得最终 Windows 安装程序。

---

### 方式 B：在本地 Windows 10 / 11 电脑一键编译

若希望在本机离线或内网打包，请先准备以下 4 项基础编译工具（仅打包机器需要，编译出的 `.exe` 发给其他 Windows 电脑使用无需安装任何环境）：

1. **Node.js 24 LTS**：从 `https://nodejs.org/` 下载安装，然后在终端启用 `pnpm`：
   ```powershell
   corepack enable
   corepack prepare pnpm@12.18.0 --activate
   ```
2. **Bun**：在 PowerShell 执行：
   ```powershell
   powershell -c "irm bun.sh/install.ps1 | iex"
   ```
3. **Visual Studio C++ 生成工具**：安装 *Visual Studio 2022 Build Tools*，勾选 **「使用 C++ 的桌面开发」**。
4. **Rust（MSVC 工具链）**：从 `https://rustup.rs/` 下载安装默认 `x86_64-pc-windows-msvc` 工具链。

准备好后，直接双击源码根目录下的 **`一键打包Windows安装包.bat`**（或在 PowerShell 运行 `./scripts/build-windows.ps1`）。编译完成后会自动弹出 `dist-windows` 文件夹，内含生成的 **`WK_1.0.0_x64-setup.exe`** 中文安装程序。

---

## 三、本机数据存放说明

安装并运行 **WK** 后，所有数据默认保存在当前 Windows 用户目录下：

- 数据根目录：`%APPDATA%\WK`（即 `C:\Users\<用户名>\AppData\Roaming\WK`）
  - `pgdata\`：嵌入式数据库文件
  - `attachments\`：上传的所有项目附件原文件
  - `backups\`：在设置页点击「立即备份」生成的全量快照文件夹

换机迁移时，只需将 `%APPDATA%\WK` 整个文件夹复制到新电脑相同位置，再打开 **WK** 即可完整恢复全部项目、解锁密码与附件。

## 四、接入 AI 助手（MCP）

WK 内置 MCP 服务，Claude、Cursor、Kiro 等支持 MCP 的 AI 工具可以通过它查看、创建和修改你的项目与任务。

- 地址：`http://127.0.0.1:19337/api/mcp`（WK 必须正在运行；如果 19337 端口被其他程序占用，WK 会换端口，此时地址也会变化）。
- 登录方式：首次连接时，AI 工具会在浏览器中打开 WK 的授权页面。用 WK 的账户登录（默认 `local@wk.app`）并点击同意即可。
- 只对本机开放，其他电脑无法连接。

配置示例：

- Claude Code：`claude mcp add --transport http wk http://127.0.0.1:19337/api/mcp`
- Cursor / Kiro 等使用 JSON 配置的工具：

```json
{
  "mcpServers": {
    "wk": { "url": "http://127.0.0.1:19337/api/mcp" }
  }
}
```

授权后，AI 工具能以你的身份操作 WK 中的数据。不再使用时，在 AI 工具里删除这个 MCP 服务即可。