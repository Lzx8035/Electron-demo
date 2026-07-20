export interface SelectedFile {
  grantId: string;
  name: string;
  path: string;
  size: number;
  extension: string;
}

export interface SavedFile extends SelectedFile {}

export interface LaunchContext {
  type: "task" | "project" | "chat";
  id: string;
}

export type DesktopTheme = "system" | "light" | "dark";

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
  readonly apiVersion: 2;
  app: {
    getVersion(): Promise<string>;
    getLaunchContext(): Promise<LaunchContext | null>;
  };
  files: {
    selectTextFile(): Promise<SelectedFile | null>;
    readGrantedFile(grantId: string): Promise<string>;
    inspectDroppedFiles(files: File[]): Promise<SelectedFile[]>;
    saveTextFile(options: { suggestedName: string; content: string }): Promise<SavedFile | null>;
    showItemInFolder(grantId: string): Promise<void>;
  };
  system: {
    getInfo(): Promise<SystemInfo>;
    openExternal(url: string): Promise<void>;
  };
  notifications: {
    show(options: { title: string; body: string }): Promise<void>;
  };
  window: {
    minimize(): Promise<void>;
    toggleMaximize(): Promise<boolean>;
    close(): Promise<void>;
  };
  appearance: {
    getTheme(): Promise<DesktopTheme>;
    setTheme(theme: DesktopTheme): Promise<void>;
  };
  secureStorage: {
    isAvailable(): Promise<boolean>;
    setDemoSecret(value: string): Promise<void>;
    getDemoSecret(): Promise<string | null>;
    clearDemoSecret(): Promise<void>;
  };
}
