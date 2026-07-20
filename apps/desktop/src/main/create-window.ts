import { join } from "node:path";
import { BrowserWindow } from "electron";
import { openSafeExternal } from "./ipc/system-handlers";
import { APP_URL, IS_DEVELOPMENT, TRUSTED_ORIGIN } from "./config";
import { registerDownloadManager } from "./downloads";

function isAllowedAppUrl(rawUrl: string): boolean {
  try {
    const candidate = new URL(rawUrl);
    return candidate.origin === TRUSTED_ORIGIN;
  } catch {
    return false;
  }
}

export async function createWindow(): Promise<BrowserWindow> {
  const window = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    show: false,
    webPreferences: {
      preload: join(__dirname, "../preload/index.mjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  window.once("ready-to-show", () => window.show());
  registerDownloadManager(window.webContents.session);
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedAppUrl(url)) return { action: "allow" };
    void openSafeExternal(url).catch(() => undefined);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (isAllowedAppUrl(url)) return;
    event.preventDefault();
    void openSafeExternal(url).catch(() => undefined);
  });

  await window.loadURL(APP_URL);
  if (IS_DEVELOPMENT) window.webContents.openDevTools({ mode: "detach" });
  return window;
}
