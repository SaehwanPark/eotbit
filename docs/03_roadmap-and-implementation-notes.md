# 개발 로드맵, 프로젝트 구성 및 구현 특이점 가이드

> [현행 애셋 공유와 검증 #391](contributing/current-assets.md) · `pnpm run play`와 `?playtest` 기본은 새 1장이다. `pnpm run profile`과 `?stress`는 같은 장면의 P0 입력을 재생한다. 파일·로더를 바꾸면 `pnpm run test:models`로 응답 해시·장면 ID·실제 화면을 확인한다. 합성 부하, 장별 일부 구간과 헤드리스 결과는 실전 합격 판정에서 제외한다.

> **엇빛 성능 단계** · [P0–P3 기준](performance.md)을 우선한다. M3 Max 전경 Chrome 1920×1080 DPR 1 High에서 실전 장면별 P1 FPS(1000/P99) ≥ 60를 판정한다. 아래 일반 미술 작업의 720p·헤드리스·성능 비차단 규칙은 이 단계에서 제외한다.

[총괄 #381](https://github.com/SaehwanPark/eotbit/issues/381) · v0.129.1에서 [P0 실측](https://github.com/SaehwanPark/eotbit/issues/382) → [P1 무손실](https://github.com/SaehwanPark/eotbit/issues/383) → [P2 작은 차이](https://github.com/SaehwanPark/eotbit/issues/384) → [P3 사용자 승인 후 경험 변경](https://github.com/SaehwanPark/eotbit/issues/385). 미달 근거가 있을 때만 다음 단계로 간다. 다수 적·혼합 탄막과 보스전이 모두 통과하면 종료한다. [P1 진행 기록](performance-p1.md)에서 바위 가시성 개선 후 남은 첫 사용 대기를 추적한다.

> [직접 플레이 후속 이력](graphics/absolute-rebuild.md#조작과-동작의-우선순위) · #368 횡이동 → #369 조준점 → #370 파지와 대기 → #371 낮은 이동 자세 → #373 망토 또는 후면 갑옷 인수. #365는 대체되었고 #303·#311은 보류 중이다.

> **바람마루 대표 장면** · [총괄 #303 / R1–R8](graphics/absolute-rebuild.md)에서 25차까지의 미시 감사 접근을 기각했다. 원화와 새 시트에서 출발해 검사, 선돌지기, 옛 돌담과 전장, 접촉을 다시 만들었다. [보통 새 게임의 실제 화면과 소리](graphics/r8/README.md#일곱-축의-판정)로 2026-12-28에 대표 구간을 내부 검수했다. 다른 장으로의 확대와 사람의 선호는 미판정이다. 이전 개발 로드맵은 기능 이력이다.

## 다음 모션 품질 단계 · Kimodo로 검사의 전신 동작 제작

현재 #381은 Windows 후속 진단을 기다린다. #384·#385와 #303·#311의 보류를 유지한다. 성능 조사 중에는 설치나 구현을 시작하지 않는다. 모션 품질 작업을 재개할 때 [NVIDIA Kimodo](https://github.com/nv-tlabs/kimodo)를 **오프라인 제작의 첫 후보**로 검토한다. 먼저 검을 들고 옆으로 한 걸음 디딘 뒤 멈추는 클립 하나로 양손 파지와 체중 이동을 함께 확인한다.

1. **제작 환경을 확인한다.** [공식 시작 안내](https://research.nvidia.com/labs/sil/projects/kimodo/docs/getting_started/quick_start.html)의 Linux·CUDA 경로를 기준으로 별도 환경의 디스크·메모리·VRAM과 Hugging Face의 접근 승인이 필요한 텍스트 인코더 사용 권한을 확인한다. [비공식 Blender 확장](https://github.com/atticus-lv/kimodo_motion)의 Apple Silicon MPS 경로는 설치와 호환성이 미확인이다. Kimodo-SOMA-RP-v1.2(NVIDIA Open Model License)를 우선하고 코드·SOMA·인코더·확장별 조건과 결과물 배포 권리를 따로 확인한다. 토큰을 요청·저장·기록·공유하지 않고 제작 자료를 원격으로 올리지 않는다. 권한이나 사용 조건이 불명확하면 중단한다.
2. **한 클립을 리타기팅한다.** 텍스트에 시작·끝 전신 자세, 손발 위치와 회전, 이동 경로 제약을 더한다. [출력 형식](https://research.nvidia.com/labs/sil/projects/kimodo/docs/user_guide/output_formats.html)에 따라 SOMA 77관절을 Blender의 현행 또는 새 플레이어 리그에 대응시킨다. NPZ의 T자 기준 자세와 미터 단위, BVH의 기본 BONES-SEED 기준 자세와 센티미터 단위를 구분한다. 축·단위·기준 자세를 맞추고 원본 길이와 접지 시점을 유지하며 프레임률을 변환한다. 루트 이동은 게임 물리와 중복되지 않도록 분리한다.
3. **검과 발을 보정한다.** [기존 조작과 동작 기준](graphics/absolute-rebuild.md#조작과-동작의-우선순위)에 맞춰 양팔 IK로 오른손은 위쪽 날 가까이, 왼손은 아래쪽 폼멜 가까이에 고정한다. 대기와 이동 중 검끝을 오른쪽 아래로 유지한다. 지지발의 미끄러짐, 골반에서 어깨까지의 하중 전달, 반복 경계와 제동·회수 전이를 다듬는다. A/D로 좌우를 바꿔도 정면은 시점 또는 고정 표적을 따르고 사이드 대시 경로는 발동 시 고정한다.
4. **실제 게임에서 비교한다.** 보정한 동작을 GLB 애니메이션으로 베이크해 Three.js에서 재생한다. 추론은 제작 시에만 수행하며 게임에 생성 모델이나 인코더를 배포하지 않는다. 현행 모델·원화 디자인, 이동 물리, 전투 판정·타이밍·이벤트를 유지한다. 같은 표준 플레이 설정과 입력·카메라로 기존 동작과 후보를 원속도에서 나란히 본다. 전신 자세와 무게 이동이 더 자연스럽고 양손 접촉·검선·접지·조작이 전환 내내 유지될 때만 채택한다. 미달하면 보정해 다시 비교하고 개선을 확인하지 못하면 현행 동작을 유지한다.

통과하면 검을 든 휴식·걷기·조깅·질주·좌우 이동으로 제작을 넓힌다. W의 5m/s 조깅과 걷기를 따로 검수한다. 이후 사이드 대시, 첫 베기와 회수, 막기 등 게임 고유 동작에도 같은 절차를 적용할지 결정한다.

## 에피소드 1 구현 계획

[A3~A5 완료](https://github.com/SaehwanPark/eotbit/pull/103) · 시드 2026에서 `prologue.json`, `skip-title.json`, `eclipse.json`으로 도입 540틱, 공격으로 넘기기, 기존 등반과 해안 왕복을 재생한다. 배포본 검사는 같은 좌표에 남긴 메아리 333의 회수까지 포함한다.

[A1·A2 완료](https://github.com/SaehwanPark/eotbit/pull/102) · 생성기 6의 평지와 생성기 5의 등반을 분리했다. 시드 0에서 갈대 나루 비석이 진입로를 막아 반대쪽으로 옮긴 뒤 0~999의 전 경로를 검사했다. 시드 2026 갈대밭과 선돌 군락은 각각 16,907틱과 17,766틱에 그늘바람을 처치했다. 두 경로 모두 점프·사망 없이 686틱 백색 첫 처치, 748·787틱 전환, 803틱 두 번째 처치, 845틱 세 번째 처치를 확인했다.

[저물지 않는 해](01_project-proposal-gdd.md#41-일곱-장의-여정) · [장별 동선과 대본](11-episode-one.md) · [진행 계약](02_technical-architecture.md#에피소드-1-진행-계약) · [화면 목표](05_visual-guide.md#에피소드-1-장별-화면-목표)

A1~H3을 구현했다. 바람마루부터 엇빛의 틈의 엔딩, 비석 복귀와 새 회차까지 이어진다. 완주 후에는 비석에서 15개 결투를 골라 다시 도전할 수 있다. [현재 성장과 장별 검증](13-episode-validation.md)에서 최종 수치와 재현법을 확인한다. 아래 각 단계의 측정값은 해당 PR 당시 기록이다. 뒤의 8주 일정과 등반·순찰 검증은 단일 장 제작 기록이다.

| 단계 | 이 단계가 끝나면 확인할 결과 |
|---|---|
| A · 진행 | 기존 저장은 계속 플레이하고 새 평원에서 시작한 캐릭터는 두 장의 비석을 왕복한다. |
| B · 첫 확장 | 1~2장을 연속 완주한다. 경사·귀환탄·성장 수급을 확인한 뒤 같은 전환 방식을 이후 장에 쓴다. |
| C · 시야 | 조명과 공격 판정을 분리해 게이지가 비어도 폐광을 탈출한다. |
| D · 비선형 탐색 | 세 방을 어떤 순서로 풀어도 같은 중앙 신전으로 돌아온다. |
| E · 시간 | 무음 상태에서 전조만으로 침수와 시계판을 통과한다. |
| F · 수직 이동 | 하층 착지·지름길·공중 대시로 등반 실패를 수습한다. |
| G · 결말 | 세 조합을 통과하고 백야에서 첫밤으로 이어지는 결투와 엔딩을 본다. |
| H · 완주 검증 | 전체 여정과 새 회차, 보스 연습을 검증하고 성장 비용과 난도를 조정한다. |

### 슬라이스와 선행 작업

앞 장의 마지막 전투에서 다음 입구와 도입까지 연결한다. 다음 장 첫 작업은 그 입구에서 출발한다. 설원의 전환·공명 유적과 완주 뒤의 새 회차·연습전은 각각 독립적으로 진행할 수 있다.

| 단계 | 구현 결과 | 선행 |
|---|---|---|
| A1 | [#71 기존 바람마루 저장을 에피소드 진행 기록으로 옮기기](https://github.com/SaehwanPark/eotbit/issues/71) | 없음 |
| A2 | [#72 점프 없이 바람마루 두 보스까지 걷기](https://github.com/SaehwanPark/eotbit/issues/72) | #71 |
| A3 | [#73 저녁 종과 함께 첫 장을 열고 건너뛰기](https://github.com/SaehwanPark/eotbit/issues/73) | #72 |
| A4 | [#74 그늘바람 격파 후 검은돌가 입구에서 이어하기](https://github.com/SaehwanPark/eotbit/issues/74) | #72, #73 |
| A5 | [#75 비석으로 두 장을 왕복해 메아리 회수하기](https://github.com/SaehwanPark/eotbit/issues/75) | #74 |
| B1 | [#76 검은돌가 비탈에서 상하층 사수와 싸우기](https://github.com/SaehwanPark/eotbit/issues/76) | #75 |
| B2 | [#77 물길지기의 파도를 넘어 중간 비석 열기](https://github.com/SaehwanPark/eotbit/issues/77) | #76 |
| B3 | [#78 잔물결의 귀환탄을 받아치고 폐광으로 출발하기](https://github.com/SaehwanPark/eotbit/issues/78) | #77 |
| B4 | [#79 두 장 연속 플레이로 성장 비용과 전투 난도 맞추기](https://github.com/SaehwanPark/eotbit/issues/79) | #78 |
| C1 | [#80 검 색을 바꿔 폐광의 길과 등불 찾기](https://github.com/SaehwanPark/eotbit/issues/80) | #79 |
| C2 | [#81 쇠뿔의 돌진을 어둠 속에서 쳐내기](https://github.com/SaehwanPark/eotbit/issues/81) | #80 |
| C3 | [#82 불돌의 균열 사이에서 반격하고 설원 열기](https://github.com/SaehwanPark/eotbit/issues/82) | #81 |
| D1 | [#83 설원 중앙에서 반사의 유적 봉인 풀기](https://github.com/SaehwanPark/eotbit/issues/83) | #82 |
| D2 | [#84 전환의 유적에서 극성 다리 건너기](https://github.com/SaehwanPark/eotbit/issues/84) | #83 |
| D3 | [#85 공명의 유적에서 벽화 순서로 비석 밝히기](https://github.com/SaehwanPark/eotbit/issues/85) | #83 |
| D4 | [#86 세 봉인을 모아 서리종과 신전 문 열기](https://github.com/SaehwanPark/eotbit/issues/86) | #84, #85 |
| D5 | [#87 흰서리의 분신을 가려내고 왕도 열기](https://github.com/SaehwanPark/eotbit/issues/87) | #86 |
| E1 | [#88 소리 없이 왕도의 침수 다리 건너기](https://github.com/SaehwanPark/eotbit/issues/88) | #87 |
| E2 | [#89 마지막 근위대의 돌격을 피해 시계탑 멈추기](https://github.com/SaehwanPark/eotbit/issues/89) | #88 |
| E3 | [#90 금관왕의 시계판에서 끊긴 박자 넘기기](https://github.com/SaehwanPark/eotbit/issues/90) | #89 |
| F1 | [#91 하늘의 묘지에서 공중 대시로 추락 수습하기](https://github.com/SaehwanPark/eotbit/issues/91) | #90 |
| F2 | [#92 상승 기류를 타고 부러진 날개를 꺾어 지름길 열기](https://github.com/SaehwanPark/eotbit/issues/92) | #91 |
| F3 | [#93 극성 발판을 올라 저녁별과 부유석 결투하기](https://github.com/SaehwanPark/eotbit/issues/93) | #92 |
| G1 | [#94 어두운 초원과 가라앉는 비탈을 지나기](https://github.com/SaehwanPark/eotbit/issues/94) | #93 |
| G2 | [#95 세 번째 틈을 올라 쌍성의 관문 통과하기](https://github.com/SaehwanPark/eotbit/issues/95) | #94 |
| G3 | [#96 백야를 격파하고 해가 지는 순간 저장하기](https://github.com/SaehwanPark/eotbit/issues/96) | #95 |
| G4 | [#97 첫밤과 평지에서 결투하고 직접 재도전하기](https://github.com/SaehwanPark/eotbit/issues/97) | #96 |
| G5 | [#98 바람마루의 아침으로 돌아와 엔딩 보기](https://github.com/SaehwanPark/eotbit/issues/98) | #97 |
| H1 | [#99 에피소드 완주 후 새 회차 시작하기](https://github.com/SaehwanPark/eotbit/issues/99) | #98 |
| H2 | [#100 완주한 보스전에 개별 재도전하기](https://github.com/SaehwanPark/eotbit/issues/100) | #98 |
| H3 | [#101 일곱 장 연속 완주로 성장과 난도 조정하기](https://github.com/SaehwanPark/eotbit/issues/101) | #99, #100 |

### 각 장의 완료 기준

일반 시각·음향 작업에서는 아래 개발 계획과 과거 측정 기록에 앞서 [표준 플레이](contributing/engineering.md#표준-플레이)와 [그래픽 평가 기준](19-graphics-roadmap.md#평가와-종료)을 적용한다. 1280×720, DPR 1, 기본 화질 `high`에서 변경한 기능과 시각·음향 품질만 확인한다. 통과한 조건은 재사용하고, 성능 수치는 점수·차단·재측정·되돌림에 쓰지 않는다.

- 장의 진행을 변경하면 Playwright로 해당 진입·실패·복귀·격파·다음 입구를 확인한다. 시드 2026 본선과 시드 4 곁길에서 장 시작, 사망, 재접속, 보상 전후를 남긴다. 실패 시 틱 입력과 캡처를 같은 조건에서 재생한다.
- 생성 변경은 시드 0~999에서 필수 경로, 관문 우회, 일반 아레나의 색별 3배수, 안전 복귀와 장별 저장 복원을 검사한다. 장식과 적의 난수열을 분리하고 실패한 최소 시드를 기록한다.
- 첫 구간에서 장의 대표 풍경과 안전한 연습을 구현한다. 장 보스 작업까지 도입 문구·고유 보상·진행곡과 보스전곡 및 승리곡·무음 전조를 갖춘다. [애셋 출처와 이용 조건](../CREDITS.md)을 갱신하고 화면 구도와 전조·효과음의 구별을 검토한다.
- B4와 H3에서 장별 소요 시간, 피격·사망 원인, 재시도, 레벨·강화를 비교한다. 같은 숙련도와 권장 성장에서 앞 장보다 쉬워진 구간은 적 배치와 동시 판단 수부터 조정한다. 4장 퍼즐과 6장 추락 부담을 전투 난도와 나눠 기록하고 7장 전투가 가장 어려운지 확인한다. 목표는 초회 약 4~6시간이다. AI 최단 경로와 사람의 초회 체감은 구분한다.

---

## 1. 프로젝트 폴더 구조 및 레이어 방어

단방향 의존성(`app` → `shell` / `simulation` → `domain`)을 물리적으로 강제합니다.

```text
src/
├── domain/                 # [Layer 1] Pure ADT & 순수 함수 (Three.js/DOM 금지)
│   ├── shared/             # brands.ts, assertNever.ts, prng.ts
│   ├── combat/             # polarity.ts, playerFsm.ts, defenseResolver.ts, releaseRules.ts, events.ts
│   ├── progression/        # comboTracker.ts, stats.ts, equipment.ts, saveSchema.ts
│   ├── world/              # stageGraph.ts, terrainMath.ts, squadSpawner.ts
│   └── boss/               # monolithGuardian.ts, eclipseKnight.ts
├── simulation/             # [Layer 2] 60Hz 고정 틱 & Zero-GC 핫패스
│   ├── fixedLoop.ts        # FIXED_DT = 1/60, 50ms 클램프
│   ├── inputBuffer.ts      # 160ms 우선순위 입력 버퍼
│   ├── eventSink.ts        # 재사용 CombatEvent 큐
│   ├── projectilePool.ts   # SoA(Float32Array) 백/흑/유도탄 풀
│   ├── beamRegistry.ts     # 활성 빔 선분 관리
│   ├── collisionSweep.ts   # 선분-구체, 부채꼴, 캡슐 충돌 판정
│   ├── enemyRuntime.ts     # 적 위치·속도·리시(Leash)·무방비 버퍼
│   └── worldRuntime.ts     # 1틱 시뮬레이션 오케스트레이션
├── shell/                  # [Layer 3] Three.js 렌더링·오디오·UI
│   ├── engine/             # renderer.ts(Bloom), cameraRig.ts, inputAdapter.ts
│   ├── visuals/            # terrainBuilder.ts, projectileRenderer.ts, saberTrail.ts, telegraphFx.ts, shaders/
│   ├── audio/              # soundDirector.ts (CombatEvent 구독)
│   └── ui/                 # hud.ts, checkpointMenu.ts
├── app/
│   └── main.ts             # Composition Root
└── tests/domain/           # Vitest 순수 도메인·퍼즈 테스트
```

* **ESLint 경계 방어:** `no-restricted-imports` 규칙으로 `src/domain/**` 내부에서 `three`, `postprocessing`, `@shell/*`, `@sim/*`를 import할 경우 즉시 린트 에러가 발생하도록 설정합니다.

---

## 2. 추천 경량 스택 및 `tsconfig.json`

### 2.1 경량 기술 스택
| 영역 | 도구 | 활용 목적 |
|---|---|---|
| **빌드 / 3D** | `vite`, `three` | 빠른 HMR, `.glsl?raw` 로드, 바닐라 Three.js 직접 제어 |
| **후처리 / 노이즈** | `postprocessing` (pmndrs), `simplex-noise` | 고성능 Selective Bloom, 커스텀 PRNG 주입 가능 노이즈 |
| **검증 / 오디오** | `zod`, `howler` | 세이브 스키마 검증(핫패스 밖), 다중 탄막 효과음 폴리포니 |
| **UI / 디버그** | `preact` (또는 바닐라 DOM), `tweakpane`, `stats-gl` | 초경량 HUD 오버레이, 실시간 밸런스 튜닝 및 GPU/DrawCall 계측 |
| **테스트** | `vitest`, `eslint` | WebGL 무의존 전투 공식·시드 불변성 자동 검증 |

### 2.2 엄격한 `tsconfig.json` 핵심 옵션
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "verbatimModuleSyntax": true,
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "noPropertyAccessFromIndexSignature": true
  }
}
```

---

## 3. 1스테이지 버티컬 슬라이스 8주 로드맵

아래 표는 계획입니다. 주차는 작업 순서를 나타내며 PR이나 버전 증가 단위와 일치할 필요는 없습니다. 검증한 설치·실행 명령은 [README](../README.md#개발-및-검증-환경)에 있습니다.

| 주차 | 마일스톤 | 핵심 구현 항목 | 완료 기준 (DoD) |
|---|---|---|---|
| **1주** | **도메인 코어 구축** | Vite/TS/ESLint/Vitest 세팅, `domain/combat`·`progression` ADT, `mulberry32` PRNG | WebGL 없이 Vitest로 전투 판정·3콤보 시나리오 100% 통과 |
| **1주 후반** | **AI 테스트 플레이 환경 구현** | 로컬 MCP 서버, 헤드리스 Chrome 또는 Chromium, 고정 틱으로 움직이는 최소 장면 | AI가 직접 실행·입력·관찰·초기화하고 같은 이동을 재현한 뒤 종료 |
| **2주 초** | **테스트 플레이 스킬 추가** | 환경 구현 완료 후 실제 MCP 도구로 플레이 진행 및 버그 재현 스킬 작성 | 새 세션에서 스킬만 따라 이동 시나리오를 실행하고 실패 기록으로 원인 장면을 재현 |
| **2주** | **그레이박스 조작감** | 기존 고정 틱에 `inputBuffer` 연결, 평지 룸, 하이앵글 표적 고정 카메라, 스텝/약공격/적중 직후 전환, `tweakpane` | AI가 이동·회피 후 약공격을 적중시키고 적중 직후 전환으로 후딜을 취소한 기록 확보 |
| **3주** | **탄막 풀링·방어·해방** | SoA `ProjectilePool`, 백/흑 `InstancedMesh`, 빔 충돌, 흡수·완벽 흡수 오라·쳐내기, `E`/`F` 해방 | 투사체 300발 동시 활성과 흡수·해방 판정 유지 |
| **4주** | **절차적 바람마루·스포너** | 시드 고정 DAG, `getTerrainHeight(x, z)`, 64m 타일 메시, 3배수 불변 스포너, 잡졸 3종·엘리트 AI | 1,000개 시드 퍼즈 테스트에서 일반 필드 아레나의 색별 3배수 불변 통과 |
| **5주** | **중보스·성장 루프** | ‘선돌지기’ 2단계, 비석 3곳, 메아리 드롭/회수, 5대 스탯 레벨업, 첫 빛씨, `zod` 세이브 | 입구→3콤보 파밍→중보스 격파→중간 비석 휴식 완주 가능 |
| **6주** | **최종보스 ‘그늘바람’** | 1·2단계 패턴(3연 검기, 드론 트리오, 쌍극 링, 십자 빔, 2단 돌격), 갈래빛·그늘바람의 빛씨 | 1스테이지 전체(15~20분 분량) 시작~엔딩 완주 가능 |
| **7주** | **쉐이더·Bloom·오디오** | Selective Bloom, 빛칼 트레일, 빔 확장 쉐이더, 황금빛 돌격 링, 히트스톱(40ms), `soundDirector` | 밝은 곳과 그늘에서 전조 시작 후 0.2초 내 캡처로 AI가 속성·전조를 구별 |
| **8주** | **통합·밸런싱** | 레벨 곡선·기력 튜닝, AI 완주 기록과 전투 화면·음향 확인 | 배포 가능한 웹 버티컬 슬라이스 빌드 완성 |

### 구현 이슈

- [x] [바람마루 우리말 표기](https://github.com/SaehwanPark/eotbit/pull/43) — [화면 용어](01_project-proposal-gdd.md#화면-용어)를 기준으로 길 안내, 두 보스, 비석, 도움말과 결말을 맞췄다.

이슈마다 확인할 결과와 구현 순서, 선행 작업, 완료 기준을 기록한다. 각 링크에서 현재 진행 상황과 병합된 PR을 확인할 수 있다.

[0.12.0 바람마루 개편](https://github.com/SaehwanPark/eotbit/pull/41)은 아래 세 묶음으로 검증했다. [바람마루 개편 검증 기록](08-highland-validation.md)에서 조작 경계와 두 경로의 시간, 저장 호환 결과를 확인할 수 있다.

- [x] #32~#35 돌격 쳐내기와 방향 대시, 점프·지면파, 게이지 비례 해방
- [x] #36~#38 보행 적과 밀치기, 낙사·복귀, 시드별 필수 경로
- [x] #39~#40 상승 기류·뜬돌길과 선택형 울림길

바람마루는 버전 0.10.0에서 두 보스와 엔딩까지 이어진다. [바람마루 검증 기록](06_highland-validation.md)에 빠른 경로와 탐색 경로의 차이, Chrome 실측, 새 설치에서 웹 빌드를 확인하는 방법을 정리했다. 두 번째 스테이지는 해금 상태까지만 저장한다.

| 주차 | GitHub 이슈 |
|---|---|
| 1주 | [#1 전투·처치 콤보 판정](https://github.com/SaehwanPark/eotbit/issues/1) |
| 1주 후반~2주 초 | [#2 로컬 AI 플레이 환경과 재현 스킬](https://github.com/SaehwanPark/eotbit/issues/2) |
| 2주 | [#3 표적 고정·회피·약공격·적중 직후 전환](https://github.com/SaehwanPark/eotbit/issues/3) |
| 3주 | [#4 탄막·빔·돌격 방어](https://github.com/SaehwanPark/eotbit/issues/4) → [#5 두 해방과 처치 보상](https://github.com/SaehwanPark/eotbit/issues/5) |
| 4주 | [#6 바람마루 생성과 트리오 전투](https://github.com/SaehwanPark/eotbit/issues/6) |
| 5주 | [#7 비석·성장·메아리·복원](https://github.com/SaehwanPark/eotbit/issues/7) → [#8 선돌지기와 첫 빛씨](https://github.com/SaehwanPark/eotbit/issues/8) |
| 6주 | [#9 그늘바람과 스테이지 완주](https://github.com/SaehwanPark/eotbit/issues/9) |
| 7주 | [#10 전조·시인성·사운드](https://github.com/SaehwanPark/eotbit/issues/10) |
| 8주 | [#11 성능·밸런스·웹 빌드](https://github.com/SaehwanPark/eotbit/issues/11) |

0.11.0에서는 [조작감 개선 PR](https://github.com/SaehwanPark/eotbit/pull/31)에 시점 복귀(#23), 걷기·질주·대시(#24~#26), 적중·피격·사망(#27~#29), 빔 흡수(#30)를 반영했다. [조작감 검증 기록](07-control-validation.md)에 재생 조건과 판정 경계를 정리했다.

### 바람마루 등반 개편

[GDD 4.4절](01_project-proposal-gdd.md#44-바람마루-등반-개편안)의 나선형 경로를 먼저 한 벌 직접 만든다. 1~2단계에서 다리 위아래와 두 관문을 연결하고, 3~5단계에서 같은 장소의 공략법과 재도전 비용을 비교한다. 선행 이슈가 끝난 작업은 같은 경로에서 독립적으로 검증할 수 있다.

| 단계 | GitHub 이슈와 확인할 결과 | 선행 이슈 |
|---|---|---|
| 1 · 완료 | [#45 다리 아래를 통과하고 추락 중 처음 닿는 하층에 착지하기](https://github.com/SaehwanPark/eotbit/issues/45) | 없음 |
| 2 · 완료 | [#46 산허리의 선돌지기를 지나 정상의 그늘바람까지 오르는 고정 경로 만들기](https://github.com/SaehwanPark/eotbit/issues/46) | #45 |
| 3 · 완료 | [#47 벼랑에서 돌진을 막거나 흘려 적을 떨어뜨리기](https://github.com/SaehwanPark/eotbit/issues/47) | #46 |
| 4 · 완료 | [#48 다층 유적에서 엄폐하고 열린 사선으로 반격하기](https://github.com/SaehwanPark/eotbit/issues/48) | #46 |
| 4 · 완료 | [#49 상하층 표적을 전환하며 착지점과 절벽 경계 확인하기](https://github.com/SaehwanPark/eotbit/issues/49) | #46 |
| 4 · 완료 | [#50 고지를 점령해 하층 적에게 내려치기로 반격하기](https://github.com/SaehwanPark/eotbit/issues/50) | #48, #49 |
| 5 · 완료 | [#51 석교에서 뜬돌길까지 점프를 익히고 울림길로 우회하기](https://github.com/SaehwanPark/eotbit/issues/51) | #46, #49 |
| 5 · 완료 | [#52 상층에서 바람샘 지름길을 열어 재등반 시간 줄이기](https://github.com/SaehwanPark/eotbit/issues/52) | #46 |
| 6 · 완료 | [#53 검증한 등반 구간을 시드별로 연결하고 기존 저장 보존하기](https://github.com/SaehwanPark/eotbit/issues/53) | #47, #50, #51, #52 |
| 7 · 완료 | [#54 본선과 곁길로 정상까지 완주하고 등반 난도 조정하기](https://github.com/SaehwanPark/eotbit/issues/54) | #53 |

6단계에서 생성기 4의 시드 0~999로 필수 경로, 도약 여유, 층간 간섭, 색별 트리오와 관문 우회를 검사했다. [최초 교체 구간과 이전 저장 호환 기록](09-ascent-validation.md)을 참고한다.

7단계에서 [기존 두 경로](08-highland-validation.md)와 같은 시드 2026으로 로컬 Chrome에서 엔딩까지 재생했다. 발판 비중은 본선 2.4%에서 10.7%, 두 곁길 경유 5.3%에서 11.3%로 올랐다. 목표는 일반 전투 40%, 보스 20%, 발판 20%, 탐험 15%, 휴식·성장 5%다. [시간 배분과 남은 차이](09-ascent-validation.md#두-경로의-시간과-난도)에 전투 점프 집계, 하층 착지·낙사·재시도와 지름길 개방 전후를 기록했다.

### 바람마루 순찰과 전투 리듬

| 단계 | 완료한 작업 | 확인 방법 |
|---|---|---|
| 1 | [#63 역할별 순찰과 복귀](https://github.com/SaehwanPark/eotbit/issues/63) | `patrol.json`과 `field-leash.json`을 초기화 전후 재생 |
| 2 | [#64 통로 배치와 발판 보호](https://github.com/SaehwanPark/eotbit/issues/64) | `npm run test:world`로 시드 0~999의 편성, 안전 거리, 양방향 점프 검사 |
| 3 | [#65 양손검 자세와 궤적](https://github.com/SaehwanPark/eotbit/issues/65) | 혼합 탄막, 빔 흡수, 연속 베기의 전후 화면과 적중 틱 비교 |
| 4 | [#66 장면 음악과 효과음 분리](https://github.com/SaehwanPark/eotbit/issues/66) | Chrome에서 반복 경계, 전조, 전환과 재시도 확인 |
| 5 | [#67 전투 리듬 조정](https://github.com/SaehwanPark/eotbit/issues/67) | [본선과 두 곁길에서 전부 처치·통로만 통과·전부 통과 비교](10-patrol-validation.md) |

### AI 테스트 플레이 도입 순서

1. **환경부터 연결한다.** 1주차에는 평면과 이동 가능한 임시 캐릭터만 둔다. 개발 전용 MCP로 로컬 게임을 열고 시드 초기화, 키·마우스 입력, 고정 틱 진행, 화면 캡처, 상태·이벤트 조회와 종료를 지원한다. 실제 게임 입력 경로를 거치며 상태 조회는 판정 확인에 쓴다. 제어 도구는 배포 빌드에서 제외한다.
2. **재현이 되면 스킬을 만든다.** 같은 시드와 틱별 입력으로 위치·이벤트가 일치하는지 확인한다. 이후 `.agents/skills/`에 목표를 정해 관찰과 조작을 반복하는 스킬과 실패한 구간을 재생해 수정 전후를 비교하는 스킬을 추가한다. 실제 실행법과 도구 이름을 README에 적고 AGENTS.md에서 연결한다.
3. **기능이 생길 때마다 플레이 범위를 넓힌다.** 3주차에는 동색 흡수와 반대 색 피격, 4~5주차에는 동색 3연속 처치와 사망 후 메아리 회수, 6주차부터는 두 보스를 포함한 완주를 확인한다. 평소에는 변경에 관련된 구간부터 플레이한다.

사람의 체감과 AI의 관찰 결과는 구분한다. 7주차의 0.2초 캡처는 신호가 제때 나타나는지 확인하는 자료다. 실제 플레이어의 반응 속도와 조작감에 관한 피드백은 [개발 원칙](contributing/engineering.md)에 따라 비동기로 반영한다.

---

## 4. 구현 시 반드시 지켜야 할 특이점 및 함정 방지 체크리스트

1. **60Hz 핫패스 내 함수형 함정 금지:**
   * 투사체·적 업데이트 루프에서 `map/filter`, 객체 스프레드(`{ ...p }`), `new THREE.Vector3()` 호출을 엄격히 금지합니다. 행렬·벡터는 모듈 스코프의 임시 버퍼(`tempPos`, `dummyMatrix`)를 재사용합니다.
2. **가변 프레임과 고정 틱 클램프:**
   * 브라우저 탭 전환 후 복귀 시 `frameDt`가 수 초로 튀어 투사체가 벽이나 플레이어를 뚫지 않도록 `accumulator += Math.min(frameDt, 0.05)`로 상한을 걸어줍니다.
3. **초기에는 전투 검증 우선:**
   * 1~4주차에는 기본 도형과 [무료 그래픽·사운드 애셋](../.agents/skills/eotbit-assets/SKILL.md)을 활용해 거리감과 전조를 빠르게 검증합니다. 필요한 효과는 직접 제작·합성하거나 허용된 범위에서 수정합니다. 7주차에 재질과 음색을 다듬고 배포 전 [크레딧](../CREDITS.md)을 확인합니다.
4. **밸런스 상수 중앙화와 테스트 감시:**
   * 기력 소모, 쳐내기 창(0.18s), 무적 시간(0.25s), 배율 수치를 `domain/combat/constants.ts` 한 곳에 모으고, Vitest가 핵심 플레이 공식(예: 풀 기력 빔 흡수 최대 시간)을 자동 검증하도록 유지합니다.
5. **보스전 재도전 스트레스 차단:**
   * 보스 문 앞 비석 배치와 보스방 사망 시 문 바로 바깥 메아리 생성 규칙을 초기에 고정하여, 플레이어가 잡졸 구간 재주행이나 메아리 회수 실패로 이탈하지 않게 합니다.

## 검은돌가 구현 기록

[B1~B4 완료](https://github.com/SaehwanPark/eotbit/pull/104) · [연속 플레이와 보상 조정](12-coast-validation.md)

## 붉은 협곡 구현 기록

[C1~C3 완료](https://github.com/SaehwanPark/eotbit/pull/105) · `npm run play -- episode-3-2026`으로 시작해 시드 4와 각 시드의 `-side`도 검사한다. Chrome 무음 재생에서 2026 본선과 4 곁길은 쇠뿔을 4,673·5,357틱, 불돌을 14,239·16,020틱에 격파했다. 첫 검증에서는 등불 상태가 설원까지 남아 저장을 거절했다. 방문 단위 교체로 고친 뒤 네 기록을 재생해 4장 도입과 초기화 전후 일치를 확인했다. 2·3장 모두 `retry-3-2026`의 장과 시드를 바꾸어 문 앞 비석에서 출발하고, 무대응 사망 802틱 후 재접속해 428틱에 메아리 333을 회수했다.

시드 2026의 `tools/play/scenarios/mine.json`은 검 전환 뒤 43틱 해방과 163틱 복귀를 비교한다. `horn-10.json`과 `horn-11.json`은 화면 밖 41틱 경고 후 몸을 돌려 116틱에 각각 쳐내기와 일반 막기를 확인한다. `furnace-white.json`과 `furnace-black.json`은 656틱 착지, 730틱 경계선과 731틱 타격을 대조한다. 2026 본선의 3장 시작 34초를 창을 띄운 Chrome에서 재생했다. 1280×720 M3 Max에서 4,080프레임, 평균 8.33ms, 95백분위 10.0ms였다. 이 표본은 입구와 갱도를 포함한다.

## 눈먼 설원 구현 기록

[D1~D5 완료](https://github.com/SaehwanPark/eotbit/pull/106) · 입구에서 북쪽으로 나가면 종루, 서쪽은 반사, 동쪽은 전환, 입구 남쪽은 공명이다. 푼 봉인만 장별로 저장한다. 반사 입구의 손잡이와 공명 오답은 해당 방의 미완료 입력만 지운다. 전환 다리에서 지지를 잃으면 고정석으로 복귀하며 최대 체력의 15%를 잃고 최소 1을 남긴다. 두 봉인에서 서리종을 꺾으면 중간 비석이 열리고 세 번째 봉인까지 있어야 신전 쪽으로 지나간다.

- `npm run play -- snow-1`부터 `snow-6`까지 시드 2026의 설원 입구, 강화 +4, 게이지 0에서 시작한다. 반사·전환·공명의 여섯 순열에 손잡이 초기화와 공명 오답을 넣고 짝수 경로에서는 다리 위에서 Shift로 지지를 잃는다. 두 봉인과 서리종 격파 상태에서 닫힌 문까지 전진한 뒤 세 번째 방을 풀고 재접속한다. 각 경로에서 중보스 처치는 한 번이다.
- `npm run play -- tools/play/scenarios/reflection.json`은 시드 2026의 흰서리전 61틱에 거울과 세 문양을 비교한다. 정면 분신을 쳐서 176틱에 일반 처치가 없음을, 511틱에 다시 두 분신과 본체가 보임을 확인한다. `retry-4-2026`과 `retry-4-4`는 809틱 사망 후 재접속 440틱에 메아리 333을 회수한다.
- `episode-4-2026`과 `episode-4-4-side`의 4장에서는 각 6,413·7,405틱에 서리종, 25,985·26,281틱에 흰서리를 격파하고 잠긴 왕도 도입에 진입했다. 두 시드의 반대 경로도 확인했다. 본선 2026의 첫 45초는 1280×720 Chrome, M3 Max에서 5,401프레임, 평균 8.33ms, 95백분위 10.1ms였다. 방별 1~3분은 사람의 첫 풀이를 위한 목표로 남긴다.

## 잠긴 왕도 구현 기록

[E1~E3 완료](https://github.com/SaehwanPark/eotbit/pull/107) · 첫 다리 앞에서 적 없이 관찰한다. 각 전장과 다리는 진입 후 60틱을 예고하고 그다음부터 240틱 주기를 센다. 0~59에는 왼쪽, 120~179에는 오른쪽이 잠긴다. 무음에서도 지붕과 바닥의 균열과 여섯 눈금으로 남은 한 박을 읽는다.

- `npm run play -- palace-2026`과 `palace-4`는 근위대 전투에서 시작한다. Q로 톱니를 고정하고 재접속 후 침수 경계의 양쪽 틱과 두 구간 횡단을 확인한다. 다시 접속해 서쪽 다리를 걸어서 시계탑까지 간다. 입구 경계가 막던 시드 2026의 원본은 1,081틱의 x가 −12.08에서 −85로 바뀌고 5,053틱에 중간 비석에 도착했다. W를 누른 채 재접속할 때 새 문서가 첫 W를 자동 반복으로 받던 재생 도구도 수정했다. 두 실패 기록 모두 같은 입력으로 5,242틱에 도달했다.
- `npm run test:focus`는 음소거한 Chrome에서 첫 예고 145틱에 Esc로 일시 정지해 510ms 뒤에도 나이 −38틱과 위치가 같은지 검사했다. 재개 후 183틱에 왼쪽이 잠겼다. `capital.test.ts`는 24·30·60·120·144fps로 전달한 프레임 시간에서 매 틱 양쪽 지지와 중앙 고정석을 검사한다. `clock-gap.json`은 금관왕 후반에 180틱의 마지막 오른쪽 예고와 181틱의 종 없는 침수를 확인한다.
- 시드 4 본선의 이전 입력은 금관왕전 23,011틱까지 다섯 번 사망했다. 같은 초기 상태에서 전조가 나오면 중앙을 향하고 바늘은 뛰어넘도록 AI를 바꿨다. 네 경로 모두 왕도에서 사망 없이 다음 입구에 도착했다. 2026 본선과 4 곁길의 근위대는 4,401·5,252틱, 금관왕은 13,271·13,717틱에 처치했다. `retry-5-2026`과 `retry-5-4`는 802틱 사망 뒤 새로고침하고 428틱에 333을 되찾았다. M3 Max 1280×720 Chrome에서 2026 본선의 왕도 시작 32초는 평균 8.34ms, 95백분위 10.1ms였다.

### [F1~F3 완료 · 하늘의 묘지](https://github.com/SaehwanPark/eotbit/pull/108)

- `npm run play -- rescue-2026`은 가만히 점프한 뒤 방향과 V로 6틱 동안 3m를 이동하고 다시 눌러도 한 번만 적용돼 첫 이동석에 착지한다. `sky.test.ts`에서 비석 충돌, 전 장의 대시 금지, 실제 이동석과 발의 480틱 위치, 제자리 재충전과 별빛씨의 1.15배 피해를 확인한다.
- `stair-2026`은 끝에서 두 번째 돌을 놓쳐 46틱에 3.2m 아래에 착지하고, 1,634틱까지 푸른 기류로 올라 계단 끝에 닿았다. 26.47초 동안 메아리 손실이나 강제 복귀는 없었다. 최초 46틱 캡처에서 머리 위 석판이 캐릭터를 가려 하층에서 상판을 치우고 나침반을 기류로 돌린 뒤 원본을 다시 재생했다.
- `sky-2026`과 `sky-4`의 입구 → 부러진 날개 → 중간 비석 옆 개방 지점은 각각 6,577틱과 6,538틱, 재접속 뒤 같은 곳까지 두 시드 모두 277틱이었다. 순수 이동만 비교하면 승강로 탑승은 180틱이다. `summit-2026`에서는 680틱 대기 후 제자리 도약을 한 번 놓치고 다시 뛰어 체력 손실 없이 1,163틱에 상층을 확인했다.
- Chrome에서 `episode-6-2026`, `episode-6-4`와 두 곁길을 각각 두 번 재생했다. 2026 본선에서 날개와 저녁별 처치는 6,433·22,832틱, 4 곁길에서 7,302·22,350틱이었다. `retry-6-2026`과 `retry-6-4`는 1,294틱 사망, 재접속 920틱에 333 회수. 1280×720 Chrome, M3 Max에서 본선 시작 30초의 3,601프레임 평균은 8.33ms, 95백분위는 10.1ms였다. 시드 0~999에서 각 도약의 거리·발판 지지·하층 바람샘·관문·비석을 검사했다.

### [G1~G5 완료 · 엇빛의 틈](https://github.com/SaehwanPark/eotbit/pull/109)

- `npm run play -- rift-2026`과 `rift-4`는 어두운 초원과 침수 비탈, 거울 둘과 기류를 지나 쌍성 격파 후 중간 비석까지 각각 11,035틱과 11,981틱이었다. 구역이 바뀌면 이전 탄·빔과 해방을 지운다. 경계에서 근접 해방이 이전 빛을 다시 켜던 문제를 고쳤다. `npm run test:episode`로 장별 시드 0~999의 길과 봉인·복귀를 검사했다.
- `sunset-2026`은 일몰의 문에서 333을 들고 출발한다. 약공격을 6틱마다 시도한 원본에서는 1,817틱에 쓰러졌다. 8틱 간격으로 바꾼 뒤 7,043틱에 백야를 꺾고 7,181틱에 재접속했다. `sunset-4`는 승리곡이 끊기고 손이 올라온 7,336틱에 다시 열었다. 두 경우 모두 첫밤에게 1,256틱에 쓰러져 다시 접속한 뒤 491틱까지 333을 회수하고 백야 없이 재진입했다.
- `rift.test.ts`는 일몰 저장과 중복 격파, 게이지 0에서의 반복 공급, 색 순서 둘과 E·F 조합 넷, 비행 중 전환과 새벽빛씨의 단일 보상을 확인한다. `morning-4`에서 첫밤 격파 후 333 → 56,333, 1처치·1완주였다. 마지막 문장과 END, Enter와 새로고침, Q 복귀와 C 재열람 뒤에도 같았다.
- Chrome에서 시드 2026과 4의 본선·곁길 네 경로를 각각 두 번 완주했다. 2026 본선의 쌍성·백야·첫밤은 6,074·31,464·48,399틱, 4 곁길은 7,844·30,974·35,128틱이었다. M3 Max, 1280×720 Chrome에서 2026 본선 7장 시작 30초는 3,600프레임 평균 8.34ms, 95백분위 10.0ms였다.

### [H1~H2 완료 · 회차와 연습](https://github.com/SaehwanPark/eotbit/pull/110)

- `npm run play -- return-2026`과 `return-4`는 1완주·258처치, 울림 333, 회복 충전 8, 검은돌가 메아리 456, 별·새벽빛씨 장착 상태에서 일몰의 문 비석을 연다. R → Enter → Q로 취소해 진행을 유지하고 Enter 두 번으로 확정한다. 같은 시드의 평원에서 입구만 활성화되며, 흰칼로 새벽빛씨를 옮기고 다시 접속해 확인했다.
- `practice-2026`은 Q → H로 고른 15개 결투에서 모두 본편으로 돌아간다. 선돌지기 승리, 그늘바람 도중 새로고침, 첫밤 패배와 나머지 결투의 Q 중단 후 전체 저장값을 비교했다. `practice-4`는 첫밤 패배 뒤 R로 다시 싸워 12,489틱에 이기고 별도 백야전은 5,572틱에 이긴다. 남은 충전이 각각 7·4였지만 돌아오면 모두 8이었다.
- 복귀 첫 틱에 지면이 렌즈를 가리던 문제를 발견해 초기 시점을 비석 높이에 맞췄다. 두 원본 입력을 다시 재생해 캐릭터와 비석이 첫 틱부터 보이고 선택창에 15개 항목이 모두 들어오는지 확인했다. `npm run test:build`는 배포본의 실제 문서 전환, 첫밤 중도 종료와 새 회차 취소 전후의 저장 문자열 일치, 확정 후 새 평원을 검사한다.

### [H3 완료 · 일곱 장 연속 완주](https://github.com/SaehwanPark/eotbit/pull/111)

- `npm run play -- new-run-2026`과 `new-run-4`에 각각 `-side`를 붙인 경우까지 네 경로를 두 번씩 재생했다. 코어 없이 15개 결투를 끝내고 새 회차의 서문과 첫 비석에서 레벨 70, 검 +10, 시드와 자원 계승을 확인했다. 시드 0~999의 장별 경로·저장·기본 수입과 확정 결정은 `npm run test:episode`로 확인한다.
- `npm run play -- tools/play/scenarios/sigil-retry.json`으로 3,521틱 첫밤 보급탄 사망을 재현했다. 새 문양을 끄면 보급탄을 30틱 쉬게 하고 표적 고정 시 광륜이 잘리지 않게 했다. 같은 입력의 마지막 3,523틱에 체력 1과 울림 7,800이 남았다.
- [조정 전후 재현 기록](13-episode-validation.md)에 장별 시간·강화·피해·사망과 복귀·프레임을 정리했다. 7장의 보스전은 210~234초로 가장 길고 누적 전투 피해도 가장 컸다. 설원 풀이와 하늘의 묘지 추락은 따로 쟀다. 사람의 첫 완주 시간 4~6시간은 미확인이다.
