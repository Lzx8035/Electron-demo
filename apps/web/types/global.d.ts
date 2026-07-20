import type { DesktopApi } from "@demo/shared-types";

declare global {
  interface Window {
    desktop?: DesktopApi;
  }
}

export {};
