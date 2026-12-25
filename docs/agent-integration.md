# Agent integration

AI coding agents (Claude Code, Codex, Antigravity, OpenCode, …) only use a
search service if they can discover it. This plugin installs three artifacts
into a vault so agents find and use `vault-search`:

1. **A search wrapper** (`search.ps1`) in the plugin directory — path
   independent, resolves the vault from its own location.
2. **A managed `## Vault Search` section** written into each harness's
   instruction file — `AGENTS.md` (Codex, and Antigravity CLI which also
   reads it) and `CLAUDE.md` (Claude Code, which does not read `AGENTS.md`).
   `GEMINI.md` is intentionally NOT written: Antigravity already reads
   `AGENTS.md`, so a third copy would be pure duplication. Every block is a
   self-contained copy of the same instructions, never an import.
3. **A skill** (open Agent Skills format: `name` + `description` frontmatter)
   installed into every supported harness's skill directory.

## Activation

Nothing is written automatically at startup. Every action runs only on
**explicit user action**:

- **Wrapper only (recommended when managing rules externally):**
  - Settings tab → **에이전트 통합 → 래퍼 설치/갱신**, or
  - Command palette → **Install/update agent search wrapper (search.ps1)**.
  - Writes or updates only `search.ps1`; never touches `AGENTS.md`, `CLAUDE.md`, or skill files.
- **Manual rule copy:**
  - Settings tab → **에이전트 통합 → 규칙 복사**, or
  - Command palette → **Copy agent integration rules (Vault Search)**.
  - Copies clean Vault Search rule markdown (without `<!-- vault-search:start/end -->` markers) to the clipboard so you can paste it into your rule management system.
- **Direct install (all artifacts):**
  - Settings tab → **에이전트 통합 → 직접 설치**, or
  - Command palette → **Install agent integration**.

## What gets written

| Artifact | Location | Notes |
| --- | --- | --- |
| Wrapper | `<vault>/.obsidian/plugins/obsidian-vault-search/search.ps1` | `$PSScriptRoot/../../..` derives the vault root; no hardcoded paths |
| AGENTS.md block | `<vault>/AGENTS.md` | Marker-guarded, idempotent; read by Codex and Antigravity CLI |
| CLAUDE.md block | `<vault>/CLAUDE.md` | Marker-guarded; for Claude Code (reads `CLAUDE.md`, not `AGENTS.md`) |
| Skill (Claude Code) | `<vault>/.claude/skills/vault-search/SKILL.md` | Marker-guarded, never clobbers user skills |
| Skill (Antigravity / Codex / OpenCode) | `<vault>/.agents/skills/vault-search/SKILL.md` | Universal agent-skills path: Antigravity workspace skills, Codex (scans `.agents/skills` from CWD to repo root; the old `.codex/skills` catalog is deprecated), OpenCode |
| Skill (OpenCode) | `<vault>/.opencode/skills/vault-search/SKILL.md` | Explicit copy; OpenCode also reads `.claude/skills` and `.agents/skills` |

The wrapper usage (as shown in the AGENTS.md block):

```powershell
& .\.obsidian\plugins\obsidian-vault-search\search.ps1 -Top 40 -Json "<query>"
& .\.obsidian\plugins\obsidian-vault-search\search.ps1 -Status
```

The wrapper reads `machine.json` for the Python executable (resolving bare
commands such as `python` via `Get-Command`), sets `PYTHONPATH` to the plugin's
backend folder, and invokes `vault_search.cli`.

> **Gemini CLI** was sunset for individual accounts (transitioned to Antigravity
> CLI, June 2026), so no `.gemini/skills` copy is written. Antigravity skills
> use the standard `.agents/skills` location.

## Instruction file merge rules (`updateAgentsFile`)

The block is delimited by explicit markers:

```markdown
<!-- vault-search:start -->
## Vault Search
…
<!-- vault-search:end -->
```

- **Marker present** → the block is replaced in place. The separator after the
  block is normalized, so re-running never accumulates blank lines and a second
  run with identical content reports `unchanged` (idempotent).
- **No marker, but search guidance exists elsewhere** (`vault-search`,
  `obsidian-vault-search`, `Vault Search`, `hybrid search`, case-insensitive) →
  the installer reports `conflict` and **does not modify the file**. This
  protects user-authored instructions (e.g. K_Notes' hand-tuned AGENTS.md).
- **No marker, no conflict** → the block is appended (or the file created).

The conflict check also applies to content **outside** an existing marker
block: if a vault later hand-authors search guidance next to our managed block,
installs abort instead of leaving two instruction sets.

The same rules manage `CLAUDE.md`, which carries a **self-contained copy** of
the same vault-search instructions:

```markdown
<!-- vault-search:start -->
## Vault Search
…
<!-- vault-search:end -->
```

Claude Code reads `CLAUDE.md` (not `AGENTS.md`). The blocks are deliberately
NOT `@AGENTS.md` imports: an import would pull the entire file — including any
user-authored content — into that harness's context. Each file carries only
the managed instructions, so every harness sees exactly the vault-search block
and nothing else.

## Skill

Every copy carries a `<!-- vault-search:managed -->` marker. An existing skill
without that marker is a user artifact and is left alone (`skipped`);
otherwise it is refreshed idempotently at all three locations. The frontmatter
uses the portable open Agent Skills core (`name` + `description`), which all
supported harnesses document.

## Fault tolerance

- An unreadable existing `AGENTS.md` (permission/sharing errors) aborts the
  install — it is never silently treated as absent and overwritten.
- The status shown in the settings tab degrades unreadable files to "absent"
  for display purposes only.
