# ADR-001：EasyXAI Electron 薄壳架构

- 状态：建议采纳
- 日期：2026-07-19
- 决策范围：NexSea monorepo 的 EasyXAI 桌面客户端

## 背景

EasyXAI 已经是一个复杂的 Next.js 16 应用，位于 `apps/easyxai`。它使用 App Router、React Server Components、Route Handlers、Server Actions、HttpOnly Cookie、服务端重定向、BFF 接口和 SSE 流式响应。

目标是快速提供可安装的 macOS/Windows 桌面客户端，同时继续复用现有 Web 产品，不维护第二套 React 页面。

## 决策

第一版采用 Electron 薄壳：

```text
开发环境
Electron → http://127.0.0.1:3000 → apps/easyxai

生产环境
Electron → https://公司正式域名 → 已部署的 EasyXAI Web
```

Electron app 只负责：

- 应用与窗口生命周期。
- preload 和受控 Desktop API。
- IPC handler 和原生系统能力。
- 导航、来源和输入安全。
- 应用打包、签名、更新与操作系统集成。

Next.js app 继续负责：

- 唯一一份 UI。
- 路由、业务状态和产品交互。
- RSC、Route Handlers 和 BFF。
- 登录、Cookie、Chat/SSE 和现有业务功能。

## 选择理由

### 不复制 Web UI

复制页面到 Electron renderer 会产生两套组件、路由、状态和发布节奏。薄壳允许浏览器和桌面客户端共用同一份 Next.js UI。

### 不使用静态导出

EasyXAI 依赖服务端能力。静态导出会影响 RSC、Route Handlers、Server Actions、HttpOnly Cookie 登录、服务端守卫和 SSE/BFF 流程。

### 第一版不内置 Next.js standalone

`apps/easyxai/next.config.ts` 已配置 `output: "standalone"`，技术上可以把 Next.js 服务装入安装包，但当前产品仍强依赖远程业务后端。内置 Web Server 不会让产品真正离线，却会立即增加：

- 本地端口分配与冲突处理。
- Node/Next 服务启动、健康检查和退出。
- workspace 依赖、`.next/static` 和 `public` 打包。
- 运行时环境变量和日志。
- Cookie、localhost 和安全上下文测试。
- 安装包体积、升级和故障恢复成本。

### 使用 electron-vite

桌面 app 没有独立 React renderer，只需要编译 Electron main 和 preload。`electron-vite` 配置少，并能稳定生成这两个入口。

### 使用 electron-builder

需要 macOS `.app/.dmg/.zip`、Windows NSIS `.exe`、文件白名单、签名和多平台发行配置，`electron-builder` 能覆盖这些需求。

### 延续 Bun workspace 和 Turborepo

公司仓库已经使用 Bun 1.3.11 和 Turborepo。Electron app 应作为普通 workspace package 加入，不引入第二套包管理器。

## 推荐仓库边界

```text
apps/easyxai                 现有 Next.js 应用
apps/easyxai-desktop         新增 Electron 薄壳
packages/desktop-api         共享类型和固定 IPC channel
```

`packages/desktop-api` 只能包含类型和常量，不能依赖 Electron runtime。

## 关键安全约束

- `nodeIntegration: false`
- `contextIsolation: true`
- `sandbox: true`
- 页面不能直接访问 Electron 或 Node.js。
- 页面只能调用 `window.desktop` 中的业务化 API。
- 不暴露完整 `ipcRenderer` 或任意 channel。
- IPC 校验 sender origin 和所有输入。
- 本地文件使用临时授权 ID，不接受任意路径读取。
- 生产窗口只加载构建时固定的 HTTPS origin。

完整威胁与控制措施见：[Electron 安全模型](../electron-security-model.md)。

## 版本与发布影响

线上 Web 可以独立发布，但必须考虑旧桌面壳仍在用户电脑中。Desktop API 需要：

- 显式 `apiVersion`。
- 新增能力向后兼容。
- Web 端先检测 API 能力再显示功能。
- 破坏性变更提供迁移期。
- 桌面端支持灰度、回滚和紧急禁用策略。

## 接受的代价

- 桌面客户端首次加载和主要功能依赖网络。
- 线上 Web 安全问题可能触达 preload 暴露的本机能力，因此 API 必须非常窄。
- Web 与 Electron 发布节奏不同，需要能力协商。
- Electron Runtime 会让薄壳安装包仍有较大体积。

## 当前方案在演进路线中的位置

当前采用的是实现成本最低、对现有 EasyXAI 改动最小的第一级方案：

```text
Electron 安全薄壳
  → 加载公司线上 Next.js Web
  → preload + IPC 提供受控桌面能力
```

它适合当前阶段，因为 EasyXAI 已经是强联网、强后端依赖的复杂 Web 应用。第一版的主要目标是快速提供可安装桌面入口并验证桌面能力，而不是立即实现离线产品。

该决策不封死未来升级路线。现有 main、preload、IPC、共享类型、文件授权和打包结构都可以继续复用，后续主要改变桌面能力范围或 `BrowserWindow` 加载目标。

## 分级升级路线

### 第一级：安全薄壳（当前）

```text
Electron → 公司线上 Web
```

能力范围：

- 安全窗口、preload、IPC 和来源校验。
- 文件选择、保存、通知、下载和深链接。
- 安装包、签名、公证、自动更新和崩溃日志。
- Desktop API 版本协商和 Feature Flag。

优点是接入快、Web 改动少、不需要管理本地 Next.js Server。缺点是依赖网络和线上 Web，并且必须严格控制线上页面可调用的本机能力。

### 第二级：增强桌面客户端

仍然加载线上 Web，但增加更多明确的桌面产品价值：

- 本地工作区。
- 大文件后台上传和下载。
- 多窗口、系统托盘和全局快捷键。
- 受控 Git、MCP 或 Agent 本地能力。
- 企业代理、证书和设备策略。

这一阶段不改变基本加载架构，但权限、确认、审计和恢复模型会明显复杂。

### 第三级：混合模式

```text
Electron
├── 本地启动/错误/诊断/设置页面
└── 线上 EasyXAI Web
```

只把少量必须稳定可用的桌面页面放入安装包，不复制完整 EasyXAI UI。适用于：

- 断网或线上故障时需要可靠错误页。
- 需要本地权限、日志和更新设置页面。
- 登录前需要桌面诊断能力。

### 第四级：内置 Next.js standalone

```text
Electron main
  → 启动内置 Next.js Server
  → 127.0.0.1:动态端口
  → BrowserWindow
```

适用于：

- 必须锁定 Electron 与 Web 版本。
- 客户私有化或内网部署。
- 桌面 Web 需要独立灰度。
- 需要部分离线页面。
- 安全政策不允许加载动态线上页面。

新增成本包括本地服务生命周期、端口、健康检查、静态资源、workspace 依赖、环境变量、Cookie、日志、崩溃恢复、安装包体积和升级。

EasyXAI 已配置 `output: "standalone"`，因此具备技术基础，但当前强依赖远程后端，过早实施不能带来真正离线能力。

### 第五级：本地优先桌面应用

```text
本地数据库 + 本地工作区 + 同步队列
+ 本地 Agent/Git/MCP/后台服务
+ 云端账户、同步和计算
```

这是完整桌面产品架构，需要离线数据、冲突解决、同步、迁移、备份和高级权限模型。只有明确产品需求和资源投入时才进入这一阶段。

## 推荐演进顺序

```text
安全薄壳
  → 签名、公证、自动更新、崩溃日志
  → 增加真正有价值的低风险桌面能力
  → 按需增加本地错误页和设置页
  → 私有化/版本强锁定时评估 standalone
  → 明确离线产品需求后评估本地优先架构
```

每次跨级升级都应创建新的 ADR，而不是直接修改本 ADR 的历史决策。新 ADR 应说明取代或补充了哪一部分决策。

## 被否决或暂缓的方案

### 第二套 Electron React UI

否决。维护成本和功能漂移风险过高。

### Next.js 静态导出后 loadFile

否决。与现有服务端能力不兼容。

### 第一版内置 standalone

暂缓。收益不足以覆盖额外的运行和发布复杂度。

### 直接暴露 Node.js 或 ipcRenderer

否决。线上页面或 XSS 将获得过大的本机权限。

## 重新评估条件

出现以下任一条件时，应创建新 ADR 重新评估 standalone 或其他架构：

- 客户私有化或内网要求本地运行 Web/BFF。
- 安全政策禁止桌面壳加载动态线上页面。
- 必须锁定 Web 与 Electron 的版本组合。
- 需要部分离线页面或离线工作区。
- 桌面端需要独立于线上 Web 大规模灰度。

## 实施结果验证

- Browser 和 Electron 使用同一份 UI。
- Browser 环境没有 Desktop API 时不报错。
- Electron 登录、Dashboard、Chat/SSE、上传和支付正常。
- renderer 无 Node.js 权限。
- IPC 来源及输入校验通过。
- Bun/Turbo typecheck 和 build 通过。
- macOS/Windows 发行链路可重复执行。
