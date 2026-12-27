# Seek 1.3.4 vs Vault Search 0.1.77 Benchmark (2026-12-28)

격리 테스트 볼트(2,166개 Markdown 노트, 동일 코퍼스)에서 **Seek 1.3.4**(`Obsidian-Seek-knotes` 포크)와 **Vault Search 0.1.77**(`obsidian-vault-search` 배포본)을 동일 질의 세트로 실측 비교한 기록이다. 개인 볼트 보호 정책에 따라 본 문서에는 실제 노트 경로, 동·호수, 민원/접수번호, 실명, 로컬 절대 경로를 기재하지 않고 케이스 ID와 오류 패턴·구조적 원인 중심으로 정리한다.

## 1. 핵심 결론

- **단일 질의(DEV72, Top 10)**: Seek 1.3.4가 이전 기준선(1.1.3) 대비 크게 개선되어 전 계층에서 Vault Search 0.1.77을 앞섰다(`MRR@10` **0.8870 vs 0.7174**, `Hit@1` **59/72 vs 45/72**, 케이스별 MRR 기준 **25승 7패 40무**).
- **다문서·연결형(17-case / 44-path, Top 40)**: 실제 배포본 기준 격차는 단 1문서(`Recall@40` **34/44 vs 33/44**)이며, `Complete@40`(12/17 vs 11/17)과 `MRR@40`(0.7741 vs 0.7231)은 Seek 1.3.4가 소폭 앞섰다.
- **즉시 확인된 코드 개선 포인트 2건**:
  1. 과거 기준선 문서에 기록된 Vault Search G5-R `40/44` 결과는 미병합 실험 패치(`direct top 35 + round-robin wiki sources max 5 + tail backfill`) 기준이었다. 현재 배포본 `backend/vault_search/wiki_expansion.py`는 구버전(`4d3e7747...`, Top 30 보존 + 단순 5건 추가)이다.
  2. `src/mobile/seek-bridge.ts`의 위키 확장(`expandSeekWikiSources`)은 31–35위에 일지 `sources` 5건을 고정 삽입해 Seek 1.3.4가 36–40위에 확보한 정답 문서를 밀어낸다(`33/44 → 31/44`, -2건).

## 2. 측정 환경

| 항목 | Seek 1.3.4 | Vault Search 0.1.77 |
|---|---|---|
| 코퍼스 | 격리 테스트 볼트 2,166 MD 파일 (동일) | 격리 테스트 볼트 2,166 MD 파일 (동일) |
| 청크 수 | 4,523 chunks (WebGPU 전체 재색인, `calibrated=true`) | 7,556 chunks / 7,556 vector chunks |
| 임베딩 | Granite 97M multilingual (384d, GBQ4 ONNX, WebGPU) | `intfloat/multilingual-e5-base` (768d, CUDA ONNX) |
| 어휘 검색 | BM25F (`bm25f=true`, `navTitleBoost=0.25`) + 1:1 한국어 조사 정규화 + W1/W3 패치 | Kiwi POS v2 + 사용자 사전 + 다중 필드 FTS5 (`bm25TopK=80`, `vectorTopK=80`) |
| 주요 설정 | `denseWeight=0.85`, `fuzzyEnabled=true`, `prefixLastToken=true`, `synonymExpansion=true`, `synonymsV2=false`, `indexBases=false` | `finalTopK=40`, `rrfK=60`, `titleRrfWeight=1`, `maxChunksPerFile=1`, `chunkChars=400`, `wikiFolders=["8_Wiki"]` |
| 실행 인터페이스 | Obsidian CLI `seek:search` (`format=json`) | `vault_search.cli search --json` (17-case `timeline`만 `--intent timeline`) |
| 캡처 에러 | 0건 (72 + 17) | 0건 (72 + 17) |

- 이전 기준선(2026-08-31): 동일 스냅샷 기준 Seek 1.1.3 overlay vs Vault Search 0.1.67.
- 각 백엔드 웜업 1회(집계 제외) 후 DEV72 → 17-case 순차 측정.
- 경로 비교는 Unicode NFC 정규화, `/` 통일, 선행 `./` 제거 기준.

## 3. DEV72 정량 결과 (72질의, Top 10)

| 계층 | 엔진 | Hit@1 | Hit@3 | Hit@10 | MRR@10 | nDCG@10 |
|---|---|---:|---:|---:|---:|---:|
| `direct` (24) | Seek 1.1.3 (이전) | 12/24 | 16/24 | 19/24 | 0.5997 | 0.6464 |
| `direct` (24) | **Seek 1.3.4** | **19/24 (79.2%)** | **23/24 (95.8%)** | **23/24 (95.8%)** | **0.8681** | **0.8914** |
| `direct` (24) | VS 0.1.67 (이전) | 10/24 | 16/24 | 22/24 | 0.5856 | 0.6649 |
| `direct` (24) | VS 0.1.77 | 13/24 (54.2%) | 17/24 (70.8%) | 23/24 (95.8%) | 0.6547 | 0.7262 |
| `context` (24) | Seek 1.1.3 (이전) | 15/24 | 22/24 | 23/24 | 0.7812 | 0.7911 |
| `context` (24) | **Seek 1.3.4** | **17/24 (70.8%)** | **22/24 (91.7%)** | **24/24 (100.0%)** | **0.8264** | **0.8329** |
| `context` (24) | VS 0.1.67 (이전) | 17/24 | 20/24 | 22/24 | 0.7646 | 0.7715 |
| `context` (24) | VS 0.1.77 | 16/24 (66.7%) | 21/24 (87.5%) | 22/24 (91.7%) | 0.7472 | 0.7579 |
| `unique_fact` (24) | Seek 1.1.3 (이전) | 21/24 | 22/24 | 24/24 | 0.9087 | 0.9300 |
| `unique_fact` (24) | **Seek 1.3.4** | **23/24 (95.8%)** | **23/24 (95.8%)** | **24/24 (100.0%)** | **0.9667** | **0.9745** |
| `unique_fact` (24) | VS 0.1.67 (이전) | 16/24 | 18/24 | 24/24 | 0.7442 | 0.8036 |
| `unique_fact` (24) | VS 0.1.77 | 16/24 (66.7%) | 18/24 (75.0%) | 24/24 (100.0%) | 0.7504 | 0.8083 |
| **전체 (72)** | Seek 1.1.3 (이전) | 48/72 (66.7%) | 60/72 (83.3%) | 66/72 (91.7%) | 0.7632 | 0.7892 |
| **전체 (72)** | **Seek 1.3.4** | **59/72 (81.9%)** | **68/72 (94.4%)** | **71/72 (98.6%)** | **0.8870** | **0.8996** |
| **전체 (72)** | VS 0.1.67 (이전) | 43/72 (59.7%) | 54/72 (75.0%) | 68/72 (94.4%) | 0.6981 | 0.7467 |
| **전체 (72)** | VS 0.1.77 | 45/72 (62.5%) | 56/72 (77.8%) | 69/72 (95.8%) | 0.7174 | 0.7642 |

변화 요약:
- **Seek 1.1.3 → 1.3.4**: `MRR@10` **+0.1238**, `Hit@1` **+11건**. 특히 `direct` 계층(`MRR@10` **+0.2684**)은 W1(CRLF 별칭), W3(한글 속성 키), BM25F, 오타 보정, 조사 정규화 효과가 합산된 결과다.
- **VS 0.1.67 → 0.1.77**: `MRR@10` **+0.0193**, `Hit@1` **+2건**. `context`는 소폭 하락(0.7646 → 0.7472), `direct`·`unique_fact`는 소폭 상승했다.

## 4. 연결형·다문서 17-case / 44-path (Top 40)

| 모드 | Recall@40 | Complete@40 | Hit@3 | MRR@40 | nDCG@40 |
|---|---:|---:|---:|---:|---:|
| **Vault Search 0.1.77 (배포본)** | **34/44 (77.3%)** | 11/17 | 14/17 | 0.7231 | 0.6534 |
| **Seek 1.3.4 (기본)** | 33/44 (75.0%) | **12/17** | 14/17 | **0.7741** | **0.7190** |
| Seek 1.3.4 + `seek-bridge.ts` 위키 확장 (Top 30 보존) | 31/44 (70.5%) | 11/17 | 14/17 | 0.7725 | 0.7109 |
| Seek 1.3.4 + `seek-bridge.ts` 위키 확장 (Top 35 보존) | 31/44 (70.5%) | 11/17 | 14/17 | 0.7725 | 0.7109 |
| *(참고) 과거 VS G5-R 실험 패치 (미병합)* | *40/44 (90.9%)* | *-* | *-* | *-* | *-* |

### 차이 발생 케이스 (기대 건수 미달 또는 모드 간 변동)

| Case ID | 기대 | VS 0.1.77 | Seek 1.3.4 | Seek + Bridge (30/35) | 비고 |
|---|---:|---:|---:|---:|---|
| `broad-ev-charger-timeline` | 4 | 2 | 2 | 2 | 양측 모두 2건 미달 |
| `relationship-action-permit-patterns` | 5 | 3 | 1 | 1 | VS +2 우위 |
| `relationship-db-insurance-incidents` | 5 | 3 | **5** | 4 | Bridge 삽입으로 1건 탈락 |
| `relationship-parking-access-control` | 4 | 2 | 1 | 0 | Bridge 삽입으로 38위 정답 탈락 |
| `concept-parking-use-inspection` | 3 | 2 | 2 | 2 | 양측 모두 1건 미달 (`added=0`) |
| `relationship-cctv-action-reporting` | 3 | 2 | 2 | 2 | 양측 모두 1건 미달 |

### 주요 진단

1. **VS 0.1.77 `34/44` vs 과거 G5-R `40/44`**: 과거 `40/44`는 본 저장소에 병합되지 않은 G5-R `production-patch.diff`(`direct top 35 + round-robin wiki sources max 5 + tail backfill`) 결과다. 배포본 `wiki_expansion.py`는 여전히 Top 30 보존 + 첫 위키부터 순차 최대 5건 추가 구조이므로(`SHA-256: 4d3e7747...`), 실제 배포 기준은 `34/44`다.
2. **`seek-bridge.ts` 퇴보 (`33/44 → 31/44`)**: `expandSeekWikiSources`가 31–35위에 `sources` 5건을 고정 삽입하고 상위 40건으로 절단하면서, Seek가 이미 36–40위에 배치한 정답을 밀어냈다. Top 35 보존으로 바꿔도 `31/44`로 동일했으며, 단순 꼬리 절단 대신 **후보 재정렬·점수 기반 병합 또는 라운드로빈 쿼터 제한**이 필요하다.

## 5. 응답 속도 및 재색인 성능

| 지표 | Seek 1.3.4 | Vault Search 0.1.77 |
|---|---:|---:|
| DEV72 웜 p50 | 249.67 ms | **219.22 ms** |
| DEV72 웜 p95 | 327.55 ms | **264.35 ms** |
| DEV72 웜 p99 | 496.25 ms | **284.41 ms** |
| 전체 재색인 (참고) | 80.6초 (2,166파일 / 4,523청크, 56.2 chunks/s, WebGPU) | 2026-08-31 기준 약 38–41초 (CUDA ONNX) |

Seek 1.3.4는 이전(1.1.3, 104–109초) 대비 WebGPU 자체 엔진으로 전체 재색인 시간이 약 24% 단축됐다. 웜 질의 지연시간은 VS 0.1.77이 p95 기준 약 63 ms 빠르다.

## 6. 패턴별 강·약점 분석 (비식별 케이스 ID)

### Vault Search 0.1.77이 밀린 주요 패턴

| Case ID | 계층 / 유형 | Seek 1.3.4 | VS 0.1.77 | 원인 가설 |
|---|---|---:|---:|---|
| `DEV72-D03` | `direct` / `exact_title` | 1위 | 미포함 | 정확 제목 일치 노트보다 상위 관련 위키 노트가 RRF 상위를 점유 |
| `DEV72-D09` | `direct` / `spacing` | 1위 | 9위 | 띄어쓰기 제거 질의에서 정확 제목/원문 노트 부스트 부족 |
| `DEV72-D20` | `direct` / `typo` | 1위 | 8위 | 오타 허용(퍼지) 매칭 부재로 어휘 채널 기여 손실 |
| `DEV72-D14` | `direct` / `alias_korean` | 1위 | 2위 | 한글 별칭 완전 일치의 1위 고정력 차이 (Seek 1.1.3 80위 밖 → 1.3.4 1위 복구) |
| `DEV72-D22` | `direct` / `field` | 1위 | 4위 | `key:value` 속성 필터/매칭이 일반 랭킹 점수와 경쟁해 하락 |
| `DEV72-D23` | `direct` / `field` | 1위 | 3위 | 한글 속성 키·값 완전 일치 가중 부족 |
| `DEV72-D24` | `direct` / `field` | 1위 | 7위 | 식별 번호 속성 매칭 시 본문 유사 문서가 상위를 차지 |
| `DEV72-C11` | `context` / `meeting_time` | 1위 | 미포함 | 특정 회의록 문단의 시간 사실보다 요약 위키가 상위 10위를 밀어냄 |
| `DEV72-C22` | `context` / `relation_workflow` | 1위 | 미포함 | 후속 절차 요약 위키 대신 원문 민원 노트가 상위를 차지 |
| `DEV72-U13` | `unique_fact` / `company_law` | 1위 | 8위 | 긴 법령·수치 조건이 밀집된 문단 점수가 RRF·`maxChunksPerFile` 병합 과정에서 희석 |

### Vault Search 0.1.77이 우세한 패턴

| Case ID | 계층 / 유형 | Seek 1.3.4 | VS 0.1.77 | 강점 요인 |
|---|---|---:|---:|---|
| `DEV72-D12` | `direct` / `spacing` | 미포함 | 1위 | 기호(`~`) 포함 붙여쓰기 복합어에서 Kiwi 형태소 분해 우위 (Seek의 유일한 Top 10 누락) |
| `DEV72-C08` | `context` / `paraphrase` | 4위 | 1위 | E5 768d 임베딩의 우회 표현(패러프레이즈) 의미 매칭 우위 |
| `DEV72-D10` | `direct` / `spacing` | 2위 | 1위 | 붙여쓰기 일반 제목의 정확한 토큰 분리 |
| `DEV72-D21` | `direct` / `field` | 2위 | 1위 | 영문 속성 키 필터링 안정성 |
| `DEV72-C13`, `DEV72-C20` | `context` | 2위 | 1위 | 문맥·절차 질의에서 정밀한 1위 선별 |

- 참고: `DEV72-U03`, `DEV72-U04`, `DEV72-U08` 등 기존 약점으로 꼽히던 수치·고유명사 사례는 사용자 사전 적용 이후 **양측 모두 1위(동률)**로 올라왔다.

## 7. `obsidian-vault-search` 개선 백로그

### P0 — 낮은 리스크, 즉시 효과

1. **G5-R `wiki_expansion.py` 라운드로빈 확장 병합 검토**: 미병합 상태인 `direct top 35 + round-robin wiki sources max 5 + tail backfill` 로직을 별도 회귀 게이트(DEV72 + 17-case/44-path + p95 지연)로 검증해 병합한다. 배포본 `34/44 →` 약 `40/44` 회복이 목표다.
2. **`src/mobile/seek-bridge.ts` 꼬리 절단 방지**: `expandSeekWikiSources`에서 31–35위에 `sources` 5건을 무조건 삽입해 36–40위 direct 정답을 버리는 동작을 수정한다. 라운드로빈 쿼터 제한 및 direct 후순위와의 점수·중복 조정을 도입해 `33/44` 미달 회귀를 없앤다.

### P1 — DEV72 단일 질의 격차 축소 (RRF / 필드 / 문단)

3. **정확 제목 & `key:value` 속성 매칭 가중치 점검**: `DEV72-D03`, `D22–D24`처럼 제목이나 한글 속성이 완전히 일치하는 노트가 관련 위키에 밀리지 않도록 `file_fields` 정확 일치 채널의 상한/가중치를 보정한다.
4. **오타·붙여쓰기 허용 매칭**: `DEV72-D09`, `D20`처럼 띄어쓰기 생략·1글자 오타 질의에서 어휘 후보가 사라지지 않도록 제한적 편집 거리 1 또는 공백 제거 정규화 보조 매칭을 실험한다.
5. **긴 사실·수치 문단(`unique_fact`) 재정렬 검토**: `DEV72-U13`처럼 본문 특정 문단에 조건이 밀집된 질의의 `Hit@1`(현재 16/24 vs Seek 23/24)을 개선하기 위해, 상위 후보의 발췌/랭킹에 문단-질의 일치 신호를 소폭 반영하는 방안을 검토한다. (파일 순위를 전면 교체하기보다 `context`/`17-case` 무회귀 조건으로 평가.)

### P2 — 회귀 방지 게이트 & 구조적 검토

6. **이중 벤치마크 게이트 의무화**: 2026-08 Track A 실험에서 확인됐듯 Vault Search의 RRF 결합을 Seek식 선형 fusion으로 통째로 교체하면 `context` 일부 지표는 올라도 연결형 `17-case` 재현율이 크게 하락한다. 이후 랭킹·확장 변경은 반드시 **DEV72 + 17-case/44-path + p95 지연**을 동시에 검증한다.
7. **모바일/경량 환경 백엔드 전략 재평가**: Seek 1.3.4의 품질과 메모리·동기화 효율이 크게 향상됐으므로, `seek-bridge.ts`의 위키 확장 퇴보(P0-2)만 해결하면 모바일·컴패니언 연동에서 `auto`(`seek` 우선) 모드의 실용성이 더욱 높아진다.

## 관련 문서

- [Search Quality Benchmark Guide](benchmark-guide.md)
- [Search quality improvements (2026-08-11)](search-quality-improvements-2026-08-11.md)
- [Wiki sources expansion evaluation (2026-08-12)](wiki-sources-expansion-evaluation-2026-08-12.md)
- [Production-identical expansion evaluation (2026-08-12)](production-identical-expansion-evaluation-2026-08-12.md)
