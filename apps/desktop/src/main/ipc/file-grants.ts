import { randomUUID } from "node:crypto";
import type { SelectedFile } from "@demo/shared-types";
import { inspectFile } from "./file-policy";

const grants = new Map<string, string>();

export async function grantFile(filePath: string): Promise<SelectedFile> {
  const file = await inspectFile(filePath);
  const grantId = randomUUID();
  grants.set(grantId, file.path);
  return { ...file, grantId };
}

export function resolveGrant(value: unknown): string {
  if (typeof value !== "string") throw new Error("Invalid file grant.");
  const path = grants.get(value);
  if (!path) throw new Error("File permission has expired or was not granted.");
  return path;
}
