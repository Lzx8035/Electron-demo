import { app, BrowserWindow } from "electron";
import { createWindow } from "./create-window";
import { registerIpcHandlers } from "./ipc/register-ipc";

app.whenReady().then(async () => {
  registerIpcHandlers();
  try {
    await createWindow();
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
