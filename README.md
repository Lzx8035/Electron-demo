# Electron + Next.js 单仓库演示项目

这是一个用于验证“给现有 Next.js 应用增加 Electron 桌面壳”的完整演示项目。Next.js 界面始终只有一份；Electron 应用只负责窗口、预加载桥接、进程通信与桌面原生能力。

针对公司 NexSea monorepo 的实际接入步骤，请阅读：[NexSea Monorepo 接入 Electron 实施指南](./docs/nexsea-electron-integration-guide.md)。

## 快速开始

首次使用先安装依赖：

```bash
bun install
```

日常开发只需运行一条命令：

```bash
bun run dev
```

这个命令会先启动 Next.js，等待网页服务就绪，再自动打开 Electron 窗口。按 `Control + C` 可以同时停止两者。

## 其他常用命令

```bash
bun run dev:web       # 仅运行浏览器版
bun run dev:desktop   # Web 已经运行时，单独启动 Electron
bun run typecheck
bun run build
```

## 生成桌面安装包

桌面壳在生产环境中加载公司的线上 Web 应用，因此生成安装包时必须提供正式的 HTTPS 地址。这个地址会在构建时写入 Electron 主进程，安装后的用户不需要配置环境变量。

### 安装包配置清单

要把 Electron 桌面壳做成用户可以下载和安装的应用，需要准备下面这些内容：

| 项目 | 当前状态 | 说明 |
| --- | --- | --- |
| `electron-builder` | 已完成 | 负责把 Electron 构建产物封装成 macOS、Windows 和 Linux 应用 |
| macOS/Windows 应用 ID | 已提供演示值 | 当前为 `com.nexsea.easyxai.desktop.demo`，正式发布前必须换成公司确定的稳定 ID |
| 产品名称 | 已提供演示值 | 当前为 `EasyXAI Desktop Demo`，正式发布前可改成最终产品名称 |
| 应用图标 | 待提供正式素材 | 当前使用 Electron 默认图标，需要准备 macOS `icon.icns` 和 Windows `icon.ico` |
| 打包文件白名单 | 已完成 | 安装包只包含编译后的 `out`、应用清单和 Electron 运行时，不复制 Next.js 页面源码 |
| 生产 Web 地址 | 已完成构建机制 | 通过 `EASYXAI_WEB_URL` 在构建时写入，只允许正式发行版使用 HTTPS |
| `pack` / `dist` 脚本 | 已完成 | 支持本地未封装应用、默认发行、macOS 发行和 Windows 发行 |
| macOS `.dmg` 配置 | 已完成基础配置 | 可以生成 `.dmg` 和 `.zip`，正式发布还需要签名与 notarization 公证 |
| Windows NSIS 配置 | 已完成基础配置 | 可以生成可选择安装目录的 `.exe` 安装程序和免安装版本 |

对应配置主要位于：

```text
apps/desktop/electron-builder.yml
apps/desktop/package.json
apps/desktop/build/
apps/desktop/scripts/require-production-url.ts
```

打包文件白名单当前为：

```yaml
files:
  - out/**/*
  - package.json
```

因此安装包包含 Electron 主进程、预加载脚本和必要运行时，不会再复制一份 `apps/web` 源码。生产环境页面由写入安装包的公司 HTTPS 地址提供。

### macOS

```bash
EASYXAI_WEB_URL=https://app.example.com bun run desktop:dist:mac
```

完成后可以在下面的目录找到 `.dmg` 安装包和 `.zip` 压缩包：

```text
apps/desktop/release/
```

用户下载 `.dmg` 后打开，将应用拖入“应用程序”目录即可安装。

### Windows

推荐在 Windows 电脑或 Windows CI 环境中执行：

```powershell
$env:EASYXAI_WEB_URL="https://app.example.com"
bun run desktop:dist:win
```

完成后可以在 `apps/desktop/release/` 找到 NSIS `.exe` 安装程序和免安装版本。

### 只生成未封装应用

需要快速检查应用内容、不需要 `.dmg` 或 `.exe` 时，可以执行：

```bash
EASYXAI_WEB_URL=https://app.example.com bun run desktop:pack
```

如果只想在本机查看打包后的 `.app`，可以使用专门的 localhost 预览命令：

```bash
bun run dev:web
```

保持 Web 服务运行，再打开另一个终端执行：

```bash
bun run desktop:pack:local
```

这个命令只允许 `http://127.0.0.1:3000`，不会放宽正式发行命令的 HTTPS 限制。生成的应用仍依赖本机 Web 服务；关闭 `bun run dev:web` 后，它将无法加载页面。

### 发行命令

| 命令 | 作用 |
| --- | --- |
| `bun run desktop:pack` | 生成未封装应用目录，用于本机检查 |
| `bun run desktop:pack:local` | 生成加载 localhost 的 macOS 应用目录 |
| `bun run desktop:dist` | 按当前系统生成默认发行产物 |
| `bun run desktop:dist:mac` | 生成 macOS `.dmg` 和 `.zip` |
| `bun run desktop:dist:win` | 生成 Windows NSIS 安装程序和免安装版 |

如果没有设置 `EASYXAI_WEB_URL`、地址无效，或者使用的不是 HTTPS，发行命令会直接停止，避免生成无法加载业务页面或安全配置错误的安装包。

当前打包配置使用 Electron 默认图标，仅适合内部验证。正式发布前应在 `apps/desktop/build/` 放入符合 electron-builder 规格的 macOS `icon.icns` 和 Windows `icon.ico`，并更新产品名称、`appId` 和版权信息。

### 正式对外发布前

未签名安装包可以用于内部测试，但用户下载安装时可能遇到 macOS Gatekeeper 或 Windows SmartScreen 警告。正式分发还需要：

- Apple Developer ID 证书、Hardened Runtime 和 macOS notarization 公证
- Windows 代码签名证书
- 正式应用图标与稳定的应用 ID
- 安装包下载页面或企业分发渠道
- 自动更新策略以及 Electron/Web API 版本兼容策略

macOS 安装包通常应在 macOS 构建，Windows 安装包最好在 Windows 或 Windows CI runner 构建。

浏览器访问 `http://127.0.0.1:3000` 时页面显示浏览器模式；Electron 窗口中则显示桌面模式。

## 目录职责

- `apps/web`：Next.js App Router 界面，由浏览器与 Electron 共用。
- `apps/desktop`：Electron 主进程、预加载脚本、进程通信、窗口生命周期和导航策略，不包含 React 页面。
- `packages/shared-types`：Web 与 Electron 共享的桌面 API 类型，以及集中管理的通信频道常量。

## 桌面版比网页版多什么

浏览器版和 Electron 桌面版使用同一份 `apps/web` Next.js 页面。区别在于 Electron 会通过安全的 `window.desktop` API 给页面增加受控的操作系统能力。

| 功能 | 普通浏览器版 | Electron 桌面版 |
| --- | --- | --- |
| 使用 Next.js 页面 | 支持 | 支持，和浏览器共用同一份 UI |
| 原生文件选择窗口 | 受浏览器能力限制 | 支持 |
| 获取用户选择文件的绝对路径 | 不支持 | 支持 |
| 拖入本地文件并安全解析路径 | 受浏览器限制 | 支持 |
| 受控读取本地文本文件 | 不支持直接读取任意路径 | 支持经过主进程校验的读取 |
| 获取桌面应用版本 | 不支持 | 支持 |
| 获取操作系统、架构和运行时版本 | 信息有限 | 支持 Electron、Chrome、Node.js 和系统信息 |
| 外部链接安全控制 | 普通网页导航 | 由 Electron 拦截并使用系统浏览器打开 |
| 独立桌面窗口 | 不支持 | 支持 |
| 安装为 macOS `.app` | 不支持 | 支持 |
| 生成 `.dmg` / Windows `.exe` | 不支持 | 已配置 |
| preload + IPC 桌面桥接 | 不存在 | 支持，且页面不能直接访问 Node.js |

当前 Demo 已经可以在桌面版中：

- 打开 macOS/Windows 原生文件选择窗口。
- 选择 `.txt`、`.md`、`.json` 或 `.csv` 文件。
- 显示文件名、绝对路径、文件大小和扩展名。
- 通过 Electron 主进程读取文件并显示文本预览。
- 拖入本地文件，并通过 `webUtils.getPathForFile()` 获取真实路径。
- 显示操作系统、CPU 架构以及 Electron、Chrome、Node.js 版本。
- 显示桌面应用版本。
- 使用系统默认浏览器打开外部 HTTPS 链接。
- 拦截外部导航，防止外部网站替换 Electron 主页面。

这些能力都经过固定的数据流：

```text
Next.js 页面
  → window.desktop
  → preload 预加载桥
  → 固定 IPC channel
  → Electron main 主进程
  → 操作系统能力
```

普通浏览器中不存在 `window.desktop`。页面仍可正常使用，但桌面功能按钮会禁用，并提示桌面 API 只能在 Electron 中使用。

目前尚未实现、但后续可以根据 EasyXAI 产品需求增加：

- 原生“另存为”和后台下载。
- 系统通知与任务完成提醒。
- 系统托盘与菜单栏入口。
- 单实例应用。
- `easyxai://` 自定义协议和深链接。
- 开机启动与自动更新。
- 本地工作区、Git、MCP 或 Agent 本地能力。

本地工作区、Git、命令执行和 Agent 文件操作属于高权限能力，需要额外的授权范围、用户确认、审计和安全评审，不应直接作为通用 API 暴露给线上页面。

## 架构与安全边界

```text
Next.js 页面（渲染进程）
  → window.desktop
  → 隔离环境中的预加载脚本
  → ipcRenderer.invoke（固定频道）
  → ipcMain.handle（校验输入）
  → Electron / Node.js 原生能力
```

页面渲染进程不能直接使用 Node.js 或 Electron。窗口启用 `nodeIntegration: false`、`contextIsolation: true`、`sandbox: true`。预加载脚本只暴露按领域分组的有限 API，不暴露完整的 `ipcRenderer`，页面也不能自定义通信频道。

开发时桌面壳加载 `http://localhost:3000`。发行时通过 `EASYXAI_WEB_URL=https://your-company.example` 把指定的线上 HTTPS Web 地址写入构建产物。正式接入公司项目时，应使用 CI 中受保护的构建变量提供这个地址，不能让最终用户随意指定。

## 桌面 API

- `app.getVersion()`
- `files.selectTextFile()`
- `files.readTextFile(path)`
- `files.getPathForFile(file)`
- `files.inspectDroppedFiles(paths)`
- `system.getInfo()`
- `system.openExternal(httpsUrl)`

文件功能只接受 `.txt`、`.md`、`.json`、`.csv`，文件最大为 5 MB。拖入的标准 `File` 对象由预加载脚本中的 Electron `webUtils.getPathForFile()` 解析真实路径，没有使用新版本中已不可靠的旧 `file.path`。路径随后交给主进程校验扩展名、文件类型和大小，再读取元数据或内容。页面预览最多显示 20,000 个字符。

外部导航由 `setWindowOpenHandler` 和 `will-navigate` 拦截。不是当前应用来源的地址，只能通过系统浏览器打开，并且只允许 HTTPS 协议。

## 验证清单

第一阶段：

1. 执行 `bun run dev:web`，在浏览器中确认页面显示浏览器模式，桌面功能按钮处于禁用状态。
2. 执行 `bun run dev`，确认 Electron 自动打开并显示桌面模式和应用版本。
3. 在开发者工具中确认页面无法访问 `require`、`process` 或 `ipcRenderer`。

第二阶段：

1. 选择允许的文本文件并查看元数据和预览。
2. 拖入允许类型文件，点击列表项切换预览。
3. 尝试不允许的扩展名或超过 5 MB 的文件，确认 UI 显示错误。
4. 查看系统版本信息，并确认文档链接在系统浏览器打开。

## 工具选择

使用 `electron-vite` 编译 Electron 主进程和预加载脚本。因为页面完全由 Next.js 提供，不需要 Electron 自己维护另一套渲染页面，所以这种方案配置较少。Next.js 仍然使用自己的工具链独立开发和构建。根任务由 Turborepo 管理，`concurrently` 配合 `wait-on`，保证 Electron 只在 Next.js 开发服务可以访问后启动。

## 尚未包含的生产能力

- 正式品牌应用图标、代码签名与 macOS 公证
- 自动更新、崩溃上报、协议注册和单实例锁
- CSP 与生产域名证书/权限策略的最终加固
- Electron 与线上 Web 的 API 版本兼容策略和灰度发布机制
- 把 Next.js standalone 产物放进安装包的替代发布模式

## 接入大型 Next.js monorepo

不要复制现有 Web 界面，只新增桌面应用和共享 API 包。这个演示项目已经与公司的基础工具保持一致，使用 Bun workspace 和 Turborepo。加载线上页面时必须固定允许的 HTTPS 来源，严格限制预加载 API，并通过 `apiVersion` 协调 Web 与桌面壳的能力版本。如果未来要求 Web 与桌面版本锁定，或者需要部分离线运行，再评估把 Next.js `standalone` 产物随安装包发布，并额外处理本地端口、服务生命周期、环境变量和日志。
