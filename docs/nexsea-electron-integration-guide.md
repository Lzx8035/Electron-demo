# NexSea Monorepo 接入 Electron 实施指南

## 1. 文档目标

本文说明如何在 NexSea 现有 monorepo 中增加 EasyXAI 桌面版，同时满足以下目标：

- 不复制 `apps/easyxai` 的页面、组件和业务逻辑。
- 浏览器版继续按现有方式开发和部署。
- Electron 只作为桌面壳和原生能力提供方。
- 延续公司现有 Bun workspace、Turborepo、TypeScript 和 Next.js 工具链。
- 第一版优先加载公司线上 HTTPS Web，降低接入和发布复杂度。
- 桌面能力通过安全、可版本化的 API 渐进加入。

本文是实施建议，不代表已经修改公司仓库。

## 2. 对现有代码库的判断

目标应用位于：

```text
apps/easyxai
```

当前代码库的重要特征：

- 使用 Bun workspace，根目录声明 `packageManager: bun@1.3.11`。
- 使用 Turborepo 管理 `dev`、`build`、`check-types` 等任务。
- EasyXAI 使用 Next.js 16 App Router。
- `apps/easyxai/next.config.ts` 已配置 `output: "standalone"`。
- 应用使用 React Server Components、Route Handlers、Server Actions、`cookies()`、`headers()` 和服务端重定向。
- `apps/easyxai/proxy.ts` 负责部分登录路由保护。
- `apps/easyxai/app/api` 下存在大量 BFF 接口。
- 登录态依赖服务端 HttpOnly Cookie。
- Chat 等功能使用流式响应和 SSE。
- Next.js 服务端通过 `API_BASE_URL` 访问真正的业务后端。

因此不建议把 EasyXAI 改成静态导出后由 Electron `loadFile()` 加载。静态导出会影响服务端组件、BFF、Cookie 登录、Route Handlers 和流式能力。

## 3. 推荐的第一版架构

### 开发环境

```text
apps/easyxai
Next.js dev server
http://127.0.0.1:3000
          ↑
BrowserWindow.loadURL()
          ↑
apps/easyxai-desktop
```

### 生产环境

```text
公司部署的 EasyXAI HTTPS Web
https://正式域名
          ↑
BrowserWindow.loadURL()
          ↑
用户安装的 Electron 桌面壳
```

### 桌面能力调用

```text
apps/easyxai 页面
  → window.desktop
  → Electron preload
  → 固定 IPC channel
  → Electron main
  → 操作系统能力
```

这种模式下，EasyXAI UI 始终只有一份。Web 发布后，浏览器用户和桌面用户访问同一套产品界面；Electron 版本额外获得受控的桌面能力。

## 4. 建议目录结构

在公司 monorepo 中新增：

```text
monorepo-draft/
├── apps/
│   ├── easyxai/                    # 现有 Next.js 应用
│   └── easyxai-desktop/            # 新增 Electron 薄壳
│       ├── src/
│       │   ├── main/
│       │   │   ├── index.ts
│       │   │   ├── create-window.ts
│       │   │   └── ipc/
│       │   └── preload/
│       │       └── index.ts
│       ├── scripts/
│       ├── build/                   # 图标和签名资源
│       ├── electron.vite.config.ts
│       ├── electron-builder.yml
│       ├── package.json
│       └── tsconfig.json
│
├── packages/
│   └── desktop-api/                 # 新增共享类型与 IPC 常量
│       ├── src/
│       │   ├── desktop-api.ts
│       │   ├── ipc-channels.ts
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
│
├── package.json
├── bun.lock
└── turbo.json
```

不要在 `apps/easyxai-desktop` 创建第二套 React 页面。

## 5. 公司仓库需要增加的内容

### 5.1 新增共享桌面 API 包

建议包名：

```text
@1024hub/desktop-api
```

初始接口可以控制在较小范围：

```ts
export interface DesktopApi {
  readonly isElectron: true;
  readonly apiVersion: 1;

  app: {
    getVersion(): Promise<string>;
  };

  files: {
    selectDocuments(): Promise<SelectedFile[]>;
    saveArtifact(options: SaveArtifactOptions): Promise<SaveResult | null>;
  };

  system: {
    openExternal(url: string): Promise<void>;
    showNotification(options: NotificationOptions): Promise<void>;
  };
}
```

同时集中定义 IPC channel。页面不能传入任意 channel：

```ts
export const IPC_CHANNELS = {
  APP_GET_VERSION: "app:get-version",
  FILE_SELECT_DOCUMENTS: "files:select-documents",
  FILE_SAVE_ARTIFACT: "files:save-artifact",
  SYSTEM_OPEN_EXTERNAL: "system:open-external",
  SYSTEM_SHOW_NOTIFICATION: "system:show-notification",
} as const;
```

共享包只包含类型和常量，不依赖 Electron runtime。

### 5.2 新增 Electron 应用

建议包名：

```text
@1024hub/easyxai-desktop
```

职责限制为：

- Electron 应用生命周期。
- 创建与恢复窗口。
- 安全的 preload。
- IPC handler。
- 原生文件、通知、协议等桌面能力。
- 导航和新窗口安全策略。
- 安装包配置。

窗口安全配置必须保持：

```ts
webPreferences: {
  nodeIntegration: false,
  contextIsolation: true,
  sandbox: true,
  preload: preloadPath,
}
```

### 5.3 在 EasyXAI 增加全局类型

在 `apps/easyxai/types` 中增加桌面 API 声明：

```ts
import type { DesktopApi } from "@1024hub/desktop-api";

declare global {
  interface Window {
    desktop?: DesktopApi;
  }
}

export {};
```

浏览器环境中 `window.desktop` 不存在，因此所有调用必须先做能力检测：

```ts
const desktop = window.desktop;
if (!desktop) {
  // 保持原有浏览器流程
  return;
}
```

不要用 user agent 判断 Electron。

### 5.4 根目录脚本

可以在公司根 `package.json` 中增加：

```json
{
  "scripts": {
    "dev:easyxai": "bun run --filter @1024hub/easyxai dev",
    "dev:desktop": "wait-on http-get://127.0.0.1:3000 && bun run --filter @1024hub/easyxai-desktop dev",
    "dev:easyxai-desktop": "concurrently -k -n web,desktop \"bun run dev:easyxai\" \"bun run dev:desktop\"",
    "desktop:dist:mac": "...",
    "desktop:dist:win": "..."
  }
}
```

也可以把组合开发命令放在 `apps/easyxai-desktop` 内，避免增加过多根脚本。最终命名应遵循公司现有脚本规范。

### 5.5 Turborepo 配置

Electron 的 `build` 和 `check-types` 可以直接接入现有任务。生产 URL 必须加入 Turbo 的环境变量依赖，否则可能命中错误缓存：

```json
{
  "tasks": {
    "build": {
      "env": ["EASYXAI_WEB_URL"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    }
  }
}
```

如果根任务已经有其他 `env` 或 `inputs`，应合并而不是覆盖。

## 6. 开发流程

### 单命令开发

```bash
bun run dev:easyxai-desktop
```

执行顺序：

1. 启动 `apps/easyxai` 的 Next.js dev server。
2. `wait-on` 等待 `127.0.0.1:3000` 返回成功。
3. 编译 Electron main 和 preload。
4. 启动 Electron 并加载 EasyXAI 页面。

### 分终端开发

终端一：

```bash
bun run --filter @1024hub/easyxai dev
```

终端二：

```bash
bun run --filter @1024hub/easyxai-desktop dev
```

第二种方式更适合分别观察 Web 和 Electron 日志。

## 7. 线上 Web 与桌面版本兼容

加载线上 Web 的主要优势是接入快，但 Web 和用户电脑中的 Electron 壳不一定同时升级。必须设计能力协商：

```ts
interface DesktopApi {
  isElectron: true;
  apiVersion: 1;
}
```

Web 端使用规则：

- `window.desktop` 不存在：普通浏览器。
- `apiVersion` 低于功能要求：隐藏或禁用对应功能。
- 新增 API 尽量保持向后兼容。
- 不直接删除已经发布的 API。
- 破坏性变更必须提升主版本并提供迁移期。

建议额外返回桌面应用版本：

```ts
const version = await window.desktop?.app.getVersion();
```

线上 Web 的灰度策略不能假定全部桌面用户已经安装最新版。

## 8. 安全要求

### 8.1 线上页面的风险

Electron 加载线上 Web 后，线上页面可以调用 preload 暴露的能力。如果页面出现 XSS，攻击代码也会尝试调用这些能力。

因此桌面 API 必须表达明确业务动作，不能提供通用系统入口。

禁止：

```ts
readAnyFile(path)
writeAnyFile(path, data)
runCommand(command)
invoke(channel, payload)
```

推荐：

```ts
selectDocuments()
saveArtifact(suggestedName, content)
openProjectFolder()
showTaskCompletedNotification()
```

### 8.2 来源校验

生产版本必须把 EasyXAI 正式 HTTPS origin 固化到构建产物，并执行以下策略：

- 主窗口只加载配置的正式 origin。
- `will-navigate` 拦截跨 origin 导航。
- `setWindowOpenHandler` 拦截新窗口。
- 外部 HTTPS 地址使用 `shell.openExternal()`。
- 禁止 `file:`、`javascript:`、`data:` 等协议。
- IPC handler 校验调用方 frame URL 和所有输入参数。

建议 IPC handler 增加统一的来源断言：

```ts
function assertTrustedSender(event: Electron.IpcMainInvokeEvent): void {
  const senderUrl = new URL(event.senderFrame.url);
  if (senderUrl.origin !== TRUSTED_WEB_ORIGIN) {
    throw new Error("Untrusted IPC sender");
  }
}
```

### 8.3 文件权限

- 文件读取优先基于用户主动选择的结果。
- 不允许页面传入任意路径后直接读取。
- 对扩展名、文件类型、大小和实际文件状态做校验。
- 对文件夹授权维护显式的授权范围。
- 高风险写入、删除和命令执行需要单独的产品安全设计。

### 8.4 会话和 Cookie

生产 Electron 加载公司 HTTPS 域名时，可以继续使用当前 HttpOnly Secure Cookie 登录方式。需要重点测试：

- 登录、退出和会话过期跳转。
- Magic Link、注册与重置密码回跳。
- 支付跳转及支付完成回跳。
- 第三方登录或外部浏览器授权。
- Electron session partition 是否需要持久化和隔离。
- 清除应用数据后是否能正确重新登录。

不要把 access token 从 HttpOnly Cookie 搬到 preload 或 renderer。

## 9. 第一版建议提供的桌面功能

建议从风险低、用户价值明确的能力开始：

1. 原生文件选择和拖拽上传。
2. AI 产物的原生“另存为”。
3. 系统浏览器打开外部链接。
4. 系统通知。
5. 自定义协议打开指定项目或任务，例如 `easyxai://task/123`。
6. 单实例应用和第二次启动时聚焦已有窗口。

暂缓：

- 任意目录读写。
- 直接执行 Shell 命令。
- 本地 Git 操作。
- Agent 无确认修改本地项目。
- 自动安装本地服务。

这些能力需要独立的权限、确认、审计和恢复设计。

## 10. 打包与发布

建议使用 `electron-builder`，基础配置包括：

- 稳定的 `appId`。
- 正式产品名称。
- macOS `icon.icns`。
- Windows `icon.ico`。
- 只包含编译后 main/preload 的文件白名单。
- 构建期生产 Web 地址。
- macOS `.dmg` 和 `.zip`。
- Windows NSIS `.exe` 和可选 portable 版本。

生产 Web 地址应由 CI 中受保护的变量提供：

```bash
EASYXAI_WEB_URL=https://正式域名 bun run desktop:dist:mac
```

不应由最终用户在启动应用时提供地址。

### 正式分发要求

macOS：

- Apple Developer Program。
- Developer ID Application 证书。
- Hardened Runtime。
- notarization 公证。
- 公证完成后的 stapling。

Windows：

- 公司代码签名证书。
- NSIS 安装程序签名。
- 稳定的发布者名称。
- SmartScreen 信誉积累。

安装包生成后，还需要上传到公司下载站、对象存储或企业软件分发平台。打包工具本身不会自动提供下载页面。

## 11. CI 建议

建议分别使用 macOS 和 Windows runner：

```text
代码合并或发布 Tag
  → bun install --frozen-lockfile
  → bun run check-types
  → bun run build
  → macOS runner 生成并签名 .dmg/.zip
  → Windows runner 生成并签名 .exe
  → 上传制品
  → 创建内部测试或正式发布
```

CI 密钥包括：

- `EASYXAI_WEB_URL`
- Apple 签名证书和密码
- Apple notarization 凭据
- Windows 代码签名证书和密码
- 制品存储或发布平台凭据

这些密钥不能写入仓库或 `.env` 示例文件。

## 12. 分阶段实施计划

### 阶段一：架构接入

- 新增 `apps/easyxai-desktop`。
- 新增 `packages/desktop-api`。
- 开发环境加载 `apps/easyxai`。
- 生产环境加载正式 HTTPS Web。
- 完成 runtime 检测、版本查询、导航拦截。
- 确认浏览器版本不受影响。

验收：

- Web 单独运行正常。
- Electron 自动等待并加载 Web。
- 登录、Dashboard、Chat 和 SSE 正常。
- renderer 无 Node.js 权限。
- `check-types` 和 `build` 通过。

### 阶段二：低风险桌面能力

- 原生文件选择。
- 拖拽上传。
- 原生另存为。
- 系统通知。
- 外部链接。
- 桌面 API 版本协商。

### 阶段三：内部安装包

- 正式名称、应用 ID 和图标。
- macOS/Windows 安装包。
- 内部签名或测试分发。
- 安装、升级和卸载测试。
- 崩溃与日志收集。

### 阶段四：正式发行

- macOS 签名与公证。
- Windows 签名。
- CI 多平台构建。
- 灰度和回滚策略。
- 下载页面与版本说明。
- 自动更新方案。

### 阶段五：高级本地能力（按产品需求决定）

- 本地工作区。
- 自定义协议和深链接。
- MCP、本地 Git 或开发工具集成。
- 受控命令执行。
- Agent 本地文件操作。

阶段五必须经过独立安全评审，不应和第一版一起上线。

## 13. 测试清单

Web 兼容：

- Chrome/Safari 中无 `window.desktop` 时不报错。
- 桌面功能正确隐藏或禁用。
- SSR 期间不访问 `window`。

Electron：

- macOS Intel/Apple Silicon。
- Windows x64/ARM64（若计划支持）。
- 冷启动、重复启动、退出和窗口恢复。
- DevTools 仅在开发环境自动打开。
- 外部导航不会替换主应用页面。

业务：

- Cookie 登录、退出、过期。
- Chat 流式输出和取消。
- 文件上传和下载。
- 支付及外部浏览器回跳。
- Sentry 在桌面 WebView 中的环境标识。
- 浏览器与桌面 API 版本不一致时的降级。

安装与升级：

- 全新安装。
- 覆盖升级。
- 降级或回滚。
- 卸载后用户数据保留策略。
- 未签名包、签名包和公证包行为。

## 14. 将来何时考虑内置 Next.js standalone

当前推荐线上 HTTPS，是因为 EasyXAI 强依赖后端，内置 Next.js 并不能让产品真正离线。

只有出现以下需求时，再考虑把 `.next/standalone` 放入安装包：

- 必须锁定 Electron 和 Web 的版本组合。
- 桌面端需要独立于线上 Web 灰度发布。
- 客户私有化或内网环境要求本地运行 Web/BFF 层。
- 需要部分离线页面。
- 安全政策不允许桌面壳加载动态线上页面。

切换到 standalone 后需要额外处理：

- 内置 Node/Next 服务启动和退出。
- 动态空闲端口。
- 服务健康检查和启动超时。
- `.next/static`、`public` 和 workspace 依赖打包。
- `API_BASE_URL` 等运行时环境变量。
- 本地服务日志和崩溃恢复。
- localhost Cookie、安全上下文和深链接。
- 安装包体积和升级成本。

这应作为单独架构阶段，不建议在首次 Electron 接入时同时实施。

## 15. 推荐的实际落地顺序

1. 从当前独立 Demo 抽取 `apps/desktop` 和共享类型结构。
2. 按公司命名规范改成 `@1024hub/easyxai-desktop` 与 `@1024hub/desktop-api`。
3. 在独立分支中接入 NexSea monorepo。
4. 第一轮只实现 runtime、版本和安全导航。
5. 重点回归登录、Dashboard、Chat/SSE、上传和支付。
6. 再加入文件选择、保存、通知等低风险能力。
7. 确定正式产品名、应用 ID、图标和下载渠道。
8. 配置 macOS/Windows CI、签名和内部测试。
9. 完成安全评审后再考虑高级本地能力。

这样可以先证明“现有 EasyXAI 能被一个安全的 Electron 薄壳稳定承载”，再逐步增加桌面价值，而不会一开始重构现有 Web 应用或复制代码。
