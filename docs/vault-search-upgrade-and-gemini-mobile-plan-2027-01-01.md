# Vault Search 고도화 및 Gemini 모바일 발행 전환 계획 (2027-01-01)

작성일: 2027-01-01 · 대상 저장소: `obsidian-vault-search` · 연계 저장소: `../knotes-dashboard`

## 1. 개요 및 목표

- **PC 주력 체제 단일화**: 업스트림 Seek 2.0(`seek-knotes` 2.0.4)의 임베딩 모델이 Jina v5 nano(768차원, 약 150 MB, 커스텀 WebGPU WGSL 엔진, CC BY-NC 4.0)로 전환되면서, 모바일 PWA와 Seek를 결합하는 비용과 리스크가 커졌습니다. 따라서 PC 검색·AI·대시보드는 `obsidian-vault-search` 단일 주력 체제로 고도화하고, Seek 2.0에서 검증된 핵심 검색·랭킹·청킹 기술을 본 저장소에 흡수합니다.
- **모바일 PWA 발행기 전환**: `../knotes-dashboard`의 모바일 PWA는 이미 Gemini Embedding API (`gemini-embedding-001`, 768차원) 구조로 전환되었습니다. 본 저장소의 `knotes-mobile/1` 발행기(`src/knotes-export/*`)도 Seek 의존을 제거하고 동일한 Gemini 768차원 패키지를 생성하도록 전환합니다.
- **기준 원칙**: 모든 랭킹·청킹·임베딩 모델 변경은 반드시 격리 테스트 볼트(2,166개 Markdown)에서 **이중 벤치마크 게이트(`DEV72` + `17-case/44-path` + `p95 지연`)**를 통과한 뒤에만 병합합니다.

---

## Step 0 — 사전 동기화 및 기준선 확인

1. 원격 최신 커밋 동기화 (`origin/main`의 `63155be` 포함 여부 확인):
   ```powershell
   git status -sb
   git pull origin main
   ```
2. 기존 테스트·빌드 기준선 확인:
   ```powershell
   npm test
   npm run build
   python -X utf8 -m pytest backend/tests
   ```
3. 현재 비교 벤치마크 기준선 ([seek-comparison-benchmark-2026-12-28.md](seek-comparison-benchmark-2026-12-28.md)):
   - `DEV72` (Top 10): `MRR@10 0.7174`, `Hit@1 45/72 (62.5%)`, `Hit@10 69/72 (95.8%)`
   - `17-case / 44-path` (Top 40): `Recall@40 34/44 (77.3%)`, `Complete@40 11/17`, `MRR@40 0.7231`
   - 웜 지연: `p50 219.22 ms`, `p95 264.35 ms`, `p99 284.41 ms`
   - 참고 비교(Seek 1.3.4): `DEV72 MRR@10 0.8870`, `Hit@1 59/72`, `17-case Recall@40 33/44`

---

## Workstream 1 — `knotes-mobile/1` Gemini Embedding API (768차원) 발행기 전환

### 1.1 고정 계약 (`knotes-dashboard/packages/core/src/package-reader.ts` 일치)

`9_System/knotes-mobile/releases/<id>/manifest.json`의 `model` 및 `source` 필드를 아래 규격으로 발행합니다.

```json
{
  "schema": "knotes-mobile/1",
  "readerMinVersion": "0.1.0",
  "model": {
    "provider": "gemini-api",
    "modelId": "gemini-embedding-001",
    "dim": 768,
    "taskTypeQuery": "RETRIEVAL_QUERY",
    "taskTypeDocument": "RETRIEVAL_DOCUMENT",
    "normalize": true
  },
  "source": {
    "exporter": "vault-search-gemini",
    "version": "<plugin-version>",
    "chunkerVersion": 1
  },
  "vectorLayout": "i8-row-major+f64le-scale",
  "tokenizerVersion": 2
}
```

- `vectors.i8`: 행 수 `N`일 때 정확히 `768 * N` 바이트 (L2 정규화 후 대칭 스칼라 Int8 양자화)
- `scales.f64le`: 정확히 `8 * N` 바이트 (리틀 엔디언 Float64, 유한한 양수)
- `terms.json.gz`: `tokenizerVersion: 2` (기존 `src/knotes-export/tokenizer.ts` 유지)
- 하위 호환: `reader.ts`는 신규 Gemini 768차원 프로필을 기본으로 검증하되, 필요 시 구버전 Seek 1.3.4 Granite 384차원 프로필도 읽기 호환을 유지할 수 있습니다. (단, 다른 모델·차원 혼합은 fail-closed 차단.)

### 1.2 수정 대상 파일

- `src/knotes-export/reader.ts` — Gemini 768차원 상수(`KNOTES_GEMINI_*`) 및 `resolveManifestModelProfile` 동기화 (구버전 Granite 384d 읽기 호환 유지).
- `src/knotes-export/exporter.ts` — Seek 전용 고정 `model` 메타데이터 대신 Gemini 768차원 프로필 및 `source: { exporter: "vault-search-gemini", version, chunkerVersion }` 출력, `vectorRow` 검증 차원을 768로 정합.
- `src/knotes-export/publisher.ts` — Seek 진단·청크 추출 경로 의존을 제거하고, 허용된 청크(제외 규칙 통과분)의 `embedding_text`에 대해 Gemini `gemini-embedding-001`(`taskType: "RETRIEVAL_DOCUMENT"`, `outputDimensionality: 768`) 배치 임베딩 수행.
- `src/main.ts` — 명령·안내 문구 정비 (`K_Notes Mobile: 패키지 내보내기 미리보기`, `패키지 발행` 등).
- `backend/vault_search/mobile_export.py` — 기존 Gemini 배치 임베딩(`x-goog-api-key` 헤더 전용, 재시도·백오프) 및 `l2_normalize` / `quantize_int8` 로직을 재사용하거나 공통 유틸로 분리 (기존 레거시 `mobile-index` 경로와 스냅샷은 건드리지 않음).
- `tests/plugin/knotes-*.test.ts` — Gemini 768차원 매니페스트 검증, 키 미설정 폴백, 증분 캐시, 제외 경로 차단 회귀 테스트 갱신.

### 1.3 보안·운영 요구사항

1. **API 키 보호**: `GEMINI_API_KEY`는 Obsidian `secretStorage`에서만 읽고, HTTP 호출 시 `x-goog-api-key` 헤더만 사용합니다. URL 쿼리스트링, 로그, 패키지 JSON에 절대 기록하지 않습니다.
2. **증분 임베딩 캐시**: 청크 `embedding_text`의 SHA-256 해시 -> `(int8[768], scale)` 로컬 캐시를 두어 변경된 청크만 재임베딩합니다 (볼트 외부/시스템 로컬 캐시에 저장, 발행 패키지에는 미포함).
3. **안전 폴백**: `GEMINI_API_KEY`가 비어 있거나 사용자가 외부 임베딩 전송을 승인하지 않은 경우, 발행기를 `vectors: 0` 키워드 전용(`tokenizerVersion: 2`)으로 안전하게 발행할 수 있게 합니다.
4. **기존 제외 규칙 및 원자적 교체 유지**: `llm-wiki/config.json`의 `exclude_patterns`, Vault Search 제외 규칙, `Private/`, `.obsidian/`, `9_System/` 차단 및 임시 검증 후 마지막 `current.json` 원자적 교체 절차를 그대로 유지합니다.
5. **교차 저장소 호환 검증**: 테스트 볼트에서 발행한 `9_System/knotes-mobile/` 폴더를 `../knotes-dashboard/apps/mobile` 설정 창의 **로컬 패키지 폴더 선택**으로 불러와 SHA-256 검증 통과, 위키·노트 검색, 768차원 하이브리드 검색 호환을 확인합니다.

---

## Workstream 2 — Seek 2.0 핵심 검색·랭킹·청킹 기술 도입

모든 하위 항목은 개별 커밋 단위로 진행하고, 병합 전 반드시 **DEV72 + 17-case/44-path + p95 지연**을 동시 측정합니다.

### P0 — 낮은 리스크, 즉시 효과

1. **G5-R 라운드로빈 위키 확장 병합** (`backend/vault_search/wiki_expansion.py`)
   - 미병합 실험 패치(`direct top 35 + round-robin wiki sources max 5 + tail backfill`)를 실제 배포본에 적용하고 회귀 게이트를 통과시킵니다.
   - 기대 효과: `17-case Recall@40` `34/44` -> 약 `40/44` 회복.
2. **`src/mobile/seek-bridge.ts` 꼬리 절단 회귀 수정** (Seek 브리지를 보조로 남겨둘 경우)
   - `expandSeekWikiSources`가 31–35위에 일지 `sources` 5건을 고정 삽입해 36–40위 정답 문서를 탈락시키는 동작(`33/44` -> `31/44`)을 수정합니다.

### P1 — DEV72 단일 질의 격차 축소

3. **BM25F + 정확 제목·별칭·한글 속성(`key:value`) 내비게이션 부스트** (`backend/vault_search/search.py`, `backend/vault_search/document_fields.py`)
   - 필드별 개별 BM25 점수를 단순 합산하는 대신, 가중·길이 정규화 TF를 결합한 뒤 문서 IDF로 1회 포화시키는 BM25F 방식을 검토·도입합니다.
   - 제목·별칭 완전 일치 및 한글 속성 키/값 완전 일치의 상위 고정력을 보강합니다.
   - 타깃 케이스: `DEV72-D03`, `DEV72-D14`, `DEV72-D22`–`D24`.
4. **제한적 퍼지(편집 거리 1) + 공백 제거 정규화 보조 매칭** (`backend/vault_search/search.py`, `tokenizer.py`)
   - 띄어쓰기를 생략한 복합어나 1글자 오타 질의에서 어휘 후보가 0점이 되지 않도록 보조 매칭 채널을 추가합니다.
   - 타깃 케이스: `DEV72-D09`, `DEV72-D20`.
   - 주의: 오탐 증가 방지를 위해 `unique_fact`·`17-case` 정밀도 회귀를 함께 확인합니다.
5. **단락·원자 단위 청킹 + 문단 일치 신호 보강** (`backend/vault_search/chunking.py`, `search.py`)
   - 코드블록·표·콜아웃을 분할하지 않는 원자 단위를 유지하면서, 긴 섹션은 주제 평균화를 막도록 온전한 단락 묶음으로 청킹합니다.
   - 특정 문단에 조건이 밀집된 질의의 `Hit@1` 개선을 목표로 합니다.
   - 타깃 케이스: `DEV72-U13` 등 `unique_fact` 계층 (`16/24` -> 개선).

### P2 — 결과 품질 및 UX 마감

6. **코퍼스 배경 통계(`z-score`) 기반 유사도 보정 및 잡음 컷오프** (`backend/vault_search/search.py`)
   - 무관한 문서 쌍의 평균·표준편차를 계산해 모델별 바닥값에 따른 잡음 결과를 정리합니다 (AI 답변 컨텍스트 오염 방지).
7. **스마트 열기 위치 및 의미 기반 스니펫 개선** (`src/search-item-view.ts`, `src/dashboard/*`)
   - 노트 전체 질의는 상단에서 열고, 특정 섹션이 뚜렷하게 앞설 때만 해당 줄로 이동합니다.
   - 키워드 일치가 없는 의미 검색 결과는 질의와 가장 가까운 문장을 미리보기로 선별합니다.

---

## Workstream 3 — PC 임베딩 모델 벤치마크 및 교체 검토

### 3.1 비교 대상 (격리 테스트 볼트 2,166 MD · 동일 코퍼스)

1차 비교는 코드 변경이 가장 적은 `engine="pytorch"`(`SentenceTransformer`) 경로로 수행합니다.

| 구분 | 모델 ID | 파라미터 | 차원 | 최대 토큰 | 풀링 / 프롬프트 | 라이선스 |
|---|---|---:|---:|---:|---|---|
| 기준선 | `intfloat/multilingual-e5-base` | 278M | 768 | 512 | `mean` / `query:` `passage:` | MIT |
| 후보 1 | `jinaai/jina-embeddings-v5-text-nano-retrieval` | 239M | 768 | 8,192 | `last-token` / `Query: ` `Document: ` | **CC BY-NC 4.0 (비상업용)** |
| 후보 2 | `BAAI/bge-m3` | 567M | 1,024 | 8,192 | `cls` / 없음 | MIT |
| 후보 3 | `Qwen/Qwen3-Embedding-0.6B` | 600M | 1,024 | 32,768 | `last-token` / 태스크 인스트럭션 | Apache 2.0 |

> 라이선스 참고: `jina-embeddings-v5-text-nano-retrieval` 가중치는 **CC BY-NC 4.0(비상업용)**입니다. 개인 볼트 용도로는 문제없으나 저장소 기본값으로 공개 배포할 계획이라면 MIT / Apache 2.0 후보(`bge-m3`, `Qwen3-Embedding-0.6B`)와 성능을 함께 비교해 결정하세요.

### 3.2 평가 지표 및 선정 기준

- `DEV72`: `Hit@1`, `Hit@3`, `Hit@10`, `MRR@10`, `nDCG@10`
- `17-case / 44-path`: `Recall@40`, `Complete@40`, `MRR@40`
- 성능: 웜 질의 `p50 / p95 / p99`, 전체 재색인 시간(초), 피크 VRAM / RAM

### 3.3 승자 선정 후 ONNX 고속 경로 확장

- 현재 `backend/vault_search/model_manager.py`와 `backend/vault_search/direct_onnx.py`는 `intfloat/multilingual-e5-base` + `mean pooling` 전용으로 고정되어 있습니다.
- 벤치마크에서 교체할 승자 모델이 확정된 뒤에만, 모델 프로필 기반으로 풀링(`mean` / `cls` / `last-token`), 차원, 프롬프트 접두어, 최대 토큰 길이를 일반화해 ONNX CUDA/TensorRT 경로를 확장합니다.

---

## 최종 검증 및 배포 체크리스트

- [x] `npm test`, `npm run build`, `python -X utf8 -m pytest backend/tests` 전부 통과 (`v0.2.0`: 플러그인 52개 파일 428건 통과, 백엔드 pytest 557건 통과·3건 스킵)
- [x] Gemini 768차원 발행 패키지를 `../knotes-dashboard` 로더(`packages/core/src/package-reader.ts`) 및 Obsidian 모바일 로더 양쪽에서 검증 통과
- [x] 이중 벤치마크(`DEV72` + `17-case/44-path` + `p95 지연`) 결과를 [`vault-search-upgrade-benchmark-2027-01-01.md`](vault-search-upgrade-benchmark-2027-01-01.md)에 기록
- [x] 실사용 볼트 백업 후 `v0.2.0` 플러그인 업데이트 및 최초 Gemini 768차원 통합 패키지(`9_System/knotes-mobile`) 발행·검색 검증 완료
- [x] 독립 적대적 리뷰(고도화·Seek 기능 3라운드 PASS, 모바일 일원화 3라운드 PASS), `origin/main` 푸시 및 GitHub Release `v0.2.0` 발행 완료

> **완료 메모 (`v0.2.0`, 2027-01-01)**: 최종 구현에서는 계획 당시 분리 유지하려던 구형 `mobile-index` 자동 내보내기까지 비활성화(`mobile_export_legacy_auto = False`)하고, Obsidian 모바일 앱과 `knotes-dashboard` PWA를 단일 `9_System/knotes-mobile` (`knotes-mobile/1`, Gemini 768차원) 패키지로 완전 일원화했습니다. PC 임베딩 모델은 4종 벤치마크 결과에 따라 `jinaai/jina-embeddings-v5-text-nano-retrieval` ONNX(CUDA/TensorRT/CPU) 경로로 확장 반영했습니다.
