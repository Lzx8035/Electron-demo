import { basename, extname } from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import { BrowserWindow, dialog, ipcMain, shell } from "electron";
import { IPC_CHANNELS } from "@demo/shared-types";
import { grantFile, resolveGrant } from "./file-grants";
import { MAX_FILE_SIZE } from "./file-policy";
import { assertTrustedSender } from "./security";

const SAFE_NAME = /^[\w .()-]+$/u;

export function registerFileHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.FILE_SELECT_TEXT, async (event) => {
    assertTrustedSender(event);
    const owner = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const options = {
      properties: ["openFile"],
      filters: [{ name: "Text files", extensions: ["txt", "md", "json", "csv"] }]
    } satisfies Electron.OpenDialogOptions;
    const result = owner ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options);
    if (result.canceled || result.filePaths.length === 0) return null;
    return grantFile(result.filePaths[0]);
  });

  ipcMain.handle(IPC_CHANNELS.FILE_READ_GRANTED, async (event, grantId: unknown) => {
    assertTrustedSender(event);
    return readFile(resolveGrant(grantId), "utf8");
  });

  ipcMain.handle(IPC_CHANNELS.FILE_INSPECT_DROPPED, async (event, paths: unknown) => {
    assertTrustedSender(event);
    if (!Array.isArray(paths) || paths.length > 20 || paths.some((item) => typeof item !== "string" || !item)) {
      throw new Error("Invalid dropped file list.");
    }
    return Promise.all(paths.map((filePath) => grantFile(filePath)));
  });

  ipcMain.handle(IPC_CHANNELS.FILE_SAVE_TEXT, async (event, saveRequest: unknown) => {
    assertTrustedSender(event);
    if (!isSaveOptions(saveRequest)) throw new Error("Invalid save options.");
    if (Buffer.byteLength(saveRequest.content, "utf8") > MAX_FILE_SIZE) throw new Error("Content exceeds the 5 MB limit.");
    const extension = extname(saveRequest.suggestedName).toLowerCase();
    if (![".txt", ".md", ".json", ".csv"].includes(extension)) throw new Error("Save type is not allowed.");
    const owner = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const dialogOptions = {
      defaultPath: basename(saveRequest.suggestedName),
      filters: [{ name: "Text files", extensions: [extension.slice(1)] }]
    } satisfies Electron.SaveDialogOptions;
    const result = owner ? await dialog.showSaveDialog(owner, dialogOptions) : await dialog.showSaveDialog(dialogOptions);
    if (result.canceled || !result.filePath) return null;
    await writeFile(result.filePath, saveRequest.content, "utf8");
    return grantFile(result.filePath);
  });

  ipcMain.handle(IPC_CHANNELS.FILE_SHOW_IN_FOLDER, async (event, grantId: unknown) => {
    assertTrustedSender(event);
    shell.showItemInFolder(resolveGrant(grantId));
  });
}

function isSaveOptions(value: unknown): value is { suggestedName: string; content: string } {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.suggestedName === "string" && record.suggestedName.length <= 120 && SAFE_NAME.test(record.suggestedName) && typeof record.content === "string";
}
