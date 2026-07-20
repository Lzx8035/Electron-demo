import { registerAppHandlers } from "./app-handlers";
import { registerFileHandlers } from "./file-handlers";
import { registerSystemHandlers } from "./system-handlers";

export function registerIpcHandlers(): void {
  registerAppHandlers();
  registerFileHandlers();
  registerSystemHandlers();
}
