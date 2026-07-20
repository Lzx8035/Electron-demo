export const DEV_URL = "http://127.0.0.1:3000";
export const APP_URL = __PRODUCTION_WEB_URL__ || DEV_URL;
export const TRUSTED_ORIGIN = new URL(APP_URL).origin;
export const IS_DEVELOPMENT = __PRODUCTION_WEB_URL__ === "";
