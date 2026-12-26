import { toast } from "sonner";

/** Takes the person to the field that needs attention: scrolls it to the middle, puts the cursor in it and flashes it once. Mark a field with data-field="name". */
export const reveal = (field: string) => {
  window.setTimeout(() => {
    const box = document.querySelector<HTMLElement>(`[data-field="${field}"]`);
    if (!box) return;
    box.scrollIntoView({ behavior: "smooth", block: "center" });
    (box.matches("input, textarea, select") ? box : box.querySelector<HTMLElement>("input:not([type=file]):not([type=hidden]), textarea, select"))?.focus({ preventScroll: true });
    box.classList.remove("field-flash");
    void box.offsetWidth; // so the flash can run again
    box.classList.add("field-flash");
    window.setTimeout(() => box.classList.remove("field-flash"), 1800);
  }, 90);
};

/** Short messages that appear for a few seconds and fade by themselves. Pass the field and the page scrolls to it. */
export const warn = (title: string, text: string, field?: string) => {
  toast.warning(title, { description: text, duration: 4500 });
  if (field) reveal(field);
};
export const inform = (title: string, text: string) => { toast(title, { description: text, duration: 4000 }); };
