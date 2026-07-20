import type { IpcMainInvokeEvent } from "electron";
import { TRUSTED_ORIGIN } from "../config";

export function assertTrustedSender(event: IpcMainInvokeEvent): void {
  const rawUrl = event.senderFrame?.url;
  if (!rawUrl) throw new Error("Missing IPC sender URL.");
  let origin: string;
  try { origin = new URL(rawUrl).origin; } catch { throw new Error("Invalid IPC sender URL."); }
  if (origin !== TRUSTED_ORIGIN) throw new Error("Untrusted IPC sender.");
}
