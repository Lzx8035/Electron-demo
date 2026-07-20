const localMode = process.argv.includes("--local");
const value = localMode
  ? "http://127.0.0.1:3000"
  : process.env.EASYXAI_WEB_URL?.trim();

if (!value) {
  console.error(
    "缺少 EASYXAI_WEB_URL。请在打包命令前设置线上 Web 地址，例如：\n" +
      "EASYXAI_WEB_URL=https://app.example.com bun run desktop:dist:mac",
  );
  process.exit(1);
}

let url: URL;
try {
  url = new URL(value);
} catch {
  console.error("EASYXAI_WEB_URL 不是有效的网址。");
  process.exit(1);
}

if (localMode && url.origin !== "http://127.0.0.1:3000") {
  console.error("本地预览模式只允许 http://127.0.0.1:3000。");
  process.exit(1);
}

if (!localMode && url.protocol !== "https:") {
  console.error("发行安装包只允许使用 HTTPS Web 地址。");
  process.exit(1);
}

console.log(
  `${localMode ? "本地预览" : "生产 Web"}地址：${url.origin}`,
);
