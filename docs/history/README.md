# 과거 자료와 복구 색인

> **현재 작업 · 2026-12-29** · [옆걸음과 막기](../graphics/step-study.md)의 대표 비교를 통과했다. [M4 지상 이동과 전환](../graphics/motion-reference.md#m4-대표-경로-승인)은 대표 경로에 한해 구현과 검수를 마쳤다. 미술 검수는 1280×720 DPR 1 High 한 설정에서 음소거하며 성능 수치는 비차단이다. #381·#397은 미완료 보류다. Windows 추가 요청·실험과 P2·P3는 진행하지 않는다.

**현행 실행 지시가 아닌 이력** · 미술 지시는 [AGENTS](../../AGENTS.md) → [원화 기준 R1–R8](../graphics/absolute-rebuild.md), [원본 비주얼 가이드](../05_visual-guide.md), [개발/검증 원칙](../contributing/engineering.md)뿐이다. 과거 보고서에 기록된 후속 지시나 점수·성능 조건은 재개하지 않는다. 기능 계약/관찰·출처는 필요한 범위에 한해 참고한다.

## 캡처 보존

이전 tip의 캡처 367개 147,799,311 bytes 중 326개 127,941,007 bytes를 현재 tip에서 제거했다. 41개 19,858,304 bytes는 현행 직접 참조 근거로 유지한다. 모든 원본 도판·게임 파일·편집 원본은 그대로다.

[전체 보존 목록 (CSV)](screenshots.csv): 원래 경로, 바이트, SHA-256, Git blob, 참조 문서, 고정 복구 URL. 과거 문서의 삭제 캡처 링크는 동일한 원본의 고정 커밋 링크로 변환했다. 이미지 자동 삽입 대신 클릭해서 역사 자료만 열도록 한다. 현재 Git 이력과 커밋은 변경·재작성하지 않았다. 따라서 기존 외부 링크는 커밋 지정 시 복구 가능하지만 `main` 직접 경로는 더 이상 존재하지 않을 수 있다.

복구: 저장소 루트에서 `git show 41f2e79fc002bf2308e479d7fe20317d7eeb7efa:docs/screenshots/<filename> > <별도 임시 경로>` 후 CSV의 SHA-256과 비교한다. 복구한 파일은 새로 필요한 현행 최소 증거가 아닌 한 다시 Git에 추가하지 않는다. 원화·모델·게임 런타임은 이 정리에서 제외한다. tip 용량 감소와 Git 이력/공유 객체 저장소의 실제 디스크 절감은 별개다.

## 기록 분류

| 자료 | 당시 목적/내용 | 고정 원본 |
|---|---|---|
| [06_highland-validation.md](../06_highland-validation.md) | 바람마루 완주·성능·배포 검증 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/06_highland-validation.md) |
| [07-control-validation.md](../07-control-validation.md) | 시점·이동·전투 조작감 검증 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/07-control-validation.md) |
| [08-highland-validation.md](../08-highland-validation.md) | 바람마루 전투와 발판 검증 · 0.12.0 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/08-highland-validation.md) |
| [09-ascent-validation.md](../09-ascent-validation.md) | 바람마루 등반 검증 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/09-ascent-validation.md) |
| [10-patrol-validation.md](../10-patrol-validation.md) | 바람마루 순찰과 전투 리듬 검증 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/10-patrol-validation.md) |
| [11-episode-one.md](../11-episode-one.md) | 엇빛 에피소드 1 · 저물지 않는 해 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/11-episode-one.md) |
| [12-coast-validation.md](../12-coast-validation.md) | 검은돌가 · 두 장 연속 검증 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/12-coast-validation.md) |
| [13-episode-validation.md](../13-episode-validation.md) | 저물지 않는 해 · 일곱 장 완주 검증 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/13-episode-validation.md) |
| [14-difficulty.md](../14-difficulty.md) | 저물지 않는 해 · 난이도 선택과 전투 설계 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/14-difficulty.md) |
| [15-difficulty-validation.md](../15-difficulty-validation.md) | 난이도별 AI 플레이 비교 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/15-difficulty-validation.md) |
| [16-difficulty-runs.md](../16-difficulty-runs.md) | 세 난이도 완주와 장별 측정 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/16-difficulty-runs.md) |
| [17-saber.md](../17-saber.md) | 빛칼의 자세·궤적과 효과음 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/17-saber.md) |
| [18-saber-validation.md](../18-saber-validation.md) | 빛칼 개편 검증 기록 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/18-saber-validation.md) |
| [20-graphics-evidence.md](../20-graphics-evidence.md) | G01 · 빔을 더 받으면서 돌격에 대비할 수 있는가 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/20-graphics-evidence.md) |
| [aesthetics.md](../graphics/aesthetics.md) | 엇빛의 미감 기준과 비교 감사 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/aesthetics.md) |
| [approach.md](../graphics/approach.md) | G06 · 풀밭에서 다음 문의 위치를 읽기 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/approach.md) |
| [armor.md](../graphics/armor.md) | G09 · 검사의 투구와 어깨 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/armor.md) |
| [baseline.md](../graphics/baseline.md) | G02 · 화면 비교를 위한 로컬 실측 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/baseline.md) |
| [competition.md](../graphics/competition.md) | 소울라이크 선택 기준 · 6차부터 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/competition.md) |
| [direction.md](../graphics/direction.md) | G04 · 첫 교전의 미술 방향 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/direction.md) |
| [drone.md](../graphics/drone.md) | G08 · 공명 드론의 몸체와 발사축 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/drone.md) |
| [flood.md](../graphics/flood.md) | G20 · 잠긴 왕도의 마른 길 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/flood.md) |
| [form10-result.md](../graphics/form10-result.md) | 10차 반영 · 바람마루에서 검을 거둘 때 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/form10-result.md) |
| [form10.md](../graphics/form10.md) | 10차 · 검사가 발을 딛고 검을 거두는 순간 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/form10.md) |
| [form11.md](../graphics/form11.md) | 11차 · 내려친 뒤 백탄을 받아도 되는가 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/form11.md) |
| [form12.md](../graphics/form12.md) | 12차 · 백탄을 받은 채 돌격까지 막으면 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/form12.md) |
| [form13.md](../graphics/form13.md) | 13차 · 선돌지기의 문에서 멈추면 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/form13.md) |
| [form14.md](../graphics/form14.md) | 14차 · 질주 중 뒤로 돌아설 때 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/form14.md) |
| [frames.md](../graphics/frames.md) | G23 · 같은 장면에서 비교한 프레임과 메모리 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/frames.md) |
| [hud.md](../graphics/hud.md) | G15 · 검을 바꾼 뒤 봐야 할 곳 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/hud.md) |
| [impact.md](../graphics/impact.md) | G14 · 막기로 모은 빛과 반격 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/impact.md) |
| [inertia.md](../graphics/inertia.md) | G10 · 막기를 먼저 올리고 발과 천을 멈춘다 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/inertia.md) |
| [keeper.md](../graphics/keeper.md) | G12 · 선돌지기에서 빔을 받으며 돌격을 본다 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/keeper.md) |
| [launch.md](../graphics/launch.md) | G16 · 바람마루에서 첫 흑탄을 막은 뒤 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/launch.md) |
| [lighting.md](../graphics/lighting.md) | G05 · 등 뒤의 빛이 바뀌어도 흑탄을 막을 수 있는가 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/lighting.md) |
| [mine.md](../graphics/mine.md) | G18 · 어두워진 붉은 협곡 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/mine.md) |
| [release.md](../graphics/release.md) | G23 · 일곱 장과 열다섯 결투의 출시 점검 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/release.md) |
| [return.md](../graphics/return.md) | G17 · 검은돌가에서 돌아오는 탄 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/return.md) |
| [rift.md](../graphics/rift.md) | G22 · 쌍성의 연결부터 첫밤의 문양까지 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/rift.md) |
| [ruler.md](../graphics/ruler.md) | G13 · 그늘바람과 드론 셋 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/ruler.md) |
| [sky.md](../graphics/sky.md) | G21 · 하늘의 묘지에서 다시 올라갈 곳 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/sky.md) |
| [snow.md](../graphics/snow.md) | G19 · 눈먼 설원의 세 봉인과 백탄 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/snow.md) |
| [strokes.md](../graphics/strokes.md) | G11 · 제동 자세에서 새 검을 이어 쥔다 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/strokes.md) |
| [wet-stone.md](../graphics/wet-stone.md) | G07 · 젖은 돌에 비친 빛과 날아오는 탄 | [원본](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/graphics/wet-stone.md) |

새 이력 증거를 추가할 때에는 판정과 관찰 한계, 커밋·입력·틱·표준 환경, 해당 주장에 필요한 대표 자료만 남긴다. 기존 파일의 실제 복구 가능성과 다른 사용자/세션의 참조 여부를 확인하기 전에는 고유 원본/재생 데이터/편집 원본을 삭제하지 않는다.


## 2026-12-27 M3 Max 로컬 중복 정리

[원본 경로/보존 경로/바이트/SHA-256/mtime 목록](local-duplicate-captures-20261227.csv) (경로는 이 컴퓨터의 `repos/` 기준). 두 worktree의 오래된 `.playtest`에 대해 완료 기록(`record.json`의 steps/samples)이 존재하고 24시간 이상 지났으며 문서·기록의 파일 참조가 없고 현재 eotbit/Playwright 프로세스 및 열린 파일이 없는 **동일 바이트 tick PNG**만 정리했다. 각 SHA-256마다 같은 worktree에 적어도 한 복사본을 유지했고 모든 삭제 경로의 복구본 해시를 다시 확인했다. `record.json`과 고유 PNG, 재생 입력/사건/실패 근거, Blender/GLB/음원/코드/ZIP, 다른 worktree의 자료를 그대로 유지했다. 원본 worktree의 추적된 변경 및 Git 이력은 건드리지 않았다. 앞으로 보존 경로를 삭제하려면 이 목록의 참조를 모두 새 검증된 보존 복사본으로 이전해야 한다.

| worktree | 제거 전 .playtest 논리 바이트 | 제거 후 (로컬 목록 325,702B 포함) | 제거 PNG 수 / 바이트 |
|---|---:|---:|---:|
| eotbit | 9,427,962,941 | 7,849,986,459 | 1,691 / 1,577,976,482 |
| eotbit-graphics | 2,606,590,148 | 2,493,584,333 | 120 / 113,331,517 |

삭제된 PNG를 복구하려면 목록에서 해당 `removed_path_relative_to_repos`의 `retained_path_relative_to_repos`를 복사 후 SHA-256 일치를 확인한다. 로컬 총 제거 1,691,307,999B, 목록 자체를 뺀 순감소 1,690,982,297B. 이는 논리 파일 바이트이며 실제 APFS 물리 회수량과 다르다. 고유 기록·ZIP·녹화·음원이나 오래된 단계의 전체 자료는 복구가 입증되지 않아 보존했다. 로컬 목록은 Git에도 보존하여 작업 경로를 혼동하지 않게 한다.

## 2026-12-29 성능 단계 전환

### Git 추적 캡처

[정리한 88개와 원문 링크](captures-20261229.csv) · 103,313,114 B. 이전 조형·조립 시안, 보존 영상과 같은 장면의 연속 스틸, 과거 그래픽 검증 캡처를 이력으로 옮겼다. 앞의 41개 보존 기록은 당시 기준이며 이번에 그중 8개를 고정 링크로 전환했다. 원화, R8 전체, 대표 영상과 음원, 입력·사건 JSON, 최신 전투와 후면 갑옷 근거, 편집 원본과 게임 자산을 유지했다. #303·#311은 계속 보류한다.

기준 커밋은 `f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355`다. CSV의 recovery_url로 열거나 저장소 루트에서 `git show f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355:<path> > <별도 출력 파일>`로 복구하고 `shasum -a 256`으로 대조한다. 과거 .sha256 목록은 당시 경로 그대로 두었다. 전체 대조 시 해당 커밋의 사본에서 확인한다. 기존 main 링크는 위 SHA로 바꾼다. Git 이력과 공유 객체는 유지하므로 clone 크기 감소를 뜻하지 않는다.

### M3 Max의 eotbit-graphics 로컬 출력

[파일별 삭제·보존 경로와 검증값](local-duplicates-20261229.csv) · 이 worktree 루트 기준이다. .playtest 일반 파일 합계 3,478,119,433 B에서 3,038,198,428 B로 감소했다. 정리용 임시 스크립트와 심볼릭 링크는 제외했다. 1,435개 439,921,005 B는 논리 크기이며 APFS 회수량은 미측정이다.

24시간 이상 지난 종료 작업 중 art 검증 빌드의 복사본과 캡처 1,328개, roof 66개, wind 18개, profile 23개 PNG를 정리했다. 같은 종류의 다른 실행 폴더에서 동일 상대경로와 SHA-256을 확인한 중복만 제거했다. 열린 파일과 기존 복구 목록을 확인하고 원본 자산·입력·상태·결과 JSON과 고유 자료는 유지했다. 이전 art 검증 빌드를 그대로 열려면 해당 실행의 각 removed 경로에 retained 파일을 복사하고 SHA-256을 대조한다. 다른 worktree와 공유 임시 폴더는 제외했다. 이후 정리에서도 두 로컬 목록의 복구 경로를 보호한다.
