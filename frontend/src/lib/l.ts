import { useCallback } from "react";
import { useLanguage } from "@/i18n/LanguageContext";
import { formatDate } from "@/lib/utils";

/** L("Kiswahili", "English") picks the text for the current language. */
export const useL = () => {
  const { lang } = useLanguage();
  const L = useCallback((sw: string, en: string) => (lang === "en" ? en || sw : sw), [lang]);
  const day = useCallback((value?: string | null) => (value ? formatDate(value.length === 10 ? `${value}T12:00` : value, lang) : ""), [lang]);
  return { L, lang, day };
};

export const num = (value: number, digits = 1) =>
  value.toLocaleString("en-US", { maximumFractionDigits: digits });

const WEEKDAYS = {
  sw: ["Jumapili", "Jumatatu", "Jumanne", "Jumatano", "Alhamisi", "Ijumaa", "Jumamosi"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
/** Short names that stay different from each other: "Jtatu", "Jnne", "Jtano", not three times "Jum". */
const SHORT_SW = ["Jpili", "Jtatu", "Jnne", "Jtano", "Alh", "Ijm", "Jmosi"];
export const weekdayShort = (iso: string, lang: "sw" | "en") => {
  const d = new Date(`${iso}T12:00`).getDay();
  return lang === "sw" ? SHORT_SW[d] : WEEKDAYS.en[d].slice(0, 3);
};
export const weekday = (iso: string, lang: "sw" | "en") => WEEKDAYS[lang][new Date(`${iso}T12:00`).getDay()];

export const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** The earliest day a customer can book: the day after tomorrow. The server holds the same rule. */
export const firstBookableDay = () => {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  return isoDay(d);
};

/** "10 hadi 20 Januari": the short form for campaign dates. */
export const dateRange = (from: string, to: string, lang: "sw" | "en") => {
  const a = formatDate(`${from}T12:00`, lang).split(" ");
  const b = formatDate(`${to}T12:00`, lang).split(" ");
  const join = lang === "en" ? "to" : "hadi";
  return a[1] === b[1] ? `${a[0]} ${join} ${b[0]} ${b[1]}` : `${a[0]} ${a[1]} ${join} ${b[0]} ${b[1]}`;
};

/** Days up to 60 days away, then months. */
export const countdown = (from: string, lang: "sw" | "en") => {
  const today = new Date(`${isoDay(new Date())}T12:00`).getTime();
  const days = Math.round((new Date(`${from}T12:00`).getTime() - today) / 86400000);
  if (days <= 0) return { num: lang === "en" ? "Now" : "Sasa", unit: lang === "en" ? "open" : "iko wazi" };
  if (days <= 60)
    return { num: String(days), unit: lang === "en" ? (days === 1 ? "day left" : "days left") : "siku zimebaki" };
  return { num: String(Math.round(days / 30)), unit: lang === "en" ? "months left" : "miezi imebaki" };
};

/** Swahili clock: 07:00 is "saa 1 asubuhi". */
export const clock = (hhmm: string, lang: "sw" | "en") => {
  const [h, m] = hhmm.split(":").map(Number);
  if (lang === "en") return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
  const sw = (h + 6) % 12 || 12;
  const part = h >= 4 && h < 12 ? "asubuhi" : h >= 12 && h < 16 ? "mchana" : h >= 16 && h < 19 ? "jioni" : "usiku";
  return `saa ${sw}${m ? ` na dakika ${m}` : ""} ${part}`;
};

export const CROPS: { v: string; en: string }[] = [
  { v: "Mahindi", en: "Maize" }, { v: "Mpunga", en: "Rice" }, { v: "Maharage", en: "Beans" },
  { v: "Nyanya", en: "Tomatoes" }, { v: "Vitunguu", en: "Onions" }, { v: "Viazi", en: "Potatoes" },
  { v: "Alizeti", en: "Sunflower" }, { v: "Pamba", en: "Cotton" }, { v: "Miwa", en: "Sugarcane" },
  { v: "Korosho", en: "Cashew" }, { v: "Kahawa", en: "Coffee" }, { v: "Mkonge", en: "Sisal" },
  { v: "Karafuu", en: "Cloves" }, { v: "Nazi", en: "Coconut" },
  { v: "Mengine", en: "Other" },
];
export const FERTILISERS: { v: string; en: string }[] = [
  { v: "DAP", en: "DAP" }, { v: "Urea", en: "Urea" }, { v: "CAN", en: "CAN" }, { v: "NPK", en: "NPK" },
  { v: "Samadi", en: "Manure" }, { v: "Mboji", en: "Compost" }, { v: "Situmii", en: "None" },
];
export const pick = (list: { v: string; en: string }[], value: string, lang: "sw" | "en") =>
  lang === "en" ? list.find((c) => c.v === value)?.en ?? value : value;

/** "ekari 2.5" / "2.5 acres" */
export const acreText = (n: number, lang: "sw" | "en") => (lang === "sw" ? `ekari ${num(n)}` : `${num(n)} ${n === 1 ? "acre" : "acres"}`);
