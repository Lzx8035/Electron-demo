import { app, BrowserWindow } from "electron";
import { createWindow } from "./create-window";
import { registerIpcHandlers } from "./ipc/register-ipc";
import { acceptDeepLink, findDeepLink } from "./deep-links";

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let mainWindow: BrowserWindow | null = null;

app.on("second-instance", (_event, commandLine) => {
  const link = findDeepLink(commandLine);
  if (link) acceptDeepLink(link);
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on("open-url", (event, url) => { event.preventDefault(); acceptDeepLink(url); mainWindow?.focus(); });
app.setAsDefaultProtocolClient("easyxai");

const initialLink = findDeepLink(process.argv);
if (initialLink) acceptDeepLink(initialLink);

if (gotLock) app.whenReady().then(async () => {
  registerIpcHandlers();
  try {
    mainWindow = await createWindow();
  } catch (error) {
    console.error("Failed to create the Electron window:", error);
    app.quit();
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) void createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
