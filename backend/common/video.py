"""YouTube links: find the video id and keep one clean address."""
import re
from urllib.parse import parse_qs, urlparse

_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")


def youtube_id(url: str) -> str | None:
    try:
        u = urlparse((url or "").strip())
    except ValueError:
        return None
    host = (u.hostname or "").lower().removeprefix("www.").removeprefix("m.")
    found = None
    if host == "youtu.be":
        found = u.path.strip("/").split("/")[0]
    elif host in ("youtube.com", "youtube-nocookie.com"):
        if u.path == "/watch":
            found = (parse_qs(u.query).get("v") or [""])[0]
        else:
            parts = [p for p in u.path.split("/") if p]
            if len(parts) >= 2 and parts[0] in ("shorts", "embed", "live", "v"):
                found = parts[1]
    return found if found and _ID.match(found) else None


def clean_youtube(url: str) -> str:
    """The standard watch address, or an empty string when the link is not a YouTube video."""
    vid = youtube_id(url)
    return f"https://www.youtube.com/watch?v={vid}" if vid else ""
