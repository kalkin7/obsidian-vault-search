# Obsidian Vault Search

Cross-platform Obsidian plugin: on Desktop it owns the lifecycle of a local Python hybrid-search backend (the embedding model is loaded only while the vault plugin is active, and CLI clients query the same process); on Mobile (iOS/Android) it runs pure-JS hybrid search (BM25 + Gemini embedding API + RRF) and the AI Vault Search agentic panel against a desktop-exported Base + Delta snapshot.

## Install for development

```powershell
npm ci
npm run build
$Python = .\scripts\setup-backend.ps1 -Vault "C:\path\to\vault" | Select-Object -Last 1
.\scripts\install-dev.ps1 -Vault "C:\path\to\vault" -PythonExecutable $Python -Enable
```

## Install via BRAT (other computers)

1. Install the **BRAT** community plugin.
2. **Add Beta plugin** → `kalkin7/obsidian-vault-search`.
3. Reload Obsidian. A release must exist for the current plugin version.

BRAT installs the plugin files. On first run the
plugin downloads its Python backend (~700 KB) from the matching GitHub release
automatically, and keeps it in sync with the plugin version. Use **설정 → Python
백엔드 → 백엔드 설치/복구** to re-download or recover. First indexing still
needs a vector rebuild and the embedding model snapshot (see below).

AI 답변 provider와 API 키는 **설정 → AI 답변**에서 관리합니다. API 키는 Obsidian
보안 저장소에 저장되며 `data.json`이나 vault 파일에 기록되지 않습니다.

Reload Obsidian and open **Vault Search Service** settings. The first installation needs **전체 재구축**. Indexes, runtime tokens, logs, and the Python path stay outside the vault under `%LOCALAPPDATA%\ObsidianVaultSearch`.

`setup-backend.ps1` defaults to `-Runtime auto`. It always prepares a CPU runtime and, when an NVIDIA
GPU is detected, explains the multi-GB CUDA download before asking whether to install the CUDA runtime.
Use `-AcceptCudaDownload` for an unattended approved CUDA install, or `-Runtime cpu` to explicitly keep
the installation CPU-only. The plugin also offers **CUDA 런타임 설치** later; existing CPU runtime and
settings remain active until CUDA installation and validation succeed. The default `engine=onnx` uses a
direct ONNX Runtime path on CPU or GPU; the CUDA runtime may additionally install the optional TensorRT
accelerator, which `provider=auto` uses to speed up indexing. See
[ONNX / TensorRT embedding engine](docs/onnx-tensorrt-engine.md).

## Test

```powershell
.\scripts\smoke-test.ps1
```

The integration suite uses a deterministic fake model and does not download Hugging Face files.

## CLI

After `setup-backend.ps1`, use the venv-installed wrapper:

```powershell
vault-search --vault "C:\path\to\vault" status
vault-search --vault "C:\path\to\vault" search --top 20 --json "검색어"
vault-search --vault "C:\path\to\vault" search --top 40 --intent timeline --json "전체 경과"
```

The CLI discovers the vault from `--vault`, `OBSIDIAN_VAULT_ROOT`, or the
current directory walk-up (`.obsidian/`). With `first-search`, a `search` /
`rebuild-vectors` / `rebuild-all` call asks the already-running lightweight
plugin sidecar to load the model and waits for readiness. If no service is
running, the CLI starts a detached **standalone** backend from `machine.json`
(also when Obsidian is closed) and attaches to it; the plugin later attaches to
that standalone instead of killing it. `status` never auto-starts a service.

Timeline searches can cheaply supplement ranks 31-40 from explicit `sources`
in top-ranked wiki notes. The expansion follows the configured **위키 폴더**
(`wikiFolders`, default `5_Wiki/issues|entities|decisions`; empty disables it),
is limited to one hop and five source notes, and never performs a second model
search.

## Agent integration (에이전트 통합)

Coding agents in a vault only use `vault-search` if they can discover it. On
explicit user action only, the settings tab offers three workflows:

- **래퍼 설치/갱신** (`Install/update agent search wrapper` command) — installs
  or updates only `search.ps1` in the plugin directory without modifying rule
  files or skills (ideal when rules are managed by an external system).
- **규칙 복사** (`Copy agent integration rules` command) — copies clean
  `## Vault Search` markdown (without marker comments) to the clipboard for
  manual insertion.
- **직접 설치** (`Install agent integration` command) — installs:
  - a path-independent search wrapper `search.ps1` in the plugin directory,
  - marker-guarded `## Vault Search` sections in `AGENTS.md` and `CLAUDE.md`,
  - skills in `.claude/skills`, `.agents/skills`, and `.opencode/skills`.

The AGENTS.md block is idempotent (re-run = unchanged) and never clobbers
user-authored search guidance: if the vault already instructs agents about
`vault-search` outside the managed marker block, the installer reports a
conflict and leaves the file untouched (K_Notes' hand-tuned AGENTS.md is
preserved this way). See [Agent integration](docs/agent-integration.md).

## AI Vault Search panel (우측 패널) & 빠른 검색 모달

Open the panel from the left ribbon. It answers questions directly from the
vault using the configured provider (`openai` / `opencode-go` / `command-code` /
`deepseek`), with **agentic (deep) answers**: the model iteratively searches,
reads, and greps the vault — the same strategy coding agents follow via
AGENTS.md — then answers with `[S#]` citations. A per-model **추론** selector
sits next to the model picker in the composer. ★-marked models in the settings
list are the only ones offered in the model picker, and changes apply
immediately. API keys are validated against the real endpoint when saved or
tested. Conversations are autosaved to the vault as notes (default `AI Vault
Search/history` — clock icon in the panel header to browse/load/delete, folder
and retention configurable in settings).

각 답변 블록과 검색 모달에서 Smart Composer 스타일의 **액션 툴바**를 제공합니다:
- **복사** — 클릭 가능한 ① 소스 링크와 `## 근거` 목록이 포함된 노트용 마크다운으로 클립보드에 복사.
- **새 노트** — 질문/답변 기반의 새로운 마크다운 노트를 생성하고 새 탭으로 즉시 열기 (Obsidian의 "새 노트 생성 위치" 기본 폴더 설정 존중, `created` 프론트매터 자동 첨부 및 본문 제목 중복 방지).
- **현재 노트에 삽입** — 현재 활성화되어 있는 마크다운 노트의 커서 위치(선택 영역 보존)에 결과 내용을 직접 삽입.

The command palette offers "AI Vault Search: 목록 렌더링 샘플 미리보기" for checking
list rendering without the model. See
[Settings](docs/settings.md#ai-vault-답변) for the full behavior.

## API 에이전트 확장 (MCP · 스킬 · 프로젝트 규칙)

설정 탭의 **API 에이전트** 탭에서 켤 수 있는 Desktop 전용 확장입니다. 세 기능 모두
기본값은 꺼짐이며, 끄면 기존 답변 동작이 그대로 유지됩니다.

- **프로젝트 규칙** — 최대 32,000자의 규칙을 시스템 지침 구획으로 전송하거나, 볼트
  루트 `AGENTS.md`를 스냅샷으로 가져옵니다(자동 동기화 없음, 해시 표시). 제품 보안
  지침보다 우선하지 않습니다.
- **MCP 서버** — stdio 방식 로컬 서버 및 원격 HTTP(Streamable) 서버를 등록하면 API 모델이 도구를 발견하고,
  기본 정책 `ask`에 따라 실행 전 서버/도구/인자를 보여주며 승인을 요구합니다.
  환경 변수 값과 원격 접속 URL(인증 토큰 포함)은 Obsidian 보안 저장소에만 안전하게 저장되고
  로그·설정·히스토리에 남지 않습니다. 실행 중 호출은 취소할 수 있고, 백엔드 종료 시 자식 프로세스가
  정리됩니다.
- **스킬** — `.claude/skills` 등 프로젝트 루트와 사용자 지정 루트의 `SKILL.md`를
  카탈로그로 제공하고, 모델이 필요한 스킬만 점진적으로 불러옵니다. 참조 파일은
  스킬 폴더 안에서만 읽히며 스크립트는 실행하지 않습니다.

보안 경고: MCP 서버 등록과 스킬 활성화는 명시적인 사용자 행동입니다. 새 외부 도구는
항상 승인 후 실행되며, annotations는 자동 승인 근거로 사용되지 않습니다. 프로젝트
규칙에는 민감한 값을 넣지 마세요(내용은 provider로 전송됩니다). 자세한 내용은
[Settings](docs/settings.md#api-에이전트-mcp--스킬--프로젝트-규칙)와
[Protocol](docs/protocol.md) 문서를 참고하세요.

## 모바일 지원 (Mobile Hybrid Search & AI Vault Search)

모바일 기기(iOS/Android)에서는 무거운 로컬 임베딩 모델·Python·WASM 없이 두 가지 방식 중 하나로 **하이브리드 검색**과 **AI Vault Search 에이전트 패널**을 사용할 수 있습니다.

- **Seek 브리지 모드 (`mobileSearchBackend`: `auto` 기본 / `seek`)**: `Obsidian-Seek-knotes`(`searchForApi` 지원)가 모바일에 설치·활성화되어 있으면, **Gemini API 키나 별도 스냅샷 내보내기 없이** Seek의 온디바이스 인덱스를 직접 사용해 검색 및 AI 답변 에이전트(`vault_search`·`vault_read`·`vault_grep`, `[S#]` 인용)를 실행합니다. `auto` 모드에서는 Seek가 없을 때 자동으로 아래 모바일 스냅샷 모드로 폴백합니다.
- **자동 Base + Delta 내보내기 (`snapshot` 모드, 기본 꺼짐 opt-in)**: 데스크톱 **설정 → 일반 → 모바일 동기화 인덱스 (Gemini)**에서 Gemini API 키를 저장하고 토글을 켜면, 인덱스 변경 시 변경된 청크만 `gemini-embedding-001`(`768`차원, L2 정규화 + `int8` 양자화)으로 계산해 볼트 내 일반 폴더(기본 `AI Vault Search/mobile-index`)에 **파일당 3.9 MB 이하**로 분할 저장합니다. `.obsidian` 동기화를 끈 **Remotely Save** 환경에서도 그대로 동기화됩니다.
- **모바일 하이브리드 검색 & 오프라인 폴백**: `manifest.json`의 Base/Delta 세대가 바뀔 때만 필요한 계층을 다시 읽습니다. Body/Heading/File Fields BM25 + Gemini 쿼리 임베딩 코사인 유사도 + 가중 RRF + 위키 `sources` 확장을 수행하며, Gemini 키가 없거나 오프라인이면 자동으로 키워드 전용(`lexical_fallback`)으로 동작합니다.
- **모바일 AI Vault Search 패널**: `vault_search`·`vault_read`·`vault_grep`, `[S#]` 인용 정규화, 턴 한도 일시 정지(`계속 조사`/`지금 답변`), 히스토리, 프로젝트 규칙(`AGENTS.md` 스냅샷)을 지원합니다. 로컬 `stdio` MCP, 스킬, CLI 통합은 데스크톱 전용입니다.
- **보안**: `GEMINI_API_KEY`와 답변용 LLM API 키는 각 기기의 Obsidian `secretStorage`에만 저장되며 기기 간 동기화되지 않습니다. Gemini 요청은 `x-goog-api-key` 헤더로만 전송되며 `data.json`이나 볼트 파일·URL 쿼리·로그에 남지 않습니다.

## Wiki Dashboard & K_Notes Mobile 패키지 발행 (Desktop)

기존 우측 AI Search 패널과 독립적으로 동작하는 **PC 중앙 탭 Wiki Dashboard**와 별도 읽기 전용 모바일 PWA용 패키지(`9_System/knotes-mobile/`) 발행 명령을 제공합니다.

- **Wiki Dashboard 열기** (`open-wiki-dashboard`): 업무 홈, 위키 탐색·필터(유형·검증 상태·기간 `dateFrom`/`dateTo`), 북마크, 좌우 열 너비 조절(`210-260px` / `320-410px`), AI 답변 탭(`AI 답변` / `타임라인` / `비교표` / `관련 노트` / `연결 관계`), 선택 근거 재질문, 명시적 노트 저장을 제공합니다. 뷰를 열 때 자동 AI 요청은 발생하지 않습니다.
- **K_Notes Mobile: Seek 인덱스 진단 (100개 샘플)** (`knotes-diagnose-seek`): Seek의 읽기 전용 `exportIndexForCompanion()` v1 API를 우선 사용해 진단하며, 구버전 Seek에서는 `plugin.store` 반환 형식(`Array` / `{ ids, vecs }`)으로 폴백합니다.
- **K_Notes Mobile: 패키지 내보내기 미리보기** (`knotes-export-mobile-preview`): `userIgnoreFilters`·`excludeGlobs`·`9_System/scripts/llm-wiki/config.json`의 `exclude_patterns`·기본 제외 규칙을 반영해 발행 대상 건수와 예상 용량을 확인합니다.
- **K_Notes Mobile: 패키지 발행 (9_System/knotes-mobile)** (`knotes-export-mobile-publish`): 기존 `9_System/AI Vault Search/mobile-index/`를 건드리지 않고, `9_System/knotes-mobile/`에 검증된 `knotes-mobile/1` 릴리즈를 발행합니다(`current.json`은 임시 파일 기록 후 교체하며 직전 릴리즈 1개를 보존). Seek 공용 내보내기 API(`exportIndexForCompanion()` v1)를 우선 사용하고, PC Kiwi 및 기존 `src/mobile/tokenizer.ts`와 완전히 분리된 전용 토크나이저(`tokenizerVersion: 2`)를 사용합니다.
- **보안 경계**: 제외 경로(`excludeGlobs`, `llm-wiki/config.json` `exclude_patterns`, Obsidian `userIgnoreFilters` 파일·폴더·`/regex/`), `.obsidian`, `9_System`, 숨김/관리 문서는 위키 인덱스, AI 후보, 우측 미리보기, 모바일 패키지에서 차단됩니다.

## Lifecycle guarantees

- dynamic loopback port and per-run authentication token
- non-detached child process
- authenticated shutdown, stdin EOF watcher, and heartbeat timeout
- one model instance for search and indexing
- validated temporary index files with rollback backups
- model/chunk metadata compatibility checks before search

## Documentation

- [Architecture](docs/architecture.md)
- [Protocol](docs/protocol.md)
- [Settings](docs/settings.md)
- [Agent integration](docs/agent-integration.md)
- [ONNX / TensorRT embedding engine](docs/onnx-tensorrt-engine.md)
- [CUDA / TensorRT production validation](docs/cuda-tensorrt-production-validation-2026-08-13.md)
- [Development](docs/development.md)
- [K_Notes migration and rollback](docs/migration-from-knotes.md)
- [2026-08-11 implementation report](docs/implementation-report-2026-08-11.md)
- [Search quality improvements and Omnisearch live comparison](docs/search-quality-improvements-2026-08-11.md)
- [Seek 1.3.4 vs Vault Search 0.1.77 benchmark (2026-12-28)](docs/seek-comparison-benchmark-2026-12-28.md)
- [Semantic search improvement roadmap](docs/semantic-search-improvement-roadmap-2026-08-11.md)
- [Original implementation plan](plan.md)
