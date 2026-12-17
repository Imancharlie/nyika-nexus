import { API_BASE, api } from "@/lib/api";

const PAUSED = "agrimika-push-off";

export const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const keyBytes = (key: string) => {
  const raw = atob((key + "=".repeat((4 - (key.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** The service worker, or null when there is none (for example with the development server). */
const worker = async () => {
  if (!pushSupported()) return null;
  const known = await navigator.serviceWorker.getRegistration();
  return known ? navigator.serviceWorker.ready : null;
};

export const pushOn = async () => {
  if (!pushSupported() || Notification.permission !== "granted") return false;
  const reg = await worker();
  return Boolean(reg && (await reg.pushManager.getSubscription()));
};

const sameKey = (sub: PushSubscription, key: Uint8Array) => {
  const used = sub.options.applicationServerKey;
  if (!used) return false;
  const bytes = new Uint8Array(used);
  return bytes.length === key.length && bytes.every((b, i) => b === key[i]);
};

const register = async (pushKey: string) => {
  const reg = await worker();
  if (!reg) throw new Error("no-worker");
  const key = keyBytes(pushKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub, key)) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const json = sub.toJSON();
  await api.post("/push/subscribe/", { endpoint: json.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth });
};

/** Call this from a tap: browsers only show their permission question after one. */
export const turnOnPush = async (pushKey: string): Promise<"on" | "blocked" | "failed"> => {
  if (!pushSupported() || !pushKey) return "failed";
  const answer = await Notification.requestPermission();
  if (answer !== "granted") return "blocked";
  try {
    await register(pushKey);
    localStorage.removeItem(PAUSED);
    return "on";
  } catch {
    return "failed";
  }
};

/** After login: if this phone already allowed notifications, connect them to this person. */
export const keepPush = async (pushKey: string) => {
  if (!pushKey || !pushSupported() || Notification.permission !== "granted" || localStorage.getItem(PAUSED)) return;
  await register(pushKey).catch(() => undefined);
};

export const turnOffPush = async () => {
  localStorage.setItem(PAUSED, "1");
  const sub = await (await worker())?.pushManager.getSubscription();
  if (!sub) return;
  await api.request("/push/subscribe/", { method: "DELETE", body: { endpoint: sub.endpoint } }).catch(() => undefined);
  await sub.unsubscribe();
};

export const dropPush = async (access?: string) => {
  const sub = await (await worker())?.pushManager.getSubscription();
  if (!sub) return;
  if (access)
    await fetch(`${API_BASE}/push/subscribe/`, {
      method: "DELETE",
      keepalive: true,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${access}` },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => undefined);
  await sub.unsubscribe().catch(() => undefined);
};
