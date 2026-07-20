import { readFile } from "node:fs/promises";
import { dialog, ipcMain } from "electron";
import { IPC_CHANNELS } from "@demo/shared-types";
import { inspectFile, validateFilePath } from "./file-policy";

export function registerFileHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.FILE_SELECT_TEXT, async () => {
    const result = await dialog.showOpenDialog({
      properties: ["openFile"],
      filters: [{ name: "Text files", extensions: ["txt", "md", "json", "csv"] }]
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return inspectFile(result.filePaths[0]);
  });

  ipcMain.handle(IPC_CHANNELS.FILE_READ_TEXT, async (_event, filePath: unknown) => {
    const safePath = validateFilePath(filePath);
    await inspectFile(safePath);
    return readFile(safePath, "utf8");
  });

  ipcMain.handle(IPC_CHANNELS.FILE_INSPECT_DROPPED, async (_event, paths: unknown) => {
    if (!Array.isArray(paths) || paths.length > 20 || paths.some((item) => typeof item !== "string")) {
      throw new Error("Invalid dropped file list.");
    }
    return Promise.all(paths.map((filePath) => inspectFile(filePath)));
  });
}
