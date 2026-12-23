# 개발 로드맵, 프로젝트 구성 및 구현 특이점 가이드

> **목표:** 5스테이지 전체 틀을 한 번에 벌리지 않고, **8주 안에 1스테이지(‘바람마루’) 버티컬 슬라이스를 완성**하여 핵심 전투 손맛, 60fps 성능, 3콤보 성장 루프를 검증합니다.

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
| **3주** | **탄막 풀링·방어·해방** | SoA `ProjectilePool`, 백/흑 `InstancedMesh`, 빔 충돌, 흡수·완벽 흡수 오라·쳐내기, `E`/`F` 해방 | 투사체 300발 동시 활성 시 60fps 유지 및 GC 스파이크 0 |
| **4주** | **절차적 바람마루·스포너** | 시드 고정 DAG, `getTerrainHeight(x, z)`, 64m 타일 메시, 3배수 불변 스포너, 잡졸 3종·엘리트 AI | 1,000개 시드 퍼즈 테스트에서 일반 필드 아레나의 색별 3배수 불변 통과 |
| **5주** | **중보스·성장 루프** | ‘선돌지기’ 2단계, 비석 3곳, 메아리 드롭/회수, 5대 스탯 레벨업, 첫 빛씨, `zod` 세이브 | 입구→3콤보 파밍→중보스 격파→중간 비석 휴식 완주 가능 |
| **6주** | **최종보스 ‘그늘바람’** | 1·2단계 패턴(3연 검기, 드론 트리오, 쌍극 링, 십자 빔, 2단 돌격), 갈래빛·그늘바람의 빛씨 | 1스테이지 전체(15~20분 분량) 시작~엔딩 완주 가능 |
| **7주** | **쉐이더·Bloom·오디오** | Selective Bloom, 빛칼 트레일, 빔 확장 쉐이더, 황금빛 돌격 링, 히트스톱(40ms), `soundDirector` | 밝은 곳과 그늘에서 전조 시작 후 0.2초 내 캡처로 AI가 속성·전조를 구별 |
| **8주** | **프로파일링·밸런싱** | 10분 연속 전투 메모리·GC·드로우콜(100 이하) 점검, 레벨 곡선·기력 튜닝, AI 완주 및 회귀 확인 | 배포 가능한 웹 버티컬 슬라이스 빌드 완성 |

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
