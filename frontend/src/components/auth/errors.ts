import { ApiError } from "@/lib/api";

/** Plain words for the problems every sign-in screen shares. */
export const authError = (err: unknown, L: (sw: string, en: string) => string, wrong?: string) => {
  const status = err instanceof ApiError ? err.status : -1;
  if (status === 0) return L("Hakuna mtandao. Jaribu tena.", "No connection. Try again.");
  if (status === 429) return L("Umejaribu mara nyingi. Subiri kidogo kisha jaribu tena.", "Too many tries. Wait a while, then try again.");
  if (status === 500 || status === 502 || status === 504) return L("Seva haipatikani kwa sasa. Jaribu tena baada ya muda.", "The server cannot be reached right now. Try again in a moment.");
  if (status === 503) return L("SMS haikutumwa. Jaribu tena au wasiliana nasi.", "The SMS was not sent. Try again or contact us.");
  if (status === 400 && wrong) return wrong;
  return L("Kuna tatizo. Jaribu tena.", "Something went wrong. Try again.");
};
export const WRONG_CODE = ["Msimbo si sahihi au muda wake umeisha.", "That code is wrong or has expired."] as const;
export const EASY_PASSWORD = ["Nenosiri hili ni rahisi kukisia. Jaribu jingine.", "This password is easy to guess. Try another."] as const;
export const localPhone = (phone: string) => phone.replace(/^\+255(\d{3})(\d{3})(\d{3})$/, "0$1 $2 $3");
