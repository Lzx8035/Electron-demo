export const IPC_CHANNELS = {
  APP_GET_VERSION: "app:get-version",
  FILE_SELECT_TEXT: "files:select-text",
  FILE_READ_TEXT: "files:read-text",
  FILE_INSPECT_DROPPED: "files:inspect-dropped",
  SYSTEM_GET_INFO: "system:get-info",
  SYSTEM_OPEN_EXTERNAL: "system:open-external"
} as const;
