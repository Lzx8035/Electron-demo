# Electron 安全模型与 API 准入清单

## 1. 保护目标

EasyXAI Electron 壳加载公司线上 Web。需要同时保护：

- 用户本机文件、目录和系统能力。
- 登录 Cookie、业务数据和本机敏感设置。
- Electron main/preload 的完整性。
- 桌面客户端的发布和更新链路。
- 公司正式 Web origin 与外部站点之间的边界。

## 2. 信任边界

```text
不可信或低信任
线上页面输入、外部 URL、拖入文件、深链接、下载内容
        ↓ 校验
renderer
        ↓ 仅固定 window.desktop API
preload
        ↓ 固定 IPC channel
main process
        ↓ 最小权限
操作系统、文件系统、Keychain/DPAPI、系统浏览器
```

即使公司页面是受信来源，也必须假设页面可能出现 XSS、第三方依赖被污染或业务输入被恶意构造。

## 3. 核心窗口配置

必须保持：

```ts
webPreferences: {
  nodeIntegration: false,
  contextIsolation: true,
  sandbox: true,
  preload: preloadPath,
}
```

禁止为了方便页面调用而关闭隔离或沙箱。

## 4. 线上来源与导航

生产 Web 地址必须由 CI 受保护变量在构建时写入，最终用户不能覆盖。

控制措施：

- 主窗口只允许公司正式 HTTPS origin。
- `will-navigate` 阻止跨 origin 替换主页面。
- `setWindowOpenHandler` 拦截新窗口。
- 外部链接通过 `shell.openExternal()` 打开系统浏览器。
- 只允许 `https:` 外链。
- 禁止 `file:`、`javascript:`、`data:` 和未批准自定义协议。
- 生产 CSP 和 Web 安全头需要单独审计。

## 5. IPC 来源校验

每个 `ipcMain.handle()` 都必须先校验调用来源：

```ts
function assertTrustedSender(event: IpcMainInvokeEvent): void {
  const rawUrl = event.senderFrame?.url;
  if (!rawUrl) throw new Error("Missing IPC sender URL");

  const origin = new URL(rawUrl).origin;
  if (origin !== TRUSTED_WEB_ORIGIN) {
    throw new Error("Untrusted IPC sender");
  }
}
```

还应满足：

- channel 在共享包中集中定义。
- preload 不接受 renderer 自定义 channel。
- 不向页面暴露 `ipcRenderer.send/invoke/on`。
- 参数按 `unknown` 接收后逐项验证。
- 限制字符串长度、数组数量、协议、枚举和对象字段。
- handler 错误返回用户可理解的信息，但不泄露敏感路径或堆栈。

## 6. 文件授权模型

页面不能调用：

```ts
readAnyFile(path)
writeAnyFile(path, data)
deleteFile(path)
```

推荐流程：

```text
用户主动选择或拖入文件
  → preload/main 获取真实路径
  → main 校验扩展名、大小和真实文件状态
  → main 生成随机 grantId
  → renderer 只持有 grantId 和展示信息
  → 后续操作只接受 grantId
```

主进程内存中维护：

```text
grantId → 已授权绝对路径
```

要求：

- grantId 不可预测。
- 应用退出后授权默认失效。
- 文件夹授权必须限制根目录，防止 `../` 越界。
- 写入使用原生保存窗口，让用户确认目标位置。
- 删除、覆盖和批量修改需要额外确认。
- 文件大小、扩展名和 MIME 不能只由 renderer 声明。

## 7. 拖拽安全

新版本 Electron 中不依赖旧 `file.path`。标准 `File` 在 preload 内通过 `webUtils.getPathForFile(file)` 转换。

页面只传 `File[]` 给业务化 preload 方法，不单独暴露任意路径转换 API。main 收到路径后仍要执行完整校验和授权登记。

## 8. 深链接

自定义协议只接受明确结构，例如：

```text
easyxai://task/<id>
easyxai://project/<id>
easyxai://chat/<id>
```

要求：

- 严格校验 scheme、资源类型和 ID 格式。
- 不把深链接直接转换成任意 URL 或脚本。
- 不允许深链接触发文件、命令、支付或敏感写入。
- 冷启动和 `second-instance` 使用同一解析器。
- 导航目标由受控路由映射生成。

## 9. 外部链接和下载

- 外链只允许 HTTPS。
- 对支付、OAuth 和 Magic Link 单独设计回跳流程。
- 下载继续由已认证 Web 发起，Electron 只观察 `will-download`。
- 不允许线上页面让 main 下载任意 URL 并写入任意路径。
- 下载完成后可以通知或定位文件，但不自动执行下载内容。

## 10. Notification、Window 和 Theme

- 通知限制 title/body 长度。
- 通知点击行为映射到固定业务路由。
- 窗口 API 只作用于调用方所属窗口。
- 关闭窗口前的未保存数据逻辑仍由产品层处理。
- theme 只接受 `system/light/dark` 枚举。

## 11. safeStorage 和认证

`safeStorage` 可用于少量确实需要本机保存的敏感设置，并依赖 macOS Keychain、Windows DPAPI 或 Linux secret store。

不要把现有 HttpOnly access token 搬到 renderer、preload 或自建文件存储。生产登录继续通过公司 HTTPS 域名和 Secure HttpOnly Cookie。

使用要求：

- 先检查加密能力是否可用。
- Linux 检测弱后端并决定是否拒绝存储。
- 不记录明文、密文或解密错误中的敏感值。
- 提供清除本机数据的用户入口。
- 不把 safeStorage 当作跨设备密钥系统。

## 12. 明确禁止的 API

```ts
runCommand(command)
executeShell(script)
invoke(channel, payload)
readAnyFile(path)
writeAnyFile(path, data)
deleteAnyPath(path)
loadModule(name)
eval(code)
```

Git、MCP、本地工作区或 Agent 本地操作必须使用独立权限模型，包括目录授权、操作预览、用户确认、审计、撤销和恢复。

## 13. Desktop API 新增准入清单

每个新 API 在合并前必须回答：

- 是否只能在 main 中实现？
- 是否能改成更明确的业务动作？
- renderer 能否控制任意路径、URL、channel 或命令？
- sender origin 是否校验？
- 每个参数是否有限长、枚举或结构校验？
- 用户是否主动授权？授权能否撤销？
- 最坏情况下会读取、修改或删除什么？
- 是否会泄露 token、Cookie、路径或系统信息？
- 是否需要用户确认和审计日志？
- Browser 环境和旧 API 版本如何降级？
- macOS、Windows 和 Linux 行为是否一致？
- 是否有成功、取消、恶意输入和异常测试？

任一问题没有清晰答案时，不应把 API 暴露给线上页面。

## 14. 发布链路安全

- 锁定依赖和 Electron 版本。
- CI 使用受保护的签名和公证密钥。
- 安装包签名，macOS 完成 notarization 和 stapling。
- 校验上传制品的哈希与签名。
- 自动更新必须验证签名和发布来源。
- 限制谁可以创建正式 Release。
- 保留紧急下架、回滚和禁用桌面能力的机制。

发布操作见：[桌面客户端打包发布手册](./desktop-release-runbook.md)。

## 15. 安全测试最低要求

- 非可信 origin 调用每个 IPC 都失败。
- renderer 无法访问 Node.js、Electron 或任意 IPC。
- 文件 grant 不可猜测、伪造或跨重启使用。
- 不允许扩展名、大小、路径越界和符号链接绕过。
- 外链和导航拒绝危险协议。
- 深链接拒绝未知类型、超长 ID 和编码绕过。
- 通知、保存和窗口 API 拒绝非法对象。
- 登录、退出、Cookie 过期和清除应用数据正常。
- 未签名、签名、公证和升级包分别测试。
