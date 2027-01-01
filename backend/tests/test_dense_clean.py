from __future__ import annotations

from vault_search.chunking import chunk_document
from vault_search.dense_clean import clean_dense_body, clean_url


def test_preserves_code_fences_verbatim() -> None:
    text = (
        "설명 [[링크|별칭]] 본문\n\n"
        "```python\n"
        "url = 'https://example.com/a/b?token=1234567890abcdef'\n"
        "# [[not_a_link]]\n"
        "```\n\n"
        "![[diagram.png]] 끝"
    )
    cleaned = clean_dense_body(text)
    assert "별칭" in cleaned
    assert "[[링크" not in cleaned
    assert "diagram.png" not in cleaned
    assert "url = 'https://example.com/a/b?token=1234567890abcdef'" in cleaned
    assert "# [[not_a_link]]" in cleaned


def test_tilde_code_fence_preserved() -> None:
    text = "~~~md\n![[photo.jpg]]\n[[raw]]\n~~~\n외부 ![alt](https://a.com/x.png)"
    cleaned = clean_dense_body(text)
    assert "![[photo.jpg]]" in cleaned
    assert "[[raw]]" in cleaned
    assert "외부 alt" in cleaned
    assert "https://a.com/x.png" not in cleaned


def test_strips_asset_embeds_and_unwraps_note_transclusions() -> None:
    text = (
        "첨부 ![[scan_001.pdf]] ![[img.WEBP|너비300]] ![[clip.mp4]]\n"
        "인용 ![[회의록]] 및 ![[세부노트|요약별칭]]"
    )
    cleaned = clean_dense_body(text)
    assert "scan_001.pdf" not in cleaned
    assert "img.WEBP" not in cleaned
    assert "clip.mp4" not in cleaned
    assert "회의록" in cleaned
    assert "요약별칭" in cleaned
    assert "세부노트" not in cleaned


def test_markdown_links_images_and_wikilinks() -> None:
    text = (
        "![배선도](assets/wire.png) 참고 [규정 문서](https://example.org/rules) "
        "및 [[전기설비#점검|점검항목]] 그리고 [[관리규약#제10조]]"
    )
    cleaned = clean_dense_body(text)
    assert "배선도" in cleaned
    assert "assets/wire.png" not in cleaned
    assert "규정 문서" in cleaned
    assert "example.org" not in cleaned
    assert "점검항목" in cleaned
    assert "전기설비" not in cleaned
    assert "관리규약 제10조" in cleaned


def test_clean_url_strips_scheme_query_and_opaque_segments() -> None:
    url = "https://www.example.co.kr/docs/ev-charger/550e8400-e29b-41d4-a716-446655440000?ref=abc#top"
    cleaned = clean_url(url)
    assert cleaned == "example docs ev charger"
    assert clean_url("https://127.0.0.1/1234567890") == ""


def test_strips_html_comments_tags_and_horizontal_rules() -> None:
    text = (
        "앞부분 <!-- 숨김 주석 --> <span>강조</span>\n"
        "---\n"
        "***\n"
        "뒷부분"
    )
    cleaned = clean_dense_body(text)
    assert "숨김 주석" not in cleaned
    assert "<span>" not in cleaned
    assert "강조" in cleaned
    assert "---" not in cleaned
    assert "***" not in cleaned
    assert "앞부분" in cleaned and "뒷부분" in cleaned


def test_chunk_document_keeps_raw_content_and_cleans_embedding_text() -> None:
    doc = "# 제목\n\n설비 점검 ![[photo.png]] [[관련문서|점검기준]] 확인 완료되었습니다."
    for strategy in ("paragraph-v1", "markdown-v2"):
        chunks = chunk_document(doc, "notes/test.md", strategy=strategy)
        assert chunks
        joined_content = "\n".join(c.content for c in chunks)
        joined_emb = "\n".join(c.embedding_text for c in chunks)
        assert "![[photo.png]]" in joined_content
        assert "[[관련문서|점검기준]]" in joined_content
        assert "photo.png" not in joined_emb
        assert "[[관련문서" not in joined_emb
        assert "점검기준" in joined_emb


def test_paragraph_chunk_falls_back_when_clean_is_empty() -> None:
    doc = "![[only_an_image_attachment.png]]"
    chunks = chunk_document(doc, "notes/img.md", strategy="paragraph-v1")
    assert len(chunks) == 1
    assert chunks[0].content == doc
    assert chunks[0].embedding_text == doc
