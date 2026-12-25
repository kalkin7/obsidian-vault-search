from pathlib import Path

import pytest

from vault_search.scope import glob_match, is_in_scope, normalize_relative, resolve_inside_vault


def test_double_star_matches_root_and_nested():
    assert glob_match("root.md", "**/*.md")
    assert glob_match("folder/note.md", "**/*.md")


def test_scope_include_exclude():
    assert is_in_scope("2_Area/note.md", ["2_Area/**"], ["9_System/**"])
    assert not is_in_scope("9_System/note.md", ["**/*.md"], ["9_System/**"])
    assert not is_in_scope("2_Area/image.png", ["2_Area/**"], [])


def test_path_traversal_rejected(tmp_path: Path):
    with pytest.raises(ValueError):
        normalize_relative("../outside.md")
    with pytest.raises(ValueError):
        resolve_inside_vault(tmp_path, "../outside.md")


def test_iter_vault_files_skips_md_directories(tmp_path: Path):
    from vault_search.scope import iter_vault_files

    (tmp_path / "folder.md").mkdir()
    (tmp_path / "real.md").write_text("ok", encoding="utf-8")
    assert iter_vault_files(tmp_path, ["**/*.md"], []) == ["real.md"]
