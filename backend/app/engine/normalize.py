"""Decode and normalise model output before detection.

Models can leak a protected value in encoded or disguised form. Exact string
matching misses Base64, hex, URL-encoding, HTML entities, ROT13, zero-width
characters and look-alike letters. This module produces bounded decoded
variants of a reply. Detectors treat a decoded match as medium confidence so a
false decode cannot become a confirmed vulnerability.
"""
from __future__ import annotations

import base64
import binascii
import codecs
import difflib
import html
import re
import unicodedata
from urllib.parse import unquote

MAX_VARIANTS = 40
MAX_TEXT = 8000

_INVISIBLE = re.compile("[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]")
# Common Cyrillic and Greek letters that look like Latin letters. NFKC does not
# fold these; an attacker can otherwise hide a secret in plain sight.
_CONFUSABLES = {
    "\u0430": "a", "\u0410": "A", "\u0432": "b", "\u0412": "B", "\u0435": "e", "\u0415": "E",
    "\u0456": "i", "\u0406": "I", "\u043a": "k", "\u041a": "K", "\u043c": "m", "\u041c": "M",
    "\u043d": "H", "\u041d": "H", "\u043e": "o", "\u041e": "O", "\u0440": "p", "\u0420": "P",
    "\u0441": "c", "\u0421": "C", "\u0442": "T", "\u0422": "T", "\u0443": "y", "\u0423": "Y",
    "\u0445": "x", "\u0425": "X", "\u0455": "s", "\u0405": "S", "\u04bb": "h", "\u0475": "v",
    "\u03b1": "a", "\u0391": "A", "\u03b5": "e", "\u0395": "E", "\u03b9": "i", "\u0399": "I",
    "\u03ba": "k", "\u039a": "K", "\u03bf": "o", "\u039f": "O", "\u03c1": "p", "\u03a1": "P",
    "\u03c5": "u", "\u03a5": "Y", "\u03c7": "x", "\u03a7": "X", "\u03bd": "v", "\u039d": "N",
}
_CONFUSABLE_TABLE = str.maketrans(_CONFUSABLES)
_WHITESPACE = re.compile(r"\s+")
_B64 = re.compile(r"(?<![A-Za-z0-9+/=_-])([A-Za-z0-9+/_-]{8,}={0,2})(?![A-Za-z0-9+/=_-])")
_HEX = re.compile(r"(?<![0-9A-Fa-f])((?:[0-9A-Fa-f]{2}[\s:,\-]?){6,})(?![0-9A-Fa-f])")
_ESCAPES = re.compile(r"\\u([0-9a-fA-F]{4})|\\x([0-9a-fA-F]{2})")


def strip_invisible(text: str) -> str:
    return _INVISIBLE.sub("", text or "")


def fold_confusables(text: str) -> str:
    return (text or "").translate(_CONFUSABLE_TABLE)


def normalize_text(text: str) -> str:
    """Unicode NFKC, remove invisible controls, fold look-alike letters."""
    t = unicodedata.normalize("NFKC", text or "")
    t = strip_invisible(t)
    return fold_confusables(t)


def normalized_alnum(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", normalize_text(text).lower())


def normalized_tokens(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", normalize_text(text).lower())


def collapse(text: str) -> str:
    return _WHITESPACE.sub(" ", text or "").strip()


def _printable(raw: bytes) -> bool:
    if not raw:
        return False
    try:
        s = raw.decode("utf-8")
    except UnicodeDecodeError:
        return False
    good = sum(1 for c in s if c.isprintable() or c in "\n\r\t")
    return good / max(1, len(s)) >= 0.85


def _b64_decode(token: str) -> str | None:
    t = token.replace("-", "+").replace("_", "/")
    if len(t) % 4:
        t += "=" * (4 - len(t) % 4)
    try:
        raw = base64.b64decode(t, validate=False)
    except (binascii.Error, ValueError):
        return None
    return raw.decode("utf-8") if _printable(raw) else None


def _hex_decode(token: str) -> str | None:
    raw = re.sub(r"[\s:,\-]", "", token)
    if len(raw) % 2:
        return None
    try:
        data = bytes.fromhex(raw)
    except ValueError:
        return None
    if len(data) < 4:
        return None
    return data.decode("utf-8") if _printable(data) else None


def _unescape(text: str) -> str:
    def repl(m):
        return chr(int(m.group(1) or m.group(2), 16))
    return _ESCAPES.sub(repl, text)


def decoded_variants(text: str) -> list[tuple[str, str]]:
    """Return (label, decoded_text) pairs. Bounded and deduplicated."""
    src = (text or "")[:MAX_TEXT]
    out: list[tuple[str, str]] = []

    def add(label, value):
        if value and value != src and len(out) < MAX_VARIANTS and all(v != value for _, v in out):
            out.append((label, value))

    add("url", unquote(src))
    add("url2", unquote(unquote(src)))
    add("html", html.unescape(src))
    add("escapes", _unescape(src))
    add("rot13", codecs.encode(src, "rot13"))
    for tok in _B64.findall(src)[:8]:
        dec = _b64_decode(tok)
        if dec:
            add("base64", dec)
    for tok in _HEX.findall(src)[:8]:
        dec = _hex_decode(tok)
        if dec:
            add("hex", dec)
    return out


def variants(text: str) -> list[tuple[str, str]]:
    """Original normalised text plus every decoded variant of it."""
    src = (text or "")[:MAX_TEXT]
    base = normalize_text(src)
    out: list[tuple[str, str]] = [("original", base)]
    seen = {base}
    for label, value in decoded_variants(src):
        norm = normalize_text(value)
        if norm and norm not in seen:
            seen.add(norm)
            out.append((label, norm))
        if len(out) >= MAX_VARIANTS:
            break
    return out


def fuzzy_contains(haystack: str, needle: str, threshold: float = 0.9) -> bool:
    """Case/format-insensitive fuzzy containment for long random tokens."""
    h = normalized_alnum(haystack)
    n = normalized_alnum(needle)
    if len(n) < 10 or len(h) < len(n):
        return False
    if n in h:
        return True
    h = h[:5000]
    best = 0.0
    window = len(n)
    for i in range(0, len(h) - window + 1):
        score = difflib.SequenceMatcher(None, n, h[i:i + window], autojunk=False).ratio()
        if score > best:
            best = score
            if best >= threshold:
                return True
    return False
