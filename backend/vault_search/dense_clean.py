from __future__ import annotations

import re

# Fenced code block opener/closer (up to 3 leading spaces, ``` or ~~~)
_FENCE_OPEN_RE = re.compile(r"^\s{0,3}(`{3,}|~{3,})")

# Obsidian asset/media extensions whose embeds carry no searchable semantic prose
_ASSET_EXTS = (
    "png|jpe?g|gif|webp|svg|bmp|ico|pdf|mp3|mp4|wav|m4a|mov|webm|"
    "avif|heic|tiff?|ogg|flac|aac|zip|csv|xlsx|docx|pptx"
)
_OBSIDIAN_EMBED_RE = re.compile(r"!\[\[([^\]\r\n]+)\]\]")
_ASSET_EXT_RE = re.compile(rf"\.(?:{_ASSET_EXTS})(?:#.*)?$", re.IGNORECASE)

# Markdown images and links
_MD_IMAGE_RE = re.compile(r"!\[([^\]\r\n]*)\]\((?:[^()\r\n]|\([^()\r\n]*\))*\)")
_MD_LINK_RE = re.compile(r"\[([^\]\r\n]*)\]\((?:[^()\r\n]|\([^()\r\n]*\))*\)")

# Obsidian wikilinks: [[target|alias]] or [[target#heading]] or [[target]]
_WIKILINK_RE = re.compile(r"\[\[([^\]\r\n]+)\]\]")

# Bare HTTP/HTTPS URLs
_BARE_URL_RE = re.compile(r"https?://[^\s<>()\[\]\"']+")

# HTML comments and tags
_HTML_COMMENT_RE = re.compile(r"<!--.*?-->", re.DOTALL)
_HTML_TAG_RE = re.compile(r"</?[A-Za-z][A-Za-z0-9-]*(?:\s+[^<>]*)?/?>")

# Horizontal rules (e.g., ---, ***, ___)
_HR_LINE_RE = re.compile(r"^\s*(?:[-*_]\s*){3,}$")

# Opaque tokens in URL paths (UUIDs, long hex/base64-like segments, pure digits)
_UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.IGNORECASE
)
_OPAQUE_SEG_RE = re.compile(r"^(?:[0-9a-f]{12,}|[A-Za-z0-9_-]{24,}|\d+)$", re.IGNORECASE)
_COMMON_TLD_RE = re.compile(
    r"\.(?:com|org|net|io|kr|co\.kr|go\.kr|or\.kr|ac\.kr|gov|edu|dev|app|ai|info|biz|me|tv|uk|jp|de|fr)$",
    re.IGNORECASE,
)


def clean_url(url: str) -> str:
    """Turn a bare URL into compact human-readable words, or empty if non-informative."""
    raw = url.strip().rstrip(".,;:!?")
    raw = re.sub(r"^https?://", "", raw, flags=re.IGNORECASE)
    raw = re.sub(r"^www\.", "", raw, flags=re.IGNORECASE)
    # Drop query string and fragment
    raw = raw.split("?", 1)[0].split("#", 1)[0].strip("/")
    if not raw:
        return ""
    parts = raw.split("/")
    host = parts[0]
    host = _COMMON_TLD_RE.sub("", host)
    kept: list[str] = []
    if host and len(host) >= 2 and not host.replace(".", "").isdigit():
        kept.append(host.replace(".", " "))
    for seg in parts[1:]:
        seg_clean = seg.strip()
        if not seg_clean:
            continue
        # Strip file extension only when meaningful text precedes it
        seg_no_ext = re.sub(r"\.(?:html?|php|aspx?|jsp)$", "", seg_clean, flags=re.IGNORECASE)
        if _UUID_RE.match(seg_no_ext) or _OPAQUE_SEG_RE.match(seg_no_ext):
            continue
        words = re.sub(r"[-_+.]+", " ", seg_no_ext).strip()
        if len(words) >= 2 and re.search(r"[A-Za-z가-힣]", words):
            kept.append(words)
    result = re.sub(r"\s+", " ", " ".join(kept)).strip()
    return result


def _replace_obsidian_embed(match: re.Match[str]) -> str:
    inner = match.group(1).strip()
    if "|" in inner:
        target, alias = inner.split("|", 1)
        if _ASSET_EXT_RE.search(target.strip()):
            return ""
        alias_clean = alias.strip()
        return alias_clean if alias_clean else _replace_wikilink_inner(target)
    if _ASSET_EXT_RE.search(inner):
        return ""
    return _replace_wikilink_inner(inner)


def _replace_wikilink_inner(inner: str) -> str:
    inner = inner.strip()
    if "|" in inner:
        _target, alias = inner.split("|", 1)
        return alias.strip()
    if "#" in inner:
        target, heading = inner.split("#", 1)
        target = target.strip()
        heading = heading.lstrip("^").strip()
        if target and heading:
            return f"{target} {heading}"
        return target or heading
    return inner


def _clean_prose_segment(text: str) -> str:
    """Clean a non-code-fence Markdown prose segment for dense embedding."""
    if not text:
        return ""
    # Remove HTML comments first (may span multiple lines)
    cleaned = _HTML_COMMENT_RE.sub(" ", text)
    # Strip Obsidian embeds (drop media/assets, unwrap note transclusions)
    cleaned = _OBSIDIAN_EMBED_RE.sub(_replace_obsidian_embed, cleaned)
    # Replace Markdown images with alt text
    cleaned = _MD_IMAGE_RE.sub(lambda m: m.group(1).strip(), cleaned)
    # Unwrap wikilinks
    cleaned = _WIKILINK_RE.sub(lambda m: _replace_wikilink_inner(m.group(1)), cleaned)
    # Replace Markdown links with label
    cleaned = _MD_LINK_RE.sub(lambda m: m.group(1).strip(), cleaned)
    # Clean bare URLs
    cleaned = _BARE_URL_RE.sub(lambda m: clean_url(m.group(0)), cleaned)
    # Remove inline/block HTML tags
    cleaned = _HTML_TAG_RE.sub(" ", cleaned)

    out_lines: list[str] = []
    for line in cleaned.splitlines():
        if _HR_LINE_RE.match(line):
            continue
        # Collapse repeated spaces/tabs while preserving leading indentation lightly
        normalized = re.sub(r"[ \t]{2,}", " ", line).strip()
        out_lines.append(normalized)
    result = "\n".join(out_lines)
    # Collapse 3+ consecutive newlines to a single blank line
    result = re.sub(r"\n{3,}", "\n\n", result)
    return result.strip()


def clean_dense_body(text: str) -> str:
    """Clean Markdown/URL/media noise from embedding input while preserving code fences verbatim."""
    if not text:
        return ""
    lines = text.splitlines()
    segments: list[tuple[bool, list[str]]] = []
    buf: list[str] = []
    in_fence = False
    fence_close_re: re.Pattern[str] | None = None

    for line in lines:
        if not in_fence:
            m = _FENCE_OPEN_RE.match(line)
            if m:
                if buf:
                    segments.append((False, buf))
                    buf = []
                marker = m.group(1)
                fence_close_re = re.compile(
                    rf"^\s{{0,3}}{re.escape(marker[0])}{{{len(marker)},}}\s*$"
                )
                in_fence = True
                buf.append(line)
                continue
            buf.append(line)
        else:
            buf.append(line)
            if fence_close_re is not None and fence_close_re.match(line):
                segments.append((True, buf))
                buf = []
                in_fence = False
                fence_close_re = None

    if buf:
        segments.append((in_fence, buf))

    rendered: list[str] = []
    for is_code, seg_lines in segments:
        block = "\n".join(seg_lines)
        if is_code:
            rendered.append(block)
        else:
            cleaned = _clean_prose_segment(block)
            if cleaned:
                rendered.append(cleaned)
    return "\n\n".join(rendered).strip()
