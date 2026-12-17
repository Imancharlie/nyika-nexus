"""Turn a Word or PDF file into article parts that a person then checks."""
import re
import zipfile
from xml.etree import ElementTree

from pypdf import PdfReader
from pypdf.errors import PyPdfError

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
MAX_XML = 15 * 1024 * 1024


class ExtractError(Exception):
    pass


def _docx(upload) -> list[tuple[bool, str]]:
    try:
        with zipfile.ZipFile(upload) as archive:
            if archive.getinfo("word/document.xml").file_size > MAX_XML:
                raise ExtractError("Faili ni kubwa mno.")
            raw = archive.read("word/document.xml")
        if b"<!DOCTYPE" in raw or b"<!ENTITY" in raw:
            raise ExtractError("Hatukuweza kusoma faili hili la Word.")
        root = ElementTree.fromstring(raw)
    except (zipfile.BadZipFile, KeyError, ElementTree.ParseError):
        raise ExtractError("Hatukuweza kusoma faili hili la Word.") from None
    lines = []
    for p in root.iter(f"{W}p"):
        text = "".join(t.text or "" for t in p.iter(f"{W}t")).strip()
        style = p.find(f"{W}pPr/{W}pStyle")
        name = (style.get(f"{W}val") or "").lower() if style is not None else ""
        if text:
            lines.append((name.startswith(("heading", "title")), text))
    return lines


def _pdf(upload) -> list[tuple[bool, str]]:
    try:
        pages = PdfReader(upload).pages[:40]
        text = "\n".join(page.extract_text() or "" for page in pages)
    except (PyPdfError, ValueError, KeyError, OSError):
        raise ExtractError("Hatukuweza kusoma PDF hii.") from None
    lines = []
    for block in re.split(r"\n\s*\n|\n(?=[A-Z0-9][^\n]{2,70}\n)", text):
        rows = [r.strip() for r in block.splitlines() if r.strip()]
        if not rows:
            continue
        if len(rows[0]) < 70 and not rows[0].endswith((".", ",", ";")):
            lines.append((True, rows[0]))
            rows = rows[1:]
        if rows:
            lines.append((False, " ".join(rows)))
    return lines


def read_document(upload) -> dict:
    name = upload.name.lower()
    if upload.size > 15 * 1024 * 1024:
        raise ExtractError("Faili lisizidi MB 15.")
    if name.endswith(".docx"):
        lines = _docx(upload)
    elif name.endswith(".pdf"):
        lines = _pdf(upload)
    else:
        raise ExtractError("Chagua faili la Word (.docx) au PDF.")
    if not lines:
        raise ExtractError("Faili halina maandishi. Kama ni picha iliyoskaniwa, andika makala hapa.")
    title = lines[0][1][:160]
    parts: list[dict] = []
    for heading, text in lines[1:]:
        if heading or not parts:
            parts.append({"title": text[:120] if heading else "", "body": "" if heading else text})
        else:
            parts[-1]["body"] = f"{parts[-1]['body']}\n{text}".strip()
    return {"title": title, "sections": [p for p in parts if p["body"]][:20]}
