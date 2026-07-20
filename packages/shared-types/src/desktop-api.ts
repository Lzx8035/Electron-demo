export interface SelectedFile {
  name: string;
  path: string;
  size: number;
  extension: string;
}

export interface SystemInfo {
  platform: NodeJS.Platform;
  arch: string;
  versions: {
    electron: string;
    chrome: string;
    node: string;
  };
}

export interface DesktopApi {
  readonly isElectron: true;
  readonly apiVersion: 1;
  app: {
    getVersion(): Promise<string>;
  };
  files: {
    selectTextFile(): Promise<SelectedFile | null>;
    readTextFile(path: string): Promise<string>;
    getPathForFile(file: File): string;
    inspectDroppedFiles(paths: string[]): Promise<SelectedFile[]>;
  };
  system: {
    getInfo(): Promise<SystemInfo>;
    openExternal(url: string): Promise<void>;
  };
}
