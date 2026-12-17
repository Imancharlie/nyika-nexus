/** Messages the farmer cannot miss: a warning when something is missing, a short notice when something happened. WarnHost shows them. */
export type Warning = { title: string; text: string; tone?: "warn" | "info" };
type Listener = (w: Warning) => void;
let listener: Listener | null = null;

export const onWarn = (fn: Listener | null) => { listener = fn; };
export const warn = (title: string, text: string) => listener?.({ title, text, tone: "warn" });
export const inform = (title: string, text: string) => listener?.({ title, text, tone: "info" });
