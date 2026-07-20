import { registerAppHandlers } from "./app-handlers";
import { registerFileHandlers } from "./file-handlers";
import { registerSystemHandlers } from "./system-handlers";
import { registerAppearanceHandlers } from "./appearance-handlers";
import { registerNotificationHandlers } from "./notification-handlers";
import { registerSecureStorageHandlers } from "./secure-storage-handlers";
import { registerWindowHandlers } from "./window-handlers";

export function registerIpcHandlers(): void {
  registerAppHandlers();
  registerFileHandlers();
  registerSystemHandlers();
  registerNotificationHandlers();
  registerWindowHandlers();
  registerAppearanceHandlers();
  registerSecureStorageHandlers();
}
