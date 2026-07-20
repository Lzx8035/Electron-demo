import { ipcMain, nativeTheme } from "electron";
import { IPC_CHANNELS, type DesktopTheme } from "@demo/shared-types";
import { assertTrustedSender } from "./security";

function isTheme(value: unknown): value is DesktopTheme { return value === "system" || value === "light" || value === "dark"; }

export function registerAppearanceHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.APPEARANCE_GET_THEME, (event) => { assertTrustedSender(event); return nativeTheme.themeSource; });
  ipcMain.handle(IPC_CHANNELS.APPEARANCE_SET_THEME, (event, value: unknown) => {
    assertTrustedSender(event);
    if (!isTheme(value)) throw new Error("Invalid theme.");
    nativeTheme.themeSource = value;
  });
}
