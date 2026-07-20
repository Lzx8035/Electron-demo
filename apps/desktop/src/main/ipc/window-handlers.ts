import { BrowserWindow, ipcMain } from "electron";
import { IPC_CHANNELS } from "@demo/shared-types";
import { assertTrustedSender } from "./security";

function senderWindow(event: Electron.IpcMainInvokeEvent): BrowserWindow {
  assertTrustedSender(event);
  const window = BrowserWindow.fromWebContents(event.sender);
  if (!window) throw new Error("Window is unavailable.");
  return window;
}

export function registerWindowHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.WINDOW_MINIMIZE, (event) => senderWindow(event).minimize());
  ipcMain.handle(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE, (event) => {
    const window = senderWindow(event);
    window.isMaximized() ? window.unmaximize() : window.maximize();
    return window.isMaximized();
  });
  ipcMain.handle(IPC_CHANNELS.WINDOW_CLOSE, (event) => senderWindow(event).close());
}
