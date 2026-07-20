import { join } from "node:path";
import { BrowserWindow } from "electron";
import { openSafeExternal } from "./ipc/system-handlers";

const DEV_URL = "http://localhost:3000";
const PRODUCTION_WEB_URL = __PRODUCTION_WEB_URL__ || undefined;

function isAllowedAppUrl(rawUrl: string): boolean {
  try {
    const candidate = new URL(rawUrl);
    const allowed = new URL(PRODUCTION_WEB_URL ?? DEV_URL);
    return candidate.origin === allowed.origin;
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

  const targetUrl = PRODUCTION_WEB_URL ?? DEV_URL;
  await window.loadURL(targetUrl);
  if (!PRODUCTION_WEB_URL) window.webContents.openDevTools({ mode: "detach" });
  return window;
}
