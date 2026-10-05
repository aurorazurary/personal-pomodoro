export type NotifyPermission = NotificationPermission | "unsupported";

export function getNotificationPermission(): NotifyPermission {
  return typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported";
}

/**
 * Ask the browser for permission. Must be called straight from a click/change handler,
 * or browsers (Edge especially) silently block the prompt.
 */
export async function requestNotificationPermission(): Promise<NotifyPermission> {
  const current = getNotificationPermission();
  if (current !== "default") return current;
  return Notification.requestPermission();
}

export function showNotification(title: string, body: string): void {
  if (getNotificationPermission() === "granted") {
    new Notification(title, { body, tag: "pomodoro" });
  }
}
