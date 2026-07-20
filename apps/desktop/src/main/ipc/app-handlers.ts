import { app, ipcMain } from "electron";
import { IPC_CHANNELS } from "@demo/shared-types";

export function registerAppHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.APP_GET_VERSION, () => app.getVersion());
}
