import { ipcMain, shell } from "electron";
import { IPC_CHANNELS, type SystemInfo } from "@demo/shared-types";
import { assertTrustedSender } from "./security";

function requireHttps(value: unknown): URL {
  if (typeof value !== "string") throw new Error("Invalid URL.");
  const url = new URL(value);
  if (url.protocol !== "https:") throw new Error("Only HTTPS URLs are allowed.");
  return url;
}

export function openSafeExternal(value: unknown): Promise<void> {
  return shell.openExternal(requireHttps(value).toString());
}

export function registerSystemHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.SYSTEM_GET_INFO, (event): SystemInfo => { assertTrustedSender(event); return ({
    platform: process.platform,
    arch: process.arch,
    versions: {
      electron: process.versions.electron ?? "unknown",
      chrome: process.versions.chrome ?? "unknown",
      node: process.versions.node
    }
  }); });
  ipcMain.handle(IPC_CHANNELS.SYSTEM_OPEN_EXTERNAL, (event, url: unknown) => { assertTrustedSender(event); return openSafeExternal(url); });
}
