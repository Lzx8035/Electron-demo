import { join } from "node:path";
import { app, ipcMain, safeStorage } from "electron";
import { readFile, unlink, writeFile } from "node:fs/promises";
import { IPC_CHANNELS } from "@demo/shared-types";
import { assertTrustedSender } from "./security";

const secretPath = () => join(app.getPath("userData"), "demo-secret.bin");

export function registerSecureStorageHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.SECURE_STORAGE_IS_AVAILABLE, (event) => { assertTrustedSender(event); return safeStorage.isEncryptionAvailable(); });
  ipcMain.handle(IPC_CHANNELS.SECURE_STORAGE_SET_DEMO, async (event, value: unknown) => {
    assertTrustedSender(event);
    if (typeof value !== "string" || value.length > 256) throw new Error("Invalid secret.");
    if (!safeStorage.isEncryptionAvailable()) throw new Error("OS encryption is unavailable.");
    await writeFile(secretPath(), safeStorage.encryptString(value));
  });
  ipcMain.handle(IPC_CHANNELS.SECURE_STORAGE_GET_DEMO, async (event) => {
    assertTrustedSender(event);
    if (!safeStorage.isEncryptionAvailable()) return null;
    try { return safeStorage.decryptString(await readFile(secretPath())); } catch { return null; }
  });
  ipcMain.handle(IPC_CHANNELS.SECURE_STORAGE_CLEAR_DEMO, async (event) => {
    assertTrustedSender(event);
    await unlink(secretPath()).catch((error: unknown) => { if (!isMissing(error)) throw error; });
  });
}

function isMissing(error: unknown): boolean { return error instanceof Error && "code" in error && error.code === "ENOENT"; }
