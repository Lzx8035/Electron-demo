# NexSea Monorepo 接入 Electron 实施指南

## 1. 目标与文档边界

本文只说明如何把独立 Demo 的 Electron 能力迁入 NexSea 公司 monorepo。架构理由、安全威胁和正式发布操作已拆分到：

- [ADR-001：EasyXAI Electron 薄壳架构](./adr/001-electron-shell-architecture.md)
- [Electron 安全模型与 API 准入清单](./electron-security-model.md)
- [桌面客户端打包发布手册](./desktop-release-runbook.md)
- [Demo Desktop API 与当前完成度](./desktop-api-reference.md)

本文是实施建议，公司仓库目前尚未被修改。

## 2. 现有代码库事实

目标应用：

```text
apps/easyxai
```

现有技术条件：

- Bun workspace，根目录为 `bun@1.3.11`。
- Turborepo 管理 `dev`、`build` 和 `check-types`。
- Next.js 16 App Router。
- `next.config.ts` 已设置 `output: "standalone"`。
- 使用 RSC、Route Handlers、Server Actions、`cookies()`、`headers()` 和服务端重定向。
- `proxy.ts` 和 RSC 守卫负责登录路由。
- `app/api` 下存在大量 BFF 接口。
- 登录使用 HttpOnly Cookie。
- Chat 使用 SSE 流式响应。
- 服务端通过 `API_BASE_URL` 请求业务后端。

因此首次接入采用“开发加载 localhost、生产加载公司 HTTPS Web”的 Electron 薄壳，不做静态导出，不复制页面。

## 3. 目标结构

```text
monorepo-draft/
├── apps/
│   ├── easyxai/                    # 现有 Next.js 应用
│   └── easyxai-desktop/            # 新增 Electron 薄壳
│       ├── src/
│       │   ├── main/
│       │   │   ├── index.ts
│       │   │   ├── create-window.ts
│       │   │   ├── deep-links.ts
│       │   │   ├── downloads.ts
│       │   │   └── ipc/
│       │   └── preload/index.ts
│       ├── scripts/
│       ├── build/
│       ├── electron.vite.config.ts
│       ├── electron-builder.yml
│       ├── package.json
│       └── tsconfig.json
├── packages/
│   └── desktop-api/
│       ├── src/
│       │   ├── desktop-api.ts
│       │   ├── ipc-channels.ts
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
├── package.json
├── bun.lock
└── turbo.json
```

禁止在 `apps/easyxai-desktop` 创建第二套 React 页面。

## 4. 推荐迁移来源

独立 Demo 中优先参考：

```text
packages/shared-types/src/desktop-api.ts
packages/shared-types/src/ipc-channels.ts
apps/desktop/src/preload/index.ts
apps/desktop/src/main/config.ts
apps/desktop/src/main/create-window.ts
apps/desktop/src/main/ipc/security.ts
apps/desktop/src/main/ipc/file-grants.ts
apps/desktop/src/main/ipc/file-handlers.ts
apps/desktop/src/main/deep-links.ts
apps/desktop/src/main/downloads.ts
apps/desktop/electron-builder.yml
```

迁移后按公司命名改为：

```text
@1024hub/easyxai-desktop
@1024hub/desktop-api
```

不要原样复制 Demo 的产品名、appId、图标或 example URL。

## 5. 实施步骤

### 5.1 创建 desktop-api 包

职责：

- `DesktopApi`、`GrantedFile`、`LaunchContext` 等类型。
- 固定 `IPC_CHANNELS`。
- API 版本常量。

约束：

- 只包含类型和常量。
- 不依赖 Electron runtime。
- 不包含业务实现。
- 使用公司 TypeScript 配置和 `check-types` 脚本。

建议从 Demo API v2 开始，但只保留第一版产品实际要用的领域：

```ts
interface DesktopApi {
  readonly isElectron: true;
  readonly apiVersion: 2;

  app: {
    getVersion(): Promise<string>;
    getLaunchContext(): Promise<LaunchContext | null>;
  };

  files: {
    selectDocuments(): Promise<GrantedFile[]>;
    readGrantedFile(grantId: string): Promise<string>;
    saveArtifact(options: SaveArtifactOptions): Promise<GrantedFile | null>;
    showItemInFolder(grantId: string): Promise<void>;
  };

  system: {
    openExternal(url: string): Promise<void>;
  };

  notifications: {
    show(options: NotificationOptions): Promise<void>;
  };
}
```

### 5.2 创建 easyxai-desktop app

依赖：

- `electron`
- `electron-vite`
- `electron-builder`
- `@1024hub/desktop-api`

职责：

- `app.whenReady()` 和 macOS 生命周期。
- 单实例锁。
- 创建安全 `BrowserWindow`。
- preload 注入 `window.desktop`。
- IPC handler 和授权状态。
- 导航、下载、外链和深链接。
- 安装包配置。

窗口必须：

```ts
webPreferences: {
  nodeIntegration: false,
  contextIsolation: true,
  sandbox: true,
  preload: preloadPath,
}
```

### 5.3 配置 Web 地址

开发：

```text
http://127.0.0.1:3000
```

生产：

```text
EASYXAI_WEB_URL=https://公司正式域名
```

生产 URL 在构建时写入 main bundle。正式安装包不接受最终用户在启动时覆盖 URL。

Turbo `build` 必须把该变量加入缓存键：

```json
{
  "tasks": {
    "build": {
      "env": ["EASYXAI_WEB_URL"]
    }
  }
}
```

合并现有 `env`，不要覆盖其他构建输入。

### 5.4 在 EasyXAI 声明 Window 类型

```ts
import type { DesktopApi } from "@1024hub/desktop-api";

declare global {
  interface Window {
    desktop?: DesktopApi;
  }
}

export {};
```

组件使用能力检测：

```ts
const desktop = window.desktop;
if (!desktop) {
  // 普通 Browser 流程
  return;
}
```

SSR 期间不能访问 `window`，不要通过 user agent 判断 Electron。

### 5.5 接入 Bun 根脚本

建议：

```json
{
  "scripts": {
    "dev:easyxai": "bun run --filter @1024hub/easyxai dev",
    "dev:desktop": "wait-on http-get://127.0.0.1:3000 && bun run --filter @1024hub/easyxai-desktop dev",
    "dev:easyxai-desktop": "concurrently -k -n web,desktop \"bun run dev:easyxai\" \"bun run dev:desktop\""
  }
}
```

最终脚本名应遵循公司规范。desktop package 自身提供：

```text
dev
build
check-types
pack
dist:mac
dist:win
```

### 5.6 接入 Turborepo

- desktop `build` 依赖 `desktop-api` build/typecheck。
- `dev` 保持 `cache: false`、`persistent: true`。
- main/preload 输出加入 `dist/**` 或实际 `out/**`。
- 生产 URL 加入 `env`。
- workspace 共享包需要纳入 electron-vite bundle，避免运行时直接加载 TypeScript 源码。

### 5.7 接入 EasyXAI 页面

第一轮只增加：

- runtime 检测。
- 桌面应用版本。
- 文件选择/保存入口。
- 外链代理。
- 通知。

不要在第一轮大规模修改现有页面。Browser 环境保持原有流程，桌面能力作为渐进增强。

## 6. 文件和 IPC 迁移要求

文件读取必须使用临时授权：

```text
用户选择或拖入
→ main 校验并生成 grantId
→ renderer 保存 grantId
→ readGrantedFile(grantId)
```

禁止迁移旧式 `readTextFile(path)` 或通用路径 API。

所有 handler 首行执行统一来源校验，并对 `unknown` 参数做类型、长度、枚举和结构验证。详细准入规则见：[安全模型](./electron-security-model.md)。

## 7. 登录和现有业务回归

生产 Electron 加载公司 HTTPS 域名后，继续使用现有 Secure HttpOnly Cookie，不把 access token 搬到 preload 或 `safeStorage`。

重点回归：

- 密码、OTP、Magic Link 和注册登录。
- 退出、401 过期与重定向恢复。
- Dashboard RSC 守卫。
- Chat SSE、取消和恢复。
- 文件上传、下载和 Artifact。
- 支付跳转与回跳。
- 外部 OAuth（若存在）。
- Sentry 环境标识。

建议 Electron 使用明确的持久化 session partition，并确定清除本机数据策略。

## 8. Web 与 Desktop API 兼容

线上 Web 会遇到不同版本的桌面壳：

```ts
const desktop = window.desktop;
if (!desktop || desktop.apiVersion < 2) {
  // 降级或隐藏功能
}
```

规则：

- 新 API 默认向后兼容。
- Web 先检测能力再调用。
- 不立即删除已发布 API。
- 破坏性变更提升主版本并提供迁移期。
- 高风险桌面功能支持服务端 Feature Flag 紧急关闭。

## 9. 分阶段实施

### 阶段一：安全薄壳

- 新建两个 workspace package。
- 开发加载 localhost，生产加载 HTTPS。
- runtime、版本、安全导航和 IPC 来源校验。
- Browser 和 Electron 共用 UI。

验收：登录、Dashboard、Chat/SSE、上传、Browser 降级、typecheck/build。

### 阶段二：低风险桌面能力

- `grantId` 文件选择和拖拽。
- 原生另存为和文件定位。
- 外链、通知和下载完成提醒。
- 单实例、深链接、主题和必要窗口控制。

### 阶段三：内部安装包

- 正式名称、appId、图标。
- macOS/Windows 候选包。
- 安装、升级、卸载和协议测试。
- 内部安全评审。

### 阶段四：正式发行

- macOS/Windows 签名。
- macOS notarization。
- CI 多平台构建。
- 下载页、灰度、监控和回滚。

发布细节见：[发布手册](./desktop-release-runbook.md)。

### 阶段五：高级本地能力

按产品需求评估本地工作区、Git、MCP、受控命令或 Agent 文件操作。该阶段必须单独设计权限、确认、审计、撤销和恢复。

## 10. 公司接入验收清单

### 架构

- desktop 没有复制 React 页面。
- Browser 与 Electron 使用同一 EasyXAI UI。
- 生产 URL 固化且只允许 HTTPS。
- renderer 无 Node.js 权限。

### 工具链

- `bun install --frozen-lockfile` 通过。
- `bun run check-types` 通过。
- Turbo build 通过且 URL 缓存键正确。
- workspace 共享 API 被正确 bundle。

### 业务

- 登录、退出、会话过期正常。
- Dashboard/RSC 正常。
- Chat SSE 正常。
- 上传、下载、支付和外链正常。
- Browser 环境无 Desktop API 时正常降级。

### 桌面

- 文件授权、保存、通知和下载正常。
- 单实例和深链接正常。
- macOS/Windows 安装与卸载正常。
- 旧桌面 API 版本能够降级。

### 安全

- 非可信 origin 无法调用 IPC。
- 页面不能构造任意文件路径读取。
- 危险协议和非法深链接被拒绝。
- 安装包签名和哈希可验证。

## 11. 何时考虑 standalone

只有出现私有化、内网、版本强锁定、部分离线或禁止动态线上页面等需求时才重新评估。

具体决策背景和代价见：[ADR-001](./adr/001-electron-shell-architecture.md)。实施 standalone 需要另行设计本地服务、端口、健康检查、运行时环境、静态资源、Cookie、日志、崩溃恢复和安装包升级。

## 12. 推荐落地顺序

1. 创建独立接入分支。
2. 迁移 desktop-api 类型和 channel。
3. 迁移最小 main/preload/窗口壳。
4. 跑通 localhost EasyXAI。
5. 验证登录、Dashboard、Chat/SSE 和 Browser 回归。
6. 加入来源校验和文件授权。
7. 逐项加入低风险桌面能力。
8. 确定品牌和发布配置。
9. 生成内部签名候选包。
10. 安全评审后灰度发布。

先证明现有 EasyXAI 能被安全薄壳稳定承载，再增加高级本地能力。
