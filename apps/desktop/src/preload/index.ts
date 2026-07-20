import { contextBridge, ipcRenderer, webUtils } from "electron";
import { IPC_CHANNELS, type DesktopApi } from "@demo/shared-types";

const desktopApi = {
  isElectron: true,
  apiVersion: 1,
  app: {
    getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_VERSION)
  },
  files: {
    selectTextFile: () => ipcRenderer.invoke(IPC_CHANNELS.FILE_SELECT_TEXT),
    readTextFile: (path) => ipcRenderer.invoke(IPC_CHANNELS.FILE_READ_TEXT, path),
    getPathForFile: (file) => webUtils.getPathForFile(file),
    inspectDroppedFiles: (paths) => ipcRenderer.invoke(IPC_CHANNELS.FILE_INSPECT_DROPPED, paths)
  },
  system: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_GET_INFO),
    openExternal: (url) => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_OPEN_EXTERNAL, url)
  }
} satisfies DesktopApi;

contextBridge.exposeInMainWorld("desktop", desktopApi);
