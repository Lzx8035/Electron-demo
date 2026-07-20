import { extname, basename } from "node:path";
import { stat } from "node:fs/promises";
import type { SelectedFile } from "@demo/shared-types";

export const ALLOWED_EXTENSIONS = new Set([".txt", ".md", ".json", ".csv"]);
export const MAX_FILE_SIZE = 5 * 1024 * 1024;

export function validateFilePath(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error("Invalid file path.");
  }
  const extension = extname(value).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw new Error(`File type ${extension || "unknown"} is not allowed.`);
  }
  return value;
}

export async function inspectFile(filePath: string): Promise<Omit<SelectedFile, "grantId">> {
  const safePath = validateFilePath(filePath);
  const info = await stat(safePath);
  if (!info.isFile()) throw new Error("The selected path is not a file.");
  if (info.size > MAX_FILE_SIZE) throw new Error("File exceeds the 5 MB limit.");
  return {
    name: basename(safePath),
    path: safePath,
    size: info.size,
    extension: extname(safePath).toLowerCase()
  };
}
