import { ipcMain, Notification } from "electron";
import { IPC_CHANNELS } from "@demo/shared-types";
import { assertTrustedSender } from "./security";

export function registerNotificationHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.NOTIFICATION_SHOW, (event, value: unknown) => {
    assertTrustedSender(event);
    if (!value || typeof value !== "object") throw new Error("Invalid notification.");
    const { title, body } = value as Record<string, unknown>;
    if (typeof title !== "string" || title.length < 1 || title.length > 80 || typeof body !== "string" || body.length > 240) throw new Error("Invalid notification content.");
    if (!Notification.isSupported()) throw new Error("Notifications are not supported on this system.");
    new Notification({ title, body }).show();
  });
}
