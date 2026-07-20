import { Notification, type Session } from "electron";

const registeredSessions = new WeakSet<Session>();

export function registerDownloadManager(session: Session): void {
  if (registeredSessions.has(session)) return;
  registeredSessions.add(session);
  session.on("will-download", (_event, item) => {
    item.once("done", (_doneEvent, state) => {
      if (state === "completed" && Notification.isSupported()) {
        new Notification({ title: "Download complete", body: item.getFilename() }).show();
      }
    });
  });
}
