# Electron + Next.js 单仓库演示项目

这是一个用于验证“给现有 Next.js 应用增加 Electron 桌面壳”的 Demo。Next.js UI 始终只有一份；Electron 只负责窗口、preload、IPC、桌面原生能力和安装包。

## 文档

- [Electron Desktop API 与当前完成度](./docs/desktop-api-reference.md)
- [NexSea Monorepo 接入 Electron 实施指南](./docs/nexsea-electron-integration-guide.md)
- [ADR-001：EasyXAI Electron 薄壳架构](./docs/adr/001-electron-shell-architecture.md)
- [Electron 安全模型与 API 准入清单](./docs/electron-security-model.md)
- [桌面客户端打包发布手册](./docs/desktop-release-runbook.md)

## 快速开始

首次安装：

```bash
bun install
```

同时启动 Next.js 和 Electron：

```bash
bun run dev
```

该命令会先启动 Web，等待 `127.0.0.1:3000` 可访问，再打开 Electron。按 `Control + C` 同时停止。

其他命令：

```bash
bun run dev:web       # 仅运行浏览器版
bun run dev:desktop   # Web 已运行时，单独启动 Electron
bun run typecheck
bun run build
```

## 项目结构

```text
apps/web                  Next.js UI，浏览器与 Electron 共用
apps/desktop              Electron main、preload、IPC 和打包配置
packages/shared-types     Desktop API 类型和固定 IPC channel
docs                      API 参考与公司接入指南
```

`apps/desktop` 不包含第二套 React 页面。

## 当前状态

- Bun workspace + Turborepo 已接入。
- Electron 安全窗口和 Desktop API v2 已完成。
- 文件授权、另存为、通知、下载、窗口、主题、深链接和安全存储演示已完成。
- macOS `.app` 已实际生成验证。
- `.dmg`、`.zip` 和 Windows NSIS `.exe` 已配置。
- `bun run typecheck` 和 `bun run build` 通过。

完整 API、底层 Electron 能力、安全模型和逐项完成度见：[Desktop API 文档](./docs/desktop-api-reference.md)。

## 生成安装包

生产桌面壳加载公司的线上 Web，因此发行时必须把正式 HTTPS 地址写入构建产物。

### macOS

```bash
EASYXAI_WEB_URL=https://app.example.com bun run desktop:dist:mac
```

生成 `.dmg` 和 `.zip`。

### Windows

推荐在 Windows 或 Windows CI 中运行：

```powershell
$env:EASYXAI_WEB_URL="https://app.example.com"
bun run desktop:dist:win
```

生成 NSIS `.exe` 安装程序和免安装版。

### localhost 打包预览

终端一：

```bash
bun run dev:web
```

终端二：

```bash
bun run desktop:pack:local
```

生成的 `.app` 位于：

```text
apps/desktop/release/mac-arm64/EasyXAI Desktop Demo.app
```

这个本地预览包仍依赖 `http://127.0.0.1:3000`，Web 服务停止后无法加载页面。正式发行命令仍只接受 HTTPS。

### 打包命令

| 命令 | 作用 |
| --- | --- |
| `bun run desktop:pack` | 使用生产 Web 地址生成未封装应用 |
| `bun run desktop:pack:local` | 生成加载 localhost 的预览应用 |
| `bun run desktop:dist` | 按当前系统生成默认发行产物 |
| `bun run desktop:dist:mac` | 生成 macOS `.dmg` 和 `.zip` |
| `bun run desktop:dist:win` | 生成 Windows 安装程序和免安装版 |

产物统一放在：

```text
apps/desktop/release/
```

## 安装包配置状态

| 项目 | 状态 |
| --- | --- |
| `electron-builder` | 已完成 |
| 应用 ID / 产品名 | 已提供 Demo 值，正式发布前需确认 |
| 打包文件白名单 | 已完成，只包含 Electron 编译产物 |
| 生产 Web 地址校验 | 已完成，正式发行只允许 HTTPS |
| macOS `.dmg/.zip` | 已配置 |
| Windows NSIS/portable | 已配置 |
| 正式图标 | 待提供 `icon.icns` 和 `icon.ico` |
| macOS/Windows 签名 | 待公司证书 |
| 自动更新和下载站 | 尚未实现 |

当前安装包不会复制 `apps/web` 源码，只包含 Electron 壳、编译后的 main/preload 和 Electron Runtime。

## 正式发布前

- 确定产品名称、稳定 `appId` 和正式图标。
- 配置 Apple Developer ID、Hardened Runtime 和 macOS notarization。
- 配置 Windows 代码签名证书。
- 使用 macOS 和 Windows CI 分别构建、签名和上传产物。
- 准备公司下载页或企业分发渠道。
- 制定 Electron/Web API 兼容、灰度、回滚和自动更新策略。

未签名产物仅适合内部验证，用户可能遇到 Gatekeeper 或 SmartScreen 警告。

## 技术选择

- `electron-vite`：只编译 Electron main 和 preload。
- Next.js：独立负责唯一一份 Web UI。
- Turborepo：管理全仓 build 和 typecheck。
- `concurrently` + `wait-on`：保证 Electron 在 Web 就绪后启动。
- `electron-builder`：生成 macOS/Windows 安装产物。

公司代码库的具体迁移步骤见：[NexSea 接入指南](./docs/nexsea-electron-integration-guide.md)。正式发行的签名、CI、验收和回滚流程见：[发布手册](./docs/desktop-release-runbook.md)。
