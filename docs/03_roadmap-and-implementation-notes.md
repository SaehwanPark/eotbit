# 개발 로드맵, 프로젝트 구성 및 구현 특이점 가이드

> **목표:** 5스테이지 전체 틀을 한 번에 벌리지 않고, **8주 안에 1스테이지(‘바람의 고원’) 버티컬 슬라이스를 완성**하여 핵심 전투 손맛, 60fps 성능, 3콤보 성장 루프를 검증합니다.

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
│   ├── enemyRuntime.ts     # 적 위치·속도·리시(Leash)·그로기 버퍼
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

아래 표는 계획입니다. 주차는 작업 순서를 나타내며 PR이나 버전 증가 단위와 일치할 필요는 없습니다. 첫 설정 시 실제로 검증한 설치·실행 명령을 README에 추가합니다.

| 주차 | 마일스톤 | 핵심 구현 항목 | 완료 기준 (DoD) |
|---|---|---|---|
| **1주** | **도메인 코어 구축** | Vite/TS/ESLint/Vitest 세팅, `domain/combat`·`progression` ADT, `mulberry32` PRNG | WebGL 없이 Vitest로 전투 판정·3콤보 시나리오 100% 통과 |
| **2주** | **그레이박스 조작감** | `fixedLoop`, `inputBuffer`, 평지 룸, 하이앵글 록온 카메라, 스텝/약공격/리듬 전환, `tweakpane` | 아트 없이도 이동·회피·리듬 전환 캔슬이 쾌적하게 체감됨 |
| **3주** | **탄막 풀링·방어·해방** | SoA `ProjectilePool`, 백/흑 `InstancedMesh`, 빔 충돌, 흡수·퍼펙트 오라·패링, `E`/`F` 해방 | 투사체 300발 동시 활성 시 60fps 유지 및 GC 스파이크 0 |
| **4주** | **절차적 고원·스포너** | 시드 고정 DAG, `getTerrainHeight(x, z)`, 64m 타일 메시, 3배수 불변 스포너, 잡졸 3종·엘리트 AI | 1,000개 시드 퍼즈 테스트에서 일반 필드 아레나의 색별 3배수 불변 통과 |
| **5주** | **중보스·성장 루프** | ‘모노리스 파수꾼’ 2페이즈, 공명 비석 3곳, 잔향 드롭/회수, 5대 스탯 레벨업, 첫 듀얼 코어, `zod` 세이브 | 입구→3콤보 파밍→중보스 격파→중간 비석 휴식 완주 가능 |
| **6주** | **최종보스 ‘에클립스’** | 1·2페이즈 패턴(3연 검기, 드론 트리오, 쌍극 링, 십자 빔, 2단 돌격), 분할 방출 칩·잔심 코어 | 1스테이지 전체(15~20분 분량) 시작~엔딩 완주 가능 |
| **7주** | **쉐이더·Bloom·오디오** | Selective Bloom, 광선검 트레일, 빔 확장 쉐이더, 황금빛 돌격 링, 히트스톱(40ms), `soundDirector` | 밝은/어두운 야외 배경에서 0.2초 내 속성·전조 직관적 식별 |
| **8주** | **프로파일링·밸런싱** | 10분 연속 전투 메모리·GC·드로우콜(100 이하) 점검, 레벨 곡선·스태미나 튜닝, 외부 테스트 | 배포 가능한 웹 버티컬 슬라이스 빌드 완성 |

---

## 4. 구현 시 반드시 지켜야 할 특이점 및 함정 방지 체크리스트

1. **60Hz 핫패스 내 함수형 함정 금지:**
   * 투사체·적 업데이트 루프에서 `map/filter`, 객체 스프레드(`{ ...p }`), `new THREE.Vector3()` 호출을 엄격히 금지합니다. 행렬·벡터는 모듈 스코프의 임시 버퍼(`tempPos`, `dummyMatrix`)를 재사용합니다.
2. **가변 프레임과 고정 틱 클램프:**
   * 브라우저 탭 전환 후 복귀 시 `frameDt`가 수 초로 튀어 투사체가 벽이나 플레이어를 뚫지 않도록 `accumulator += Math.min(frameDt, 0.05)`로 상한을 걸어줍니다.
3. **초기에는 전투 검증 우선:**
   * 1~4주차에는 기본 도형과 [무료 그래픽·사운드 애셋](../.agents/skills/eotbit-assets/SKILL.md)을 활용해 거리감과 전조를 빠르게 검증합니다. 필요한 효과는 직접 제작·합성하거나 허용된 범위에서 수정합니다. 7주차에 재질과 음색을 다듬고 배포 전 [크레딧](../CREDITS.md)을 확인합니다.
4. **밸런스 상수 중앙화와 테스트 감시:**
   * 스태미나 소모, 패링 창(0.18s), 무적 시간(0.25s), 배율 수치를 `domain/combat/constants.ts` 한 곳에 모으고, Vitest가 핵심 플레이 공식(예: 풀 스태미나 빔 흡수 최대 시간)을 자동 검증하도록 유지합니다.
5. **보스전 재도전 스트레스 차단:**
   * 보스 문 앞 비석 배치와 보스방 사망 시 문 바로 바깥 잔향 생성 규칙을 초기에 고정하여, 플레이어가 잡졸 구간 재주행이나 잔향 회수 실패로 이탈하지 않게 합니다.
