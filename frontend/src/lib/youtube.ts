/** The 11-character id of a YouTube video, from any common link. Empty when the link is not YouTube. */
export const youtubeId = (url?: string | null): string => {
  if (!url) return "";
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^(www|m)\./, "");
    let id = "";
    if (host === "youtu.be") id = u.pathname.split("/")[1] ?? "";
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") id = u.searchParams.get("v") ?? "";
      else {
        const [kind, value] = u.pathname.split("/").filter(Boolean);
        if (["shorts", "embed", "live", "v"].includes(kind)) id = value ?? "";
      }
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
};
