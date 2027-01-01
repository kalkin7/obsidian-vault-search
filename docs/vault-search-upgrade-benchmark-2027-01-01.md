# Vault Search 고도화·Gemini 모바일 전환 및 4종 임베딩 모델 벤치마크 (2027-01-01)

격리 테스트 볼트(2,166개 Markdown 노트, 동일 코퍼스)에서 `obsidian-vault-search`의 (1) Gemini Embedding API 768차원 모바일 발행기 전환, (2) Seek 2.0 핵심 검색·랭킹·청킹 기술 흡수, (3) PC 임베딩 모델 4종 PyTorch CUDA 비교 벤치마크 결과를 기록한 문서다. 개인 볼트 보호 정책에 따라 실제 노트 경로, 동·호수, 민원/접수번호, 실명, 로컬 절대 경로는 기재하지 않고 케이스 ID와 집계 지표만 사용한다.

## 1. Workstream 1 — `knotes-mobile/1` Gemini 768차원 발행기 전환

- **계약 일치 (`../knotes-dashboard` 커밋 `95c1211` 기준)**:
  - `src/knotes-export/reader.ts`: `provider: "gemini-api"`, `modelId: "gemini-embedding-001"`, `dim: 768`, `taskTypeQuery: "RETRIEVAL_QUERY"`, `taskTypeDocument: "RETRIEVAL_DOCUMENT"`, `normalize: true` 기본 프로필로 동기화 (`resolveManifestModelProfile` fail-closed 검증, 구버전 Seek 1.3.4 Granite 384d 읽기 호환 유지).
  - `src/knotes-export/exporter.ts`: `source: { exporter: "vault-search-gemini", version, chunkerVersion: 1 }`, `vectors.i8`(768N), `scales.f64le`(8N), `tokenizerVersion: 2`.
  - `src/knotes-export/publisher.ts` 및 `src/main.ts`: Seek 의존 및 `knotes-diagnose-seek` 명령 제거, 결정론적 섹션 청킹(`chunkMarkdownForKnotesExport`), `GEMINI_API_KEY` 미설정 또는 외부 임베딩 미승인 시 `vectors: 0` 키워드 전용 안전 폴백 유지.
  - `backend/vault_search/mobile_export.py`, `protocol.py`, `service.py`: 기존 레거시 `mobile-index` 경로는 무변경 유지하고, `knotes_embed_chunks` RPC 및 `MobileExportManager.embed_knotes_chunks` 추가 (`x-goog-api-key` 헤더 전용, 볼트 외부 SQLite SHA-256 증분 캐시 재사용).
- **교차 저장소 호환 검증 (합성 768d 벡터 + `examples/vault` 4문서)**:
  - `obsidian-vault-search`의 `buildKnotesMobilePackage` 산출물을 `../knotes-dashboard`의 `verifyAndReadKnotesPackage`, `importPackageFromFileList`, `searchLocalPackage`로 검증 통과 (`docs=4`, `wiki=1`, `chunks=4`, `vectors=4`, `tokenizerVersion=2`, `lexicalHits=2`, `hybridHits=4`).
  - 개발 검증 중 테스트 볼트 본문은 외부 Google Gemini API로 전송하지 않았으며, 백엔드 임베딩은 모킹 테스트와 로컬 캐시 테스트로 검증했다.
- **커밋**: `57e9d65`

## 2. Workstream 2 — 단계별 검색·랭킹 고도화 (이중 벤치마크 게이트)

동일 테스트 볼트(2,166 MD, `intfloat/multilingual-e5-base` ONNX CUDA 768d, `paragraph-v1` `chunkChars=400`/`overlap=60`, `bm25TopK=80`, `vectorTopK=80`, `finalTopK=40`)에서 인프로세스 `SearchEngine` 직접 호출 기준(웜업 1회 제외)으로 단계별 측정했다.

| 단계 | 커밋 | DEV72 Hit@1 | Hit@3 | Hit@10 | DEV72 MRR@10 | `direct` | `context` | `unique_fact` | G17 Recall@40 | Complete | G17 MRR@40 | p95 (ms) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Baseline (0.1.77) | `63155be` | 45/72 (62.5%) | 56/72 | 69/72 | 0.7174 | 0.6547 | 0.7472 | 0.7504 | 34/44 (77.3%) | 11/17 | 0.7231 | 118.83 |
| P0 G5-R 라운드로빈 | `8400c14` | 45/72 (62.5%) | 56/72 | 69/72 | 0.7174 | 0.6547 | 0.7472 | 0.7504 | 35/44 (79.5%) | 11/17 | 0.7231 | 96.09 |
| P1-1 내비게이션만 | - | 52/72 (72.2%) | 61/72 | 70/72 | 0.7926 | 0.8802 | 0.7472 | 0.7504 | 35/44 (79.5%) | 11/17 | 0.7231 | 115.28 |
| P1-1 BM25F (`w=2.0`) + Nav | `8edcbae` | 56/72 (77.8%) | 67/72 | 71/72 | 0.8559 | 0.8924 | 0.7517 | 0.9236 | **38/44 (86.4%)** | **13/17** | **0.7561** | 91.75 |
| P1-2 퍼지 ED1 + 접두 | `a3094aa` | 59/72 (81.9%) | 68/72 | 71/72 | 0.8825 | **0.9722** | 0.7517 | 0.9236 | **38/44 (86.4%)** | **13/17** | **0.7561** | 95.96 |
| P1-3 단락 동시 출현 (`0.008/0.85/4`) | `6b5f6d6` | **60/72 (83.3%)** | **68/72** | **71/72** | **0.8941** | **0.9722** | 0.7309 | **0.9792** | **38/44 (86.4%)** | **13/17** | **0.7561** | 95.96 |
| P2-1/P2-2 `z-score` + `open_line` + `snippet` | `ed9627e` | **60/72 (83.3%)** | **68/72** | **71/72** | **0.8941** | **0.9722** | 0.7309 | **0.9792** | **38/44 (86.4%)** | **13/17** | **0.7561** | **90.30** |
| *(참고)* Seek 1.3.4 (2026-12-28) | - | 59/72 (81.9%) | 68/72 | 71/72 | 0.8870 | 0.8681 | 0.8264 | 0.9667 | 33/44 (75.0%) | 12/17 | 0.7741 | - |

- **개선 폭 (Baseline 대비)**: `DEV72 MRR@10` **+0.1767** (`0.7174 → 0.8941`), `Hit@1` **+15건**, `Hit@3` **+12건**, `G17 Recall@40` **+4문서** (`34/44 → 38/44`), `Complete@40` **+2건** (`11/17 → 13/17`), `forbidden@20 = 0`, 인프로세스 `p95` **118.83 ms → 90.30 ms**.
- **Seek 1.3.4 대비**: 동일 `e5-base` 모델에서 `DEV72` 전체 `MRR@10`(**0.8941 vs 0.8870**), `Hit@1`(**60/72 vs 59/72**), `direct`(**0.9722 vs 0.8681**), `unique_fact`(**0.9792 vs 0.9667**), `G17 Recall@40`(**38/44 vs 33/44**), `Complete@40`(**13/17 vs 12/17**) 모두 앞섰다. (`context` 단일 계층만 Seek 1.3.4가 우위.)

### P1-3 청킹 전략 비교 (`markdown-v2` vs `paragraph-v1`)

| 전략 | 청크/벡터 수 | 재색인(ONNX) | DEV72 H@1 | H@3 | H@10 | DEV72 MRR@10 | G17 Recall@40 | Complete | G17 MRR@40 | p95 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `paragraph-v1` (기본 유지, c400/o60) | 7,556 | - | 60/72 | 68/72 | 71/72 | 0.8941 | **38/44 (86.4%)** | **13/17** | **0.7561** | **90.30** |
| `markdown-v2` (c400/o60) | 10,143 | 43.55s | **61/72** | 68/72 | **72/72** | 0.9008 | 36/44 (81.8%) | **13/17** | 0.7365 | 145.64 |
| `markdown-v2` (c600/o80) | 8,849 | 43.47s | 60/72 | **70/72** | **72/72** | **0.9029** | 36/44 (81.8%) | **13/17** | 0.6846 | 102.36 |

- `markdown-v2`는 `DEV72 Hit@10 = 72/72 (100%)`와 `MRR@10 = 0.9029`를 달성했으나, 청크 수 증가로 상위 80개 후보 풀에서 `G17 Recall@40`이 2문서 감소했다. 이중 게이트 원칙에 따라 기본값은 `paragraph-v1`을 유지한다.

## 3. Workstream 3 — PC 임베딩 모델 4종 비교 벤치마크 (PyTorch CUDA)

동일 코퍼스(2,166 MD / 7,556 청크, `paragraph-v1` c400/o60)와 Workstream 2 최종 검색 파이프라인(`ed9627e`) 기준, NVIDIA GeForce RTX 5060 Ti (16 GB VRAM, `torch 2.11.0+cu128`, `transformers 4.57.6`, `sentence-transformers 5.6.1`)에서 측정했다.

| 모델 | 차원 | 정밀도 / max_seq / batch | 프롬프트 | 라이선스 | 재색인(초) | 피크 VRAM (alloc/rsv) | 피크 RSS |
|---|---:|---|---|---|---:|---:|---:|
| `intfloat/multilingual-e5-base` (기준선) | 768 | fp32 / 512 / 64 | `query: ` / `passage: ` | MIT | 62.53s | 1,830 / 3,036 MB | - |
| **`jinaai/jina-embeddings-v5-text-nano-retrieval`** | 768 | bf16 / 1024 / 32 | auto `query` / `document` | **CC BY-NC 4.0** | **44.18s** | **717 / 978 MB** | 2,391 MB |
| `BAAI/bge-m3` | 1,024 | fp32 / 1024 / 32 | 없음 | MIT | 109.67s | 2,675 / 3,782 MB | - |
| `Qwen/Qwen3-Embedding-0.6B` | 1,024 | bf16 / 1024 / 32 | auto `query` / 없음 | Apache 2.0 | 108.22s | 2,873 / 3,960 MB | 2,419 MB |

*(참고: `e5-base`/`bge-m3`는 RSS 카운터 보정 전에 실행되어 RSS 수치를 `-`로 표시한다.)*

| 모델 | DEV72 Hit@1 | Hit@3 | Hit@10 | DEV72 MRR@10 | nDCG@10 | `direct` | `context` | `unique_fact` | G17 Recall@40 | Complete | Hit@3 | G17 MRR@40 | nDCG@40 | p50 / p95 / p99 (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `intfloat/multilingual-e5-base` | 60/72 | 68/72 | 71/72 | 0.8941 | 0.9061 | 0.9722 | 0.7309 | **0.9792** | **37/44 (84.1%)** | **12/17** | 15/17 | 0.7551 | 0.6912 | **89.14 / 103.20 / 122.34** |
| **`jina-embeddings-v5-text-nano-retrieval`** | **61/72** | **70/72** | **72/72** | **0.9152** | **0.9253** | **0.9792** | **0.7872** | **0.9792** | 36/44 (81.8%) | 11/17 | 15/17 | 0.7242 | 0.6708 | 97.97 / 110.93 / 114.59 |
| `BAAI/bge-m3` | 59/72 | 67/72 | 71/72 | 0.8863 | 0.9018 | 0.9688 | 0.7111 | **0.9792** | 35/44 (79.5%) | 11/17 | **16/17** | 0.8309 | 0.7210 | 115.33 / 152.94 / 163.07 |
| `Qwen/Qwen3-Embedding-0.6B` | 60/72 | 69/72 | 70/72 | 0.8970 | 0.9053 | 0.9722 | 0.7604 | 0.9583 | 35/44 (79.5%) | 11/17 | **16/17** | **0.8676** | **0.7461** | 150.45 / 159.72 / 178.48 |

*(전 모델 `forbidden@20 = 0`. `e5-base` ONNX 기준 `G17`은 `38/44 (Complete 13/17)`이며 PyTorch fp32에서는 미세 부동소수점 경계 차이로 `37/44 (Complete 12/17)`였다.)*

### Jina v5 nano ONNX CUDA 확장 실측 결과

`backend/vault_search/direct_onnx.py`를 `OnnxModelSpec` 기반으로 일반화해 `jinaai/jina-embeddings-v5-text-nano-retrieval` 공식 ONNX 그래프(`onnx/model.onnx`, `lasttoken` 풀링·L2 정규화 내장 `sentence_embedding`, `pad_id=128004`, `max_seq=1024`)를 CUDA/TensorRT 경로에 연동했다.

| 엔진 | 정밀도 / max_seq | 재색인 | 피크 RSS | DEV72 Hit@1 / 3 / 10 | DEV72 MRR@10 | nDCG@10 | `direct` / `context` / `unique` | G17 Recall@40 (Complete) | G17 MRR@40 | p50 / p95 / p99 (ms) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Jina v5 nano PyTorch | bf16 / 1024 | **44.18s** | 2,391 MB | 61 / 70 / 72 | 0.9152 | 0.9253 | 0.9792 / 0.7872 / 0.9792 | 36/44 (11/17) | 0.7242 | 97.97 / 110.93 / 114.59 |
| **Jina v5 nano ONNX CUDA** | **fp32 / 1024** | 52.83s | **1,940 MB** | **61 / 70 / 72** | **0.9160** | **0.9261** | **0.9792 / 0.7896 / 0.9792** | 36/44 (11/17) | 0.7279 | **81.47 / 89.32 / 93.70** |
| E5-base ONNX CUDA (기존) | fp32 / 512 | - | - | 60 / 68 / 71 | 0.8941 | 0.9061 | 0.9722 / 0.7309 / 0.9792 | **38/44 (13/17)** | **0.7561** | 83.17 / 90.30 / 100.00 |

- ONNX CUDA는 PyTorch bf16 대비 코사인 유사도 `0.9995–0.9997`로 정합하며, **`DEV72 MRR@10` (`0.9160`), `p95 지연` (`89.32 ms`), 피크 RSS (`1,940 MB`) 모두 PyTorch 및 기존 E5-base ONNX를 앞섰다.**

### 종합 분석 및 승자 권고

1. **1위(종합·단일 질의·속도·메모리): `jinaai/jina-embeddings-v5-text-nano-retrieval` (768d, CC BY-NC 4.0)**
   - `DEV72` 전 지표 압도적 1위: **`Hit@1 61/72 (84.7%)`, `Hit@3 70/72 (97.2%)`, `Hit@10 72/72 (100.0%)`, `MRR@10 0.9152`**.
   - 특히 가장 약점이던 `context` 계층이 `0.7309 → 0.7872` (+0.0563)로 크게 상승했다.
   - 재색인 **44.18초**(2위 대비 18초 단축, 3·4위 대비 2.5배 빠름), 피크 VRAM **717 MB alloc / 978 MB rsv**(2위 대비 2.5배 이하)로 압도적인 효율을 보였다.
   - *유의*: `EuroBERT` 커스텀 코드(`trust_remote_code`) 기반·`last-token` 풀링이므로 ONNX CUDA/TensorRT 확장 시 `model_manager.py` 및 `direct_onnx.py` 일반화가 필요하다. 라이선스는 비상업용 **CC BY-NC 4.0**이다.
2. **차선(상업적 제한 없는 MIT 유지 / 최대 `G17` 재현율): `intfloat/multilingual-e5-base` (768d, MIT)**
   - 이미 ONNX CUDA/TensorRT 고속 경로가 완성되어 있으며 `G17 Recall@40` 최고점(**38/44 ONNX / 37/44 PyTorch**).
3. **다문서 상위 정밀도(Apache 2.0): `Qwen/Qwen3-Embedding-0.6B` (1,024d, Apache 2.0)**
   - `G17 MRR@40`(**0.8676**)·`nDCG@40`(**0.7461**)·`Hit@3`(**16/17**) 최고점. 다만 지연(`p95 159.72 ms`)과 재색인(108.22s)·VRAM(2.9 GB) 비용이 크다.

## 4. Seek 2.0.4 우선순위 상·중 기능 6종 반영 및 벤치마크

Seek 2.0.4에서 임베딩 모델을 제외한 유용 기능 6종을 순차 반영하고, 각 항목마다 Jina v5 nano ONNX CUDA / E5-base ONNX CUDA 듀얼 벤치마크 게이트로 검증했다.

| 기능 | 커밋 | 기본값 | 핵심 효과 / 벤치마크 결과 |
|---|---|---|---|
| ① `dense-clean` | `a23ef5c` | 활성 | 코드 펜스 보존 + 이미지/첨부/위키링크/URL/HTML/구분선 노이즈 제거(원문 `content` 무변경). **Jina ONNX CUDA `DEV72 MRR@10` 0.9160 → 0.9213 (+0.0053, H@1 61→62, H@3 70→71, `context` 0.7896→0.8056)**, **`G17 MRR@40` 0.7279 → 0.7486 (+0.0207)**, 재색인 52.83s → 47.46s |
| ② 인라인 쿼리 필터 + 모달 UX | `4546edc` | 활성 | `#태그`, `path:`, `[속성:값]`, `[속성>n]`/`<=`/`=`, `after:`/`before:`, `-제외어` + 모달 힌트 칩/자동완성(`LEXICAL_SCHEMA_VERSION=2` 하위 호환 유지). 일반 질의 회귀 없음 (`DEV72 0.9213`, `G17 36/44`) |
| ③ `display-chunk` | `f8d07da` | 활성 | 상위 50개 퓨전 청크 내 동일 문서 형제 중 질의어 고유 일치가 엄격히 더 많은 청크로 표시 본문·라인·스니펫만 교체(순위·점수 불변). 회귀 없음 (`DEV72 0.9213`, `G17 36/44`) |
| ④ 최신성(Recency) 3단계 | `ed94373` | **끔 (`off`)** | `off` / `default` (180일, +4%) / `high` (90일, +10%), 기준 날짜 `modified` / 프론트매터 속성 선택(재인덱싱 없는 hot 적용). 기본 `off` 회귀 없음 |
| ⑤ 비모호 별칭 동의어 확장 | `0bbbd98` | **끔 (opt-in)** | 모호성 가드 + DF 10% 이하 + 대칭 쌍 가드(BM25F 가중치 0.5). Jina `G17 MRR@40` **0.7486 → 0.7780 (+0.0294)**, E5 `G17` **38/44 → 39/44 (Complete 13→14/17)** 개선이 있으나, `DEV72 MRR@10`이 Jina(`0.9213 → 0.9178`), E5(`0.8941 → 0.8868`) 소폭 하락해 규칙대로 기본값 `false`(선택 활성화)로 채택 |
| ⑥ `honorIgnoredFolders` + `indexBases` | `3797b26` | 모두 활성 | Obsidian `userIgnoreFilters`(폴더/글롭/`/regex/`) 백엔드 자동 병합 + `.base` 뷰 이름/필터 키워드 가상 문서 색인(2,166 MD + 4 `.base` = 2,170 파일 / 7,560 청크). **회귀 없음**: `DEV72 MRR@10=0.9213 (62/71/71)`, `G17=36/44 (MRR@40=0.7486)`, `p50=83.72 ms / p95=91.16 ms / p99=92.92 ms` |

### CPU 전용 환경(내장 그래픽, 비-CUDA) 실측 비교

CUDA가 없는 사무실 PC 환경을 상정해 동일 ONNX 그래프를 `CPUExecutionProvider`로 직접 측정했다.

| 모델 (ONNX CPU, fp32) | 초기 로드 | 쿼리 임베딩 p50 / p95 | 문서 처리 속도 | 최초 전체 재색인(7,556청크 추정) |
|---|---:|---:|---:|---:|
| `multilingual-e5-base` | 2.02s | 12.2 / 13.3 ms | 19.5 청크/초 | 약 6.4분 |
| **`jina-v5-nano`** | **0.98s** | **14.5 / 15.7 ms** | 13.1 청크/초 | 약 9.6분 (일반 사무실 CPU 약 12–20분) |

- 검색 1건당 쿼리 인코딩은 약 15 ms로 `e5-base` 대비 약 2 ms 차이뿐이며, 모델 로드는 오히려 2배 빠르다. 전체 재색인은 1회성이고 평상시 노트 1건 수정 증분 동기화는 0.3초 미만이다.

## 5. 적대적 독립 리뷰 및 보완 이력 (3라운드 최종 PASS)

`origin/main..HEAD` 전체 변경 사항(백엔드·프론트엔드·`knotes-mobile/1` 교차 저장소 계약·문서 개인정보 위생)에 대해 독립 서브에이전트를 통한 3라운드 적대적 리뷰를 수행하고, 모든 타당 지적을 수정·검증한 뒤 최종 **PASS**를 받았다.

| 라운드 | 판정 | 반영 커밋 | 주요 보완 내용 |
|---|---|---|---|
| Round 1 | 백엔드 `FAIL` (B1/M4/m4) · 프론트엔드 `FAIL` (M3/m4) | `c35552e`, `744bb20` | 기존 v0.1.77 `chunks.db` 업그레이드 시 `file_nav_meta` 누락/부분 테이블 안전 마이그레이션(`lexical_index_problems` + `_load_nav_cache` `LEFT JOIN`), `/regex/` 제외 패턴 백슬래시 보존 및 `scope_hash` 정합화, 인라인 쿼리 필터 SQLite TEMP 테이블 푸시다운 및 선택적 벡터 보강, `vault_read`의 `.base` 허용 및 제한적 `include_globs` 존중, `grep_vault` 정규식 디렉터리 오차단 방지, 한국어 IME `isComposing`·`Enter`·`Escape` 모달 보호, `knotes-export-mobile-publish` 백엔드 자동 기동 및 실패 시 라이브 768d 릴리스 보호(`allowLexicalFallback: !allowExternalEmbedding`), 16,000자 초과 단일 라인 청크 분할, >50% 문서 감소 가드를 외부 Gemini 호출 이전으로 이동, 동일 초 `releaseId` 충돌 방지, `reader.ts` 제어문자 차단 일치, YAML 순환 참조 가드, 모바일 설정에서 데스크톱 전용 항목 제거 |
| Round 2 | 프론트엔드 `PASS` · 백엔드 `FAIL` (B1/M1/m2) | `5dffa31` | 선택적 벡터 폴백에서 `ModelManager.encode_query()` 2차원 `(1, D)`와 `usearch.get()` 1차원 `(D,)` 배열을 `.reshape(-1)` + shape 일치 가드로 정합화(NumPy 2.x `TypeError` 해결) 및 기존 ANN 결과 병합, `_apply_negated_terms`에서 한글+영문 대문자 혼합 제외어를 위한 무조건 `INSTR(LOWER(content), ?)` 적용, `_nav_match_files` 내부 `allowed_files` 선필터링, `UNSAFE_DOC_PATH` 실검증 테스트 보완, `starting`/`error` 상태 사이드카 대기·재기동, UTF-16 서로게이트 페어 경계 분할 보호 및 빈 섹션 제목 길이 제한 |
| Round 3 | **최종 `PASS`** (잔여 지적 0건) | - | 2라운드 백엔드·프론트엔드 수정 전 항목 및 비공허 회귀 테스트, 저장소 위생·개인정보 무유출 최종 확인 |

### 최종 검증 결과

- 플러그인 테스트 (`npm test`): **51개 파일 / 423건 통과**
- 타입 체크 및 프로덕션 빌드 (`npm run build`): **통과**
- 백엔드 테스트 (`python -X utf8 -m pytest backend/tests -q`): **556 passed, 3 skipped** (기존 `test_mcp_host.py` deprecation warning 1건)
- 듀얼 벤치마크 (Jina v5 nano ONNX CUDA): `DEV72 MRR@10 = 0.9213 (62/71/71, nDCG@10 = 0.9269)`, `G17 Recall@40 = 36/44 (Complete 11/17, MRR@40 = 0.7486, forbidden@20 = 0)`, `p50 = 85.93 ms / p95 = 101.27 ms / p99 = 108.96 ms`

## 6. 후속 운영 단계 (실사용 볼트 적용 대기)

- 실사용 `K_Notes` 볼트 백업, 플러그인 업데이트 및 최초 Gemini 768차원 `knotes-mobile/1` 실발행
