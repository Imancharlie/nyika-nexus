import { toast } from "sonner";

/** Short messages that appear for a few seconds and fade by themselves: a warning when something is missing, a notice when something happened. */
export const warn = (title: string, text: string) => { toast.warning(title, { description: text, duration: 4500 }); };
export const inform = (title: string, text: string) => { toast(title, { description: text, duration: 4000 }); };
