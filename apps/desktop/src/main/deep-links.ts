import type { LaunchContext } from "@demo/shared-types";

let launchContext: LaunchContext | null = null;

export function acceptDeepLink(rawValue: string): LaunchContext | null {
  let url: URL;
  try { url = new URL(rawValue); } catch { return null; }
  if (url.protocol !== "easyxai:") return null;
  const type = url.hostname;
  const id = url.pathname.replace(/^\//, "");
  if (!(type === "task" || type === "project" || type === "chat") || !/^[\w-]{1,128}$/.test(id)) return null;
  launchContext = { type, id };
  return launchContext;
}

export function getLaunchContext(): LaunchContext | null { return launchContext; }

export function findDeepLink(args: string[]): string | undefined {
  return args.find((value) => value.startsWith("easyxai://"));
}
