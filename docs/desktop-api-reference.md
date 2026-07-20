# Electron Desktop API 与当前完成度

## 1. 文档范围

本文集中说明独立 Demo 当前已经实现的 Electron 桌面能力、Web 与桌面版差异、Desktop API v2、安全模型、底层 Electron API 和验证方式。

公司 NexSea monorepo 的迁移步骤见：[NexSea Monorepo 接入 Electron 实施指南](./nexsea-electron-integration-guide.md)。

## 2. 当前整体完成度

| 范围 | 状态 | 说明 |
| --- | --- | --- |
| Next.js 与 Electron 共用 UI | 已完成 | desktop 中没有复制 React 页面 |
| Bun workspace + Turborepo | 已完成 | 开发、类型检查和构建任务已接入 |
| 安全 preload + IPC | 已完成 | renderer 不接触 Node.js 或完整 `ipcRenderer` |
| Desktop API v2 | 已完成 | 类型、固定 channel、preload 和 main handler 已实现 |
| 文件授权模型 | 已完成 | 使用临时 `grantId`，不接受页面任意传路径读取 |
| IPC 来源校验 | 已完成 | 所有 handler 校验 `senderFrame` origin |
| 低风险桌面能力 | 已完成 | 文件、通知、下载、窗口、主题、深链接、安全存储演示 |
| macOS/Windows 打包配置 | 已完成基础配置 | 已验证 macOS `.app`，正式发行仍需品牌素材和签名 |
| 正式签名和自动更新 | 未完成 | 需要公司证书、CI 和发布基础设施 |
| 高权限本地 Agent 能力 | 未实现 | 需要独立权限模型和安全评审 |

## 3. 桌面版比网页版多什么

浏览器版和 Electron 桌面版使用同一份 `apps/web` Next.js 页面。区别在于 Electron 通过安全的 `window.desktop` API 给页面增加受控的操作系统能力。

| 功能 | 普通浏览器版 | Electron 桌面版 |
| --- | --- | --- |
| 使用 Next.js 页面 | 支持 | 支持，和浏览器共用同一份 UI |
| 原生文件选择窗口 | 受浏览器能力限制 | 支持 |
| 拖入文件并解析真实路径 | 受浏览器限制 | preload 内安全解析 |
| 受控读取本地文本文件 | 不支持直接读取任意路径 | 使用主进程授权 ID 读取 |
| 原生“另存为”和文件定位 | 浏览器下载机制 | 支持系统保存窗口和 Finder/资源管理器定位 |
| 获取桌面应用和系统版本 | 信息有限 | 支持 Electron、Chrome、Node.js 和系统信息 |
| 外部链接安全控制 | 普通网页导航 | Electron 拦截并使用系统浏览器打开 |
| 系统通知 | 浏览器权限和生命周期受限 | 支持原生通知和下载完成提醒 |
| 窗口控制和单实例 | 不支持 | 支持最小化、最大化、关闭和重复启动聚焦 |
| 原生主题 | 仅网页主题 | 支持系统、浅色、深色主题 |
| 操作系统加密存储 | 不支持 | 支持 `safeStorage` 演示 |
| `easyxai://` 深链接 | 不支持 | 支持注册、解析和聚焦已有实例 |
| 可安装桌面应用 | 不支持 | 支持 `.app`、`.dmg` 和 Windows `.exe` 配置 |

## 4. 当前已实现的操作

- 打开 macOS/Windows 原生文件选择窗口。
- 选择 `.txt`、`.md`、`.json` 或 `.csv` 文件。
- 显示文件名、路径、大小和扩展名。
- 通过临时授权 ID 读取文件并显示文本预览。
- 拖入本地文件，由 preload 使用 `webUtils.getPathForFile()` 解析路径。
- 原生另存为，并在 Finder 或资源管理器中定位结果。
- 获取系统、CPU 架构、Electron、Chrome 和 Node.js 版本。
- 使用系统默认浏览器打开外部 HTTPS 链接。
- 拦截外部导航，防止外部站点替换应用主页面。
- 显示系统通知，并在下载完成后提醒。
- 最小化、最大化和关闭窗口。
- 通过单实例锁避免重复打开应用。
- 切换系统、浅色和深色原生主题。
- 使用操作系统密钥能力加密一个演示值。
- 注册并严格解析 `easyxai://task/...`、`project` 和 `chat` 深链接。
- 使用 `electron-builder` 生成未封装 `.app` 和多平台安装包配置。

## 5. 架构与数据流

```text
Next.js 页面
  → window.desktop
  → contextBridge 隔离的 preload
  → ipcRenderer.invoke（固定 channel）
  → ipcMain.handle（来源及参数校验）
  → Electron / Node.js 原生能力
```

窗口保持以下安全配置：

```ts
nodeIntegration: false
contextIsolation: true
sandbox: true
```

普通浏览器中不存在 `window.desktop`。页面仍可正常使用，但桌面按钮禁用。

## 6. Desktop API v2

### App

```ts
app.getVersion()
app.getLaunchContext()
```

### Files

```ts
files.selectTextFile()
files.readGrantedFile(grantId)
files.inspectDroppedFiles(files)
files.saveTextFile(options)
files.showItemInFolder(grantId)
```

### System

```ts
system.getInfo()
system.openExternal(httpsUrl)
```

### Notifications

```ts
notifications.show(options)
```

### Window

```ts
window.minimize()
window.toggleMaximize()
window.close()
```

### Appearance

```ts
appearance.getTheme()
appearance.setTheme(theme)
```

### Secure storage

```ts
secureStorage.isAvailable()
secureStorage.setDemoSecret(value)
secureStorage.getDemoSecret()
secureStorage.clearDemoSecret()
```

## 7. API 与底层能力对应关系

| API 领域 | 当前实现 | Electron / Node.js 能力 |
| --- | --- | --- |
| `app` | 版本、深链接上下文、单实例 | `app.getVersion()`、`requestSingleInstanceLock()`、`open-url` |
| `files` | 选择、授权读取、拖拽、另存为、定位 | `dialog`、`webUtils`、`shell.showItemInFolder()`、`fs/promises` |
| `system` | 系统信息、安全外链 | `process.versions`、`shell.openExternal()` |
| `notifications` | 原生通知、下载完成提醒 | `Notification` |
| `window` | 最小化、最大化、关闭 | `BrowserWindow` |
| `appearance` | 原生主题 | `nativeTheme` |
| `secureStorage` | 操作系统加密演示 | `safeStorage`、应用 `userData` 目录 |
| 下载管理 | Web 下载完成监听 | `Session` 的 `will-download`、`DownloadItem` |

## 8. 文件授权模型

Desktop API v2 不允许页面把任意绝对路径传给主进程读取。

```text
用户选择或拖入文件
  → preload/main 得到真实路径
  → main 校验类型、大小和状态
  → main 生成不可预测 grantId
  → renderer 只持有 grantId 和展示信息
  → readGrantedFile(grantId)
```

主进程内部维护：

```text
grantId → 已授权真实路径
```

应用退出后授权自动失效。当前只允许 `.txt`、`.md`、`.json`、`.csv`，最大 5 MB，页面预览最多显示 20,000 字符。

## 9. IPC 和输入安全

当前实现包含 sender origin 校验、固定 channel、参数限制、安全外链、受限深链接和文件授权。完整威胁边界、禁止 API、新 API 准入清单和发布链路安全要求已迁移到：[Electron 安全模型](./electron-security-model.md)。

## 10. 页面演示区

运行 `bun run dev` 后，Web 页面提供：

```text
01. Native file picker
02. Drag and drop
03. Protected file preview
04. System information
05. Save and downloads
06. Desktop controls
07. OS-protected storage
08. Deep-link context
```

## 11. 验证清单

1. 浏览器模式中所有桌面按钮正确禁用。
2. Electron 模式显示 API v2、应用版本和系统信息。
3. 文件选择、拖拽、授权读取和非法类型错误正常。
4. 原生另存为和文件定位正常。
5. 下载完成通知和主动系统通知正常。
6. 窗口控制、主题和安全存储正常。
7. 第二次启动只聚焦已有实例。
8. `easyxai://task/demo-task` 能被严格解析。
9. 外部链接在系统浏览器打开，不替换主页面。
10. renderer 无法访问 `require`、`process` 或完整 `ipcRenderer`。

## 12. 尚未实现

- 正式品牌应用图标、签名和 macOS 公证。
- 自动更新、崩溃上报、系统托盘和开机启动。
- Electron/Web API 灰度和回滚基础设施。
- 本地工作区、Git、MCP 和 Agent 本地能力。
- 内置 Next.js standalone 的替代发布模式。

高权限本地能力需要额外的授权范围、用户确认、审计、撤销和恢复设计，不应直接暴露给线上 Web。

正式签名、CI、制品校验和回滚操作见：[桌面客户端打包发布手册](./desktop-release-runbook.md)。
