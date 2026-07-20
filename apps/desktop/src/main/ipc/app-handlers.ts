import { app, ipcMain } from "electron";
import { IPC_CHANNELS } from "@demo/shared-types";
import { getLaunchContext } from "../deep-links";
import { assertTrustedSender } from "./security";

export function registerAppHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.APP_GET_VERSION, (event) => { assertTrustedSender(event); return app.getVersion(); });
  ipcMain.handle(IPC_CHANNELS.APP_GET_LAUNCH_CONTEXT, (event) => { assertTrustedSender(event); return getLaunchContext(); });
}
