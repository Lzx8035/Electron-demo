# EasyXAI 桌面客户端打包发布手册

## 1. 目标

本文用于让未参与 Electron 开发的工程师也能完成一次可追踪、可验证的 macOS/Windows 桌面发布。

当前 Demo 已具备基础 `electron-builder` 配置，但正式发布仍需要公司确定产品元数据、签名证书、CI 和下载渠道。

## 2. 发布前必须确定

| 项目 | Demo 当前值 | 正式要求 |
| --- | --- | --- |
| 产品名称 | `EasyXAI Desktop Demo` | 公司确认的最终名称 |
| appId | `com.nexsea.easyxai.desktop.demo` | 稳定且不可随意变更 |
| 版本号 | `0.1.0` | 遵循公司版本策略 |
| 生产 Web URL | 构建时提供 | 公司正式 HTTPS 域名 |
| macOS 图标 | Electron 默认 | `icon.icns` |
| Windows 图标 | Electron 默认 | `icon.ico` |
| macOS 签名 | 无 | Developer ID Application |
| Windows 签名 | 无 | 公司代码签名证书 |
| 下载渠道 | 无 | 公司下载页、对象存储或企业分发 |

## 3. 本地质量检查

```bash
bun install --frozen-lockfile
bun run typecheck
bun run build
```

确认：

- 工作区没有意外改动。
- Desktop API 版本和 Web 能力检测一致。
- 正式 URL、产品名称、appId 和版本正确。
- 登录、Dashboard、Chat/SSE、上传、下载和支付回跳完成回归。

## 4. localhost 预览包

终端一：

```bash
bun run dev:web
```

终端二：

```bash
bun run desktop:pack:local
```

产物：

```text
apps/desktop/release/mac-arm64/EasyXAI Desktop Demo.app
```

该应用依赖本机 `127.0.0.1:3000`，只能验证应用目录、窗口和桌面能力，不能作为用户安装包。

## 5. 生产未封装应用

```bash
EASYXAI_WEB_URL=https://正式域名 bun run desktop:pack
```

用于在生成 `.dmg/.exe` 前检查：

- 应用可以离开开发服务器启动。
- 加载的是正确生产 origin。
- 外链、登录和 Cookie 正常。
- DevTools 不会自动打开。
- 应用版本、图标和名称正确。

## 6. macOS 发行

### 构建

```bash
EASYXAI_WEB_URL=https://正式域名 bun run desktop:dist:mac
```

预期产物：

```text
apps/desktop/release/*.dmg
apps/desktop/release/*.zip
```

### 正式签名和公证

需要：

- Apple Developer Program 账户。
- Developer ID Application 证书。
- Hardened Runtime。
- Apple notarization 凭据。
- 公证成功后的 stapling。

发布前验证：

```bash
codesign --verify --deep --strict --verbose=2 "EasyXAI.app"
spctl --assess --type execute --verbose=4 "EasyXAI.app"
xcrun stapler validate "EasyXAI.app"
```

不要把证书或密码写进仓库。

### macOS 测试矩阵

- Apple Silicon 全新安装。
- Intel Mac（若支持）。
- `.dmg` 拖入 Applications。
- 从旧版本覆盖升级。
- Gatekeeper 首次启动。
- 卸载及用户数据保留策略。
- `easyxai://` 协议。

## 7. Windows 发行

推荐在 Windows 或 Windows CI runner 构建：

```powershell
$env:EASYXAI_WEB_URL="https://正式域名"
bun run desktop:dist:win
```

预期产物：

```text
apps/desktop/release/*.exe
```

包含：

- NSIS 安装程序。
- portable 免安装版本。

正式发布需要公司代码签名证书。验证安装目录选择、桌面快捷方式、开始菜单、卸载、升级和 SmartScreen 行为。

## 8. CI 流程

```text
发布 Tag 或手动批准
  → bun install --frozen-lockfile
  → typecheck
  → build
  → macOS runner：构建、签名、公证
  → Windows runner：构建、签名
  → 生成 SHA-256
  → 上传制品
  → 内部验收
  → 正式发布
```

CI 受保护变量：

- `EASYXAI_WEB_URL`
- Apple 证书、密码和 notarization 凭据
- Windows 签名证书和密码
- 制品存储凭据
- 更新服务凭据（未来）

限制正式发布 Job 只能由受保护分支、Tag 和授权人员触发。

## 9. 版本策略

建议桌面客户端采用独立语义版本：

```text
major.minor.patch
```

- patch：修复且不改变 Desktop API。
- minor：向后兼容增加 Desktop API。
- major：存在破坏性 API 或运行架构变化。

线上 Web 必须兼容仍在支持周期内的旧桌面版本。Web 根据 `window.desktop.apiVersion` 进行能力检测。

## 10. 制品命名和校验

建议包含：

```text
产品名-版本-平台-架构.扩展名
```

例如：

```text
EasyXAI-1.2.0-mac-arm64.dmg
EasyXAI-1.2.0-win-x64.exe
```

上传时同时提供 SHA-256。下载页面展示版本、平台、架构、发布时间和变更说明。

## 11. 发布验收

- 安装包签名和哈希有效。
- 全新安装、启动、登录正常。
- 生产 origin 正确。
- 浏览器版没有回归。
- Desktop API 与 Web 功能匹配。
- 文件选择、保存、通知、下载、外链和深链接正常。
- 退出、重复启动和系统重启行为正常。
- 日志不包含 token、Cookie 或敏感文件内容。
- 旧版本升级后 Cookie 和用户设置符合预期。

## 12. 发布步骤

1. 创建发布分支或 Tag。
2. 更新版本和 Release Notes。
3. 运行 typecheck、build 和业务回归。
4. 生成内部候选包。
5. 完成 macOS/Windows 签名。
6. 完成 macOS 公证和 stapling。
7. 内部安装验收。
8. 上传正式制品和哈希。
9. 更新下载页面。
10. 小流量发布并监控崩溃、登录和关键业务指标。
11. 扩大分发范围。

## 13. 回滚和紧急处置

发布前必须准备：

- 上一个稳定安装包。
- 下载页快速回退能力。
- 线上 Web 对旧 `apiVersion` 的兼容。
- 服务端或 Web Feature Flag 禁用新桌面能力。
- 撤下损坏安装包并替换哈希的权限流程。

如果发现严重安全问题：

1. 停止分发并撤下安装包。
2. 通过 Web Feature Flag 禁用相关 Desktop API 入口。
3. 评估是否需要吊销证书或强制升级。
4. 发布修复版本。
5. 记录事故范围、时间线和后续措施。

## 14. 自动更新

当前未实现自动更新。正式选择更新方案前应明确：

- 更新服务和制品托管位置。
- macOS/Windows 签名校验。
- 全量、灰度、暂停和回滚。
- 强制更新与可选更新策略。
- Desktop API/Web 兼容窗口。
- 更新失败后的恢复路径。

自动更新落地后，应另写具体运维步骤并合并到本手册。
