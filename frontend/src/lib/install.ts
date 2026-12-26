import { useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let event: InstallEvent | null = null;
let done = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

const installed = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

const isApple = () => !/Android/.test(navigator.userAgent) && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

// The browser can fire this before React starts, so it is caught as soon as this file loads.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); event = e as InstallEvent; tell(); });
  window.addEventListener("appinstalled", () => { event = null; done = true; tell(); });
}

/** "button": one tap installs. "apple": the person must use the Share menu. "none": installed, or not possible here. */
export type InstallWay = "button" | "apple" | "none";
// "Add to your phone" is for phones and tablets. A computer with a mouse never sees it.
const onComputer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches && !navigator.maxTouchPoints;
const way = (): InstallWay => (done || installed() || onComputer() ? "none" : event ? "button" : isApple() ? "apple" : "none");

export const useInstall = () => {
  const how = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, way, () => "none" as InstallWay);
  const install = async () => {
    const e = event;
    if (!e) return false;
    event = null; // It can be used only once.
    await e.prompt();
    const { outcome } = await e.userChoice;
    tell();
    return outcome === "accepted";
  };
  return { how, install };
};
