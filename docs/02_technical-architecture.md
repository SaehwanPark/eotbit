# 기술 아키텍처 및 ADT 도메인 모델링 스케치

> **핵심 아키텍처 원칙:**  
> *“복잡한 게임 규칙은 **순수 ADT·함수형 도메인 코어**로 타입 안전하게 격리하고, 60Hz 탄막·충돌 핫패스는 **제어된 가변(SoA, Zero-GC)**으로 처리하며, Three.js는 **도메인 이벤트를 구독하는 명령형 쉘**로 분리한다.”*

---

## 1. 3계층 하이브리드 아키텍처

웹 브라우저(60Hz~144Hz 가변 주사율)에서 밀리초 단위 쳐내기(0.18s)·무적(0.25s) 판정과 수백 발의 탄막을 60fps로 유지하기 위해 코드베이스를 3개 레이어로 엄격히 분리합니다.

| 레이어 | 패러다임 | 담당 영역 | 메모리 및 의존성 규칙 |
|---|---|---|---|
| **1. Domain Core (`domain/`)** | Pure ADT, 순수 함수, Exhaustive Match | 플레이어/보스 FSM 전이, 흑/백 상성, 3콤보, 빛씨·해방 방식 규칙, 시드 기반 지형·스쿼드 수학 | **Three.js / DOM import 절대 금지.** 상태 전이 시에만 소량 할당. |
| **2. Simulation Hot-Path (`simulation/`)** | 타입 안전 + **제어된 가변 (SoA)** | `FIXED_DT = 1/60` 루프, 입력 버퍼, `ProjectilePool`(`Float32Array`), 선분·구체 충돌 스윕 | **Zero-GC.** 사전 할당 버퍼 재사용, 틱 루프 내 `new`/배열 체이닝 금지. |
| **3. Three.js Shell (`shell/`)** | 명령형 렌더링·오디오·입력 | `InstancedMesh` 행렬 동기화, 빛칼 트레일, 쉐이더, Selective Bloom, 사운드, HUD | `CombatEvent` ADT를 구독해 시각·청각 부수효과만 실행. |

---

## 2. ADT 기반 도메인 모델링 핵심 스케치

### 2.1 런타임 비용 0인 Branded Types
단위 혼동(초 vs ms, 도 vs 라디안)과 식별자 혼동을 컴파일 타임에 차단합니다.

```ts
export type Seconds = number & { readonly __brand: 'Seconds' };
export type EntityId = number & { readonly __brand: 'EntityId' };
export type Polarity = 'black' | 'white';

export function assertNever(x: never): never {
  throw new Error(`Unhandled ADT variant: ${JSON.stringify(x)}`);
}
```

### 2.2 직교(Orthogonal) 플레이어 FSM ADT
행동 상태(`PlayerAction`)와 속성 상태(`Polarity`, `switchCooldown`, `perfectAuraTimer`)를 분리해 상태 폭발을 막고, **상태에 맞지 않는 필드를 타입 수준에서 제거**합니다.

```ts
export type PlayerAction =
  | { readonly kind: 'LOCOMOTION' }
  | { readonly kind: 'GUARD'; readonly elapsed: Seconds }
  | { readonly kind: 'DODGE'; readonly elapsed: Seconds; readonly isStep: boolean }
  | {
      readonly kind: 'ATTACK';
      readonly comboStep: 1 | 2 | 3;
      readonly elapsed: Seconds;
      readonly phase: 'startup' | 'active' | 'recovery';
      readonly sinceHit: Seconds | null; // 미적중과 방금 적중한 0초를 구분
    }
  | { readonly kind: 'RELEASE_RANGED'; readonly castPolarity: Polarity; readonly elapsed: Seconds }
  | { readonly kind: 'RELEASE_MELEE'; readonly castPolarity: Polarity; readonly elapsed: Seconds }
  | { readonly kind: 'GUARD_BREAK'; readonly remaining: Seconds };

export type OverdriveChip =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'SPLIT_RELEASE'; readonly minGauge: 20; readonly costRatio: 0.5; readonly powerScale: 1.1 }
  | { readonly kind: 'OVERCHARGE'; readonly maxGauge: 150 }
  | { readonly kind: 'BACKFLOW_SHIELD' };

// 순수 로직이 Three.js/오디오 쉘로 발행하는 도메인 이벤트
export type CombatEvent =
  | { readonly type: 'POLARITY_SWITCHED'; readonly to: Polarity; readonly isRhythm: boolean }
  | { readonly type: 'PERFECT_ABSORB'; readonly pos: readonly [number, number, number] }
  | { readonly type: 'ENEMY_PARRIED'; readonly enemyId: EntityId; readonly groggy: Seconds }
  | { readonly type: 'COMBO_3_COMPLETED'; readonly polarity: Polarity; readonly healRefilled: boolean }
  | { readonly type: 'FIRE_HOMING_BARRAGE'; readonly castPolarity: Polarity; readonly preferredColor: Polarity; readonly count: number };
```

[해방 규칙](../src/domain/combat/release.ts)은 게이지 20부터 현재량과 갈래빛 장착 여부를 받아 소비량과 위력을 함께 계산한다. 발동 순간의 검 색과 위력을 탄과 참격이 보관한다. [돌격 전조](../src/simulation/charge.ts)는 발사까지 남은 시간과 충돌 반경에서 최초 접촉 틱을 예측한다. 화면 안의 링과 화면 밖 표시는 이 예측을 공유하며 방어 성공 여부는 실제 충돌 때 계산한다.

### 2.3 우선순위 입력 버퍼 (160ms)

일반 실행은 [시점 잠금](../src/shell/engine/playFocus.ts)을 얻은 뒤에만 전투를 진행한다. 포커스 상실·숨김·잠금 해제 시 누름·유지·마우스 변위와 소리를 비우고, 다음 행동 선택 전에 대기 입력을 취소한다. 비석은 잠금 없이 키보드로 선택한다. 재개 클릭은 전투에 보내지 않는다.

[보행](../src/simulation/footwork.ts)은 충돌 후 실제 변위로 위상을 진행한다. 지지하는 발의 월드 좌표를 고정하고 착지 틱에 소리와 먼지를 낸다. [관절](../src/shell/visuals/armor.ts)은 지면 기울기와 발목 위치에서 무릎을 역산한다. 몸과 적의 반동은 모델에만 적용한다.

* 셸은 누름과 유지를 구분해 전달합니다. 매 고정 틱에 유효한 입력을 즉시 처리합니다. 160ms는 대기 입력의 수명입니다.
* [이동 입력](../src/simulation/controls.ts)은 방향별 누름 간격을 비교한다. 13틱 이내 재입력은 대시, 이어지는 유지는 질주다. [비행](../src/simulation/flight.ts)은 발 높이와 바닥 높이를 분리한다. 걸어 나간 뒤 7틱의 유예와 착지 전 9틱의 예약은 점프에만 적용한다. 발판이 무너지거나 검을 바꿔 지지가 사라지면 유예를 주지 않는다.
* [발동작](../src/simulation/footwork.ts)은 실제 이동 거리로 걸음을 진행한다. 한 걸음은 기본 1.48m, 질주 2.2m다. 착지 때 무릎을 굽히는 동안에도 입력은 기존 전투 규칙대로 처리한다.
* [시점](../src/simulation/cameraFrame.ts)은 점프와 발판 구간에서 하향 각도를 강제하지 않는다. 상승 높이의 65%를 최대 1.6m까지 제외하고 매 틱 목표 높이와의 차이를 24%씩 줄인다. 다리 아래에서는 상판에 가려지지 않도록 시선을 제한한다.
* 이륙이 가능한 점프를 먼저 처리한다. 공중에서는 검 전환과 한 번의 내려치기를 검사한다. 지상 동시 입력 우선순위는 적중 직후 전환 → 회피 → 막기 → 해방 → 약공격입니다. 일반 전환은 선딜·판정 잠금과 쿨타임을 검사합니다.
* 막기 진입 시 경과 시간은 0입니다. 유지 중에는 초기화하지 않습니다. 피격 시 `elapsed <= 0.18s`이면 동색 탄·빔에는 완벽 흡수, 돌격에는 쳐내기를 적용합니다. 반대 색 탄·빔에는 저스트 보너스가 없습니다.

---

## 3. 시드 고정 절차적 야외 지형 및 3콤보 스쿼드 스포너

### 3.1 결정론적 서브 시드 분리
`mulberry32` PRNG를 사용하여 `masterSeed`와 `stageId`로부터 `graphRng`, `terrainRng`, `propRng`, `squadRng`를 독립 파생합니다. 스쿼드 난수 소비량이 달라져도 지형은 유지됩니다. 같은 생성기 버전과 설정에서 `stageId`와 `masterSeed`로 초기 배치를 재현합니다. 생성 규칙이 바뀌면 기존 시드만으로 이전 배치를 보장할 수 없습니다.

세이브에는 생성기 버전과 시드 외에도 활성 비석, 보스 격파·해금, 성장·장비, 미사용 울림과 메아리 위치·금액 등 진행 상태를 따로 기록합니다. 로드 시 스키마와 버전 호환성을 확인합니다.

바람마루는 [Journey](../src/domain/progression/journey.ts) 버전 1을 사용한다. [Campaign](../src/simulation/field/campaign.ts)이 처치·휴식·구매·회복·사망·회수 시 변경을 표시하면 고정 틱 끝에서 한 번만 [GameSave](../src/shell/storage/gameSave.ts)가 Zod로 검증하고 `localStorage`의 `eotbit.highland` 키를 갱신한다. 지형과 일반 적은 고정 시드로 다시 만든다. 결정 추첨은 시드와 누적 처치 수에 따른다. 손상·미지원 버전·다른 탭의 변경을 감지하면 원본을 보존하고 이번 탭은 메모리에서만 진행한다. 로컬 AI 플레이는 임시 브라우저의 별도 키를 쓴다.

### 3.2 노드 그래프(DAG) + 연속 높이맵 블렌딩
1. **스테이지 DAG 생성:** 입구 비석 → 전반 아레나(2~3) + 곁가지(1) → 중보스 아레나 → 중간 비석 → 후반 아레나(2~3) + 곁가지(1) → 보스 문 앞 비석 → 최종보스 아레나.
2. **기본 높이 함수 `getTerrainHeight(x, z)`:** 2D Simplex Noise(FBM) 위에 아레나 반경(`R_flat`) 평탄화 마스크와 직선 구간의 두 경사로를 `smoothstep`으로 합성합니다. 외곽 영역은 급경사 절벽/협곡으로 자연 경계벽을 형성합니다.
3. **O(1) 지면 충돌 및 타일 메시:** `64m×64m` 타일 메시로 분할 렌더링하되, 캐릭터·적·투사체 지면 충돌은 무거운 Raycaster 대신 `getTerrainHeight(x, z)` 직접 호출로 처리합니다.
4. **엄폐물 클리어런스 규칙:** 바위·석비(`InstancedMesh`)는 아레나 중앙 50% 반경과 통로 폭 5m 안에 절대 배치하지 않아 3D 시야와 돌격 동선을 보호합니다.

### 3.3 3배수 불변(Triple-Invariant) 스쿼드 스포너
3콤보 시스템이 운에 좌우되지 않도록 전투장에 아래 3가지 조건을 적용합니다.
1. **색상 총합 3의 배수:** 일반 필드 아레나마다 흑색 적 수와 백색 적 수는 각각 `0, 3, 6, 9` 중 하나.
2. **트리오(3마리) 단위 예산 소비:** `[돌격1+투사체2]`, `[잡졸2+엘리트1]` 등 3마리 템플릿으로만 스폰.
3. **공간적 각도 분리:** 흑 트리오와 백 트리오 공존 시 아레나 중심 기준 최소 `100°~120°` 이상 떨어뜨려 배치하고, 적에게는 아레나 중심 기준 `flatRadius + 16m` 리시(Leash)를 걸어 타 아레나와의 혼선을 차단합니다.

### 3.4 바람마루 생성기 5의 검증 기준

[바람마루 생성](../src/domain/world/highland.ts)은 버전 4의 경로 난수열과 버전 1의 지형·장식·편성 난수열을 쓰고 버전 2의 별도 난수열로 [발판](../src/domain/world/crossings.ts)을 놓는다. 시드별로 두 번째와 마지막 본선 일반 전투장에 석단과 기류를 둔다. 일반 편성에는 검병과 공명수가 있다. 사수의 석단과 벽이 본선과 곁길의 진출입로를 가리지 않도록 편성 전체를 같은 각도로 돌린다. 보스방은 평지다.

기준 시드 2026은 직접 만든 경로를 유지한다. 나머지는 정상을 중심으로 각 구역의 각도·반경·높이를 바꾼다. 각 구역의 난수열은 경로 시드와 구역 번호에서 파생한다. [연결 검사](../src/domain/world/connections.ts)는 변경할 때마다 전체 그래프의 평탄부 길이, 비탈 기울기, 갈림 각도, 구역과 도로의 간격, 교차를 확인한다. 최대 세 번 후보의 변형 폭을 줄이고 모두 실패하면 그 구역의 기존 배치를 쓴다.

사수 다리는 높이맵 위에 상판을 겹친다. 하강 중 발 아래에서 가장 높은 유효 지면을 고른다. 겹친 곳의 메아리는 `layer`에 `upper` 또는 `lower`를 기록한다. 기존 층 정보가 없는 기록은 원래 석단 높이를 사용한다. Chrome 재생은 `npm run play -- tools/play/scenarios/underpass.json`으로 확인한다.

[발판 구간](../src/domain/world/crossings.ts)은 `kind`로 판정하고 `crossingNames`에서 표시 이름을 가져온다. 울림길의 보상과 발판 표시는 모두 `resonance`를 기준으로 삼는다. 저장 필드 `corridorClaimed`는 그대로 유지한다.

바람 돌계단은 기류로 초기 수직 속도가 1.65배가 된다. 발판 양 끝은 도로의 평탄부에 맞추고 진출입 단차를 검사한다. 바람길에서 다층 유적으로 가는 굽은 징검길은 독립 난수열을 쓴다. 바람 돌계단 뒤에는 시드에 따라 뜬돌길과 벼랑길의 순서가 달라진다. 이동석의 최대 변위와 상승 높이를 포함해 양방향 도약 거리를 계산한다. 도약 범위를 벗어나면 옆으로 휜 폭과 추가 높이를 줄인 배치로 대체하고 다시 검사한다. [구간 이동](../src/simulation/field/traversal.ts)이 지지 여부와 발판 이동, 추락·재시도, 울림길의 보상을 담당한다. 승강석은 발과 돌의 직전 높이를 비교한 뒤 하강 중인 발이 현재 돌 높이를 지나면 착지한다. 지면파는 같은 지면과 발판에서 높이를 구하고 협곡의 빈 부분은 그리지 않는다.

[저장소](../src/shell/storage/gameSave.ts)는 생성기 1~4의 기록을 [버전 5로 옮긴다](../src/domain/progression/migrate.ts). 진행도·해금·장비·자원과 지름길은 유지한다. 생성기 4의 모든 시드와 생성기 3의 기준 시드는 기존 좌표를 우선한다. 층이 기록된 메아리는 새 다리의 같은 층 중앙에, 석단 주변의 새 장애물과 겹칠 수 있는 메아리는 전투장 중앙에 둔다. 발판 구간에 남은 메아리가 고정석과 어긋나면 입구 고정석으로 보정한다. 다른 옛 경로라면 활성 비석 구역 중앙에 둔다. 관문 출구와 비석의 복귀 위치·방향은 다음 본선 구간의 방향을 따른다. `corridorClaimed`가 없으면 미수령으로 시작하며 최초 수령 뒤에는 재접속과 다음 회차에도 유지한다. [바람샘](../src/simulation/field/shortcut.ts)의 개방 상태는 `shortcutOpen`에 저장한다. 누락되면 닫힌 상태이며 선돌지기를 잡지 않은 회차에서는 열 수 없다. 이동 중 재접속하면 저장한 비석에서 시작하고 다시 탈 수 있다. 호환되지 않는 기록은 덮어쓰지 않는다.

같은 스테이지와 마스터 시드에서 [경로](../src/domain/world/graph.ts), [지형](../src/domain/world/terrain.ts), [배치](../src/domain/world/placement.ts)를 각각 재현한다. 1m 격자의 정점을 도로 중심선의 가장 가까운 점에 투영해 높이와 경계 거리를 계산한다. 각 64m 타일은 65×65개 정점을 가지며 지면 조회와 렌더링이 같은 대각선으로 두 삼각형을 나눈다.

첫 구역은 방어와 반격을 익히는 백색 트리오다. 다른 일반 구역은 두 색을 반대편에 두고 곁길은 엘리트를 포함한다. 두 색 사이의 최소 각도는 120°로 검증한다. `npm run test:world`는 0부터 999까지 순서대로 검사하며 모든 발판 구간을 양방향으로 재생한다. 실패하면 첫 시드와 노드 또는 통로를 출력한다. 이 버전의 고정 시드는 2026이다.

세 트리오 이상 배치된 구역은 [공격 순서](../src/simulation/field/attackOrder.ts)를 구역 단위로 관리한다. 한 틱에 모인 공격 후보 중 준비 시각이 가장 이른 적이 시작한다. 동률이면 고정된 배치 순서를 따른다. 새 공격은 최소 45틱 간격으로 시작하며 복귀 시 대기 순서를 비운다.

[통로 편성](../src/domain/world/passages.ts)은 발판과 석단을 확정한 뒤 `Field.posts`로 따로 만든다. 통로 지점은 전투장 완료와 트리오 수에 포함하지 않는다. 전투장과 발판에서 최소 6.5m, 다른 지점의 범위에서 최소 4m를 띄우고 반경 4m 미만이면 생략한다. 배치 난수열과 저장 형식은 그대로 둔다. [순찰](../src/domain/world/patrol.ts)은 시드와 적 ID로 이동·정지 시간과 시작 위상을 정한다. 인식과 추격 거리는 배치점과 구역 중심에서 재며 휴식과 복귀 시 순찰 시계를 다시 시작한다.

통로에서는 반경 안쪽 1m에 지상으로 들어와야 발견한다. 반경을 0.5m 넘으면 돌아선다. 발판에 들어가는 틱에 남아 있는 적 탄과 지면파를 걷고 횡단 중에는 적이 복귀하거나 순찰한다. `npm run test:world`는 양쪽 전투장과 통로 적을 모두 둔 채 횡단한다.

[지형 렌더러](../src/shell/visuals/field/landscape.ts)는 타일의 정점과 인덱스를 하나의 `BatchedMesh`에 넣는다. 거리와 시야는 타일마다 판정하며 `WEBGL_multi_draw`를 지원하면 보이는 타일을 한 번에 제출한다. [렌더러](../src/shell/engine/renderer.ts)는 프레임을 그리기 직전에 카운터를 초기화해 블룸을 포함한 모든 패스의 호출을 센다.

---

## 4. Zero-GC 탄막 풀링 및 해석적 충돌 파이프라인

### 4.1 `InstancedMesh` + SoA(Structure of Arrays) 풀링
* [탄막 렌더러](../src/shell/visuals/projectileRenderer.ts)는 백색 구체와 흑색 팔면체의 본체를 색별로 하나씩 `InstancedMesh`에 담는다. 기본 패스에서는 두 색을 두 번의 드로우콜로 그리며 유도탄 꼬리와 블룸에는 드로우콜이 추가된다.
* [투사체 풀](../src/simulation/projectilePool.ts)은 위치·직전 위치·속도·반경·피해량에 `Float32Array`, 수명에 `Uint16Array`, 속성과 추적 여부에 `Uint8Array`를 쓴다. 소멸한 칸은 마지막 활성 탄으로 채워 `[0, count)` 구간을 유지한다. 이 버퍼를 재사용하는 동안에도 브라우저 전체에서는 GC가 발생한다. [계측 결과](06_highland-validation.md)에 횟수와 최장 시간을 구분했다.

### 4.2 기하학 기반 충돌 판정
[유적](../src/domain/world/ruins.ts)의 로컬 좌표로 선분을 변환해 상판·기둥·계단·경사로·석벽과의 첫 교차를 구한다. 빔의 전조와 판정 끝점, 투사체의 직전~현재 위치, 카메라와 표적 전환이 이 검사를 공유한다.

범용 물리 엔진 대신 해석적 기하학 검사를 수행합니다.
* **투사체 → 플레이어:** 직전 고정 틱~현재 고정 틱 선분(`prev`→`curr`) 대 구체 검사(고속 탄막 터널링 방지).
* **빔 → 플레이어:** 빔 선분 대 구체 최단거리 검사(매 고정 틱 `dt` 비례 지속 흡수/피해).
* **빛칼 약공격 → 적**은 전방 `130°` 부채꼴의 거리·내적을 검사한다. 적이 마지막으로 맞은 공격의 시작 틱을 `lastSwing`에 저장해 같은 스윙의 중복 타격을 막는다.
* **근접 해방(`F`) → 적:** 전방 회전 캡슐 광역 판정.
* **원거리 해방(`E`) 타게팅:** 시야 내 적을 `preferredColor`(표적 고정 대상 색 > 현재 콤보 색 > 플레이어 반대 색) 기준으로 우선 탐색합니다. 예상 피해(`reservedDamage`)가 남은 체력을 채운 표적에 과잉 배정하지 않습니다. 처치 콤보는 실제 사망 이벤트에서만 갱신합니다.

---

## 5. 야외 시인성 및 비주얼·오디오 쉘 전략

검의 [손잡이 위치](../src/shell/visuals/grip.ts)는 양쪽 어깨에서 두 손이 닿는 범위로 제한한다. 양 손목은 검 축을 따라 0.165m 떨어진다. [검 궤적](../src/shell/visuals/bladeTrail.ts)은 공격 준비와 판정·회복 틱, 적중 접점을 읽어 같은 호를 다시 계산한다. 쳐내기 시각과 표적 고정 자세는 화면 표현에만 쓴다.

[바람마루 음악](../src/shell/audio/score.ts)은 [스테이지별 세 곡](01_project-proposal-gdd.md#45-스테이지별-배경음악)에 따른다. 탐색·일반 교전·문 앞에서는 진행곡을 이어 틀고 비석에서는 28%로 낮춘다. 두 보스의 전투가 시작되면 공용 보스전곡으로 바꾸고 승리곡을 미리 읽는다. 돌격 전조와 쳐내기 때는 36틱 동안 배경음악을 23%로 낮춘다. 격파 이벤트로 시작한 승리곡은 한 번 재생하고 실제 재생 종료 시 선돌지기 뒤에는 진행곡을 이어 틀며 그늘바람 클리어 화면에는 효과음 채널의 바람만 남긴다. `eotbit.bgm`, `eotbit.effects`, `eotbit.muted`는 게임 저장과 별도로 관리한다.

* **고대비 발광 팔레트 + 형태 분리:** 야외 하늘·그림자에 묻히지 않도록 `pmndrs/postprocessing`의 **Selective Bloom**을 적용합니다.
  * **백색 속성:** 시안/화이트 발광 + 둥근 구체·부드러운 궤적 + 맑은 고음 차임.
  * **흑색 속성:** 보이드/심홍(마젠타) 테두리 발광 + 각진 팔면체·날카로운 궤적 + 묵직한 저음 신스.
  * **돌격 전조:** 흑/백과 겹치지 않는 **황금빛(Amber/Gold) 링** + 날카로운 금속음.
* **빔 전조 연출:** 판정 1.0~1.2초 전 얇은 반투명 조준선(`r=0.05m`) 표시 → 판정 시작 순간 `r=0.8m`로 급확장 + 카메라 미세 쉐이크.

[방향 표시](../src/shell/ui/threats.ts)는 시점 기준 12방향으로 나눠 가까이 지나갈 화면 밖 공격만 고른다. 같은 방향에 겹치면 돌격, 빔, 탄 순으로 표시한다. [발광](../src/shell/engine/bloom.ts)은 검·탄막·코어처럼 정보를 주는 부분에 한정한다. [빔](../src/shell/visuals/beam.ts)의 끝점과 접촉 불꽃은 막기 판정이 난 위치를 공유한다.

[효과음](../src/shell/audio/soundDirector.ts)은 하나의 합성 음원을 공유하고 최대 여덟 채널에 우선순위와 좌우 방향을 적용한다. 십자 빔 조준처럼 같은 틱에 겹치는 소리를 합치고 로딩 중 놓친 신호는 나중에 재생하지 않는다. 실시간 [고정 틱 루프](../src/simulation/fixedLoop.ts)는 쳐내기와 완벽 흡수 판정 후 다음 틱까지의 대기 시간을 40ms 늘린다. 약공격 1·2단은 같은 색 35ms, 반대 색 45ms를 추가한다. 3단과 참격은 같은 색 75ms, 반대 색 90ms를 추가한다. 한 번 휘두를 때 첫 적중만 멈춘다. 같은 틱에는 최댓값만 쓰고 유도탄에는 적용하지 않는다. 수동 재생은 틱만 진행한다.

동색 빔은 검과 막, 불꽃의 접점을 공유한다. 여러 빔을 모두 판정한 뒤 막기가 남아 있을 때만 [지속 공명](../src/shell/audio/resonance.ts)을 한 겹 재생한다. 돌격 경고 중에는 음량을 낮추고, 음소거·막기 해제·붕괴·일시 정지에는 즉시 중단한다. 사망 뒤에는 전투를 멈추고 경과 틱으로 검 소등과 낙검, 쓰러진 자세를 계산한다. 복귀가 낙검과 같은 틱이면 복귀가 우선이다.

## 바람마루 보스의 판정과 저장

[선돌지기 시계](../src/domain/bosses/monolith.ts)는 단계 시작 틱과 체력으로 속성과 패턴을 결정한다. [보스 전투](../src/simulation/bosses/boss.ts)는 적과 같은 피해·처치 경로를 사용하며 입장 전에는 표적에서 제외한다. 문 안에서는 전장을 벗어날 수 없고, 격파하면 탄과 경계를 지운다. 처치 보상과 격파 상태는 같은 틱 끝에 저장해 재접속 후 중복으로 받지 않는다. 문과 메아리 좌표는 같은 진입 곡선에서 계산한다.

[그늘바람 시계](../src/domain/bosses/eclipse.ts)는 패턴 종료와 체력 경계가 겹칠 때 한 번만 반전한다. [전투 시뮬레이션](../src/simulation/bosses/eclipse.ts)이 드론·도약·돌격 충돌을 처리한다. 1타를 쳐내면 후속타를 취소하고, 멀리 달리느라 1타가 늦어지면 끝난 뒤에 2타를 예고한다. 도약 높이를 반영한 카메라 구도를 화면과 유도탄 표적 선정에 함께 쓴다.

저장 형식 1에서 기존 기록의 `clears`와 `ending`은 각각 0과 false로 읽는다. 격파한 이번 회차의 보스 목록과 누적 클리어 횟수를 구분한다. 엔딩에서 다음 회차로 넘어가면 보스와 비석을 초기화하고 누적 클리어 횟수로 해금한 장비와 다음 스테이지를 판별한다.
