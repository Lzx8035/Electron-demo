import { contextBridge, ipcRenderer, webUtils } from "electron";
import { IPC_CHANNELS, type DesktopApi } from "@demo/shared-types";

const desktopApi = {
  isElectron: true,
  apiVersion: 2,
  app: {
    getVersion: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_VERSION),
    getLaunchContext: () => ipcRenderer.invoke(IPC_CHANNELS.APP_GET_LAUNCH_CONTEXT)
  },
  files: {
    selectTextFile: () => ipcRenderer.invoke(IPC_CHANNELS.FILE_SELECT_TEXT),
    readGrantedFile: (grantId) => ipcRenderer.invoke(IPC_CHANNELS.FILE_READ_GRANTED, grantId),
    inspectDroppedFiles: (files) => ipcRenderer.invoke(IPC_CHANNELS.FILE_INSPECT_DROPPED, files.map((file) => webUtils.getPathForFile(file))),
    saveTextFile: (options) => ipcRenderer.invoke(IPC_CHANNELS.FILE_SAVE_TEXT, options),
    showItemInFolder: (grantId) => ipcRenderer.invoke(IPC_CHANNELS.FILE_SHOW_IN_FOLDER, grantId)
  },
  system: {
    getInfo: () => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_GET_INFO),
    openExternal: (url) => ipcRenderer.invoke(IPC_CHANNELS.SYSTEM_OPEN_EXTERNAL, url)
  },
  notifications: { show: (options) => ipcRenderer.invoke(IPC_CHANNELS.NOTIFICATION_SHOW, options) },
  window: {
    minimize: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_MINIMIZE),
    toggleMaximize: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_TOGGLE_MAXIMIZE),
    close: () => ipcRenderer.invoke(IPC_CHANNELS.WINDOW_CLOSE)
  },
  appearance: {
    getTheme: () => ipcRenderer.invoke(IPC_CHANNELS.APPEARANCE_GET_THEME),
    setTheme: (theme) => ipcRenderer.invoke(IPC_CHANNELS.APPEARANCE_SET_THEME, theme)
  },
  secureStorage: {
    isAvailable: () => ipcRenderer.invoke(IPC_CHANNELS.SECURE_STORAGE_IS_AVAILABLE),
    setDemoSecret: (value) => ipcRenderer.invoke(IPC_CHANNELS.SECURE_STORAGE_SET_DEMO, value),
    getDemoSecret: () => ipcRenderer.invoke(IPC_CHANNELS.SECURE_STORAGE_GET_DEMO),
    clearDemoSecret: () => ipcRenderer.invoke(IPC_CHANNELS.SECURE_STORAGE_CLEAR_DEMO)
  }
} satisfies DesktopApi;

contextBridge.exposeInMainWorld("desktop", desktopApi);
