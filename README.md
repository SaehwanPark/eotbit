# 엇빛 (Eotbit)

> **Three.js + TypeScript 기반 3D 탄막 액션 소울라이크 RPG**  
> 소울라이크의 묵직한 광선검 근접전·성장에 *이카루가*의 흑백 속성 전환과 탄막 흡수 리듬을 결합한 웹 3D 액션 게임입니다.

**첫 스테이지 바람의 고원을 두 보스와 엔딩까지 플레이할 수 있습니다.** `npm ci` 후 `npm run dev`로 시작합니다. 동색 탄은 가드로 흡수하고 반대 색 검으로 반격합니다. 비석에서 성장과 장비를 관리하고 쓰러진 곳에서 잔향을 회수합니다. 진행 상황은 브라우저에 저장됩니다.

## 고원 탐색

화면을 클릭하면 마우스 시점이 잠기고 플레이가 시작됩니다. `Esc`를 누르거나 다른 창·탭으로 전환하면 멈춥니다. 돌아와서 누르는 첫 클릭은 시점만 복구합니다. 잠금이 거부되면 Chrome의 사이트 권한을 확인하고 화면을 다시 클릭하세요.

`I`로 일시 정지하고 조작법과 제작 정보를 엽니다. `I`나 `Esc`로 닫고 화면을 클릭해 계속합니다. `M`으로 소리를 끄거나 켜면 설정이 유지됩니다.

기본 경로는 고원 초입입니다. 상단의 화살표는 다음 구역의 방향과 거리를 가리킵니다. 갈림길에서는 옆길 이름도 표시합니다. 마우스나 `←`·`→`로 시점을 돌리고 `WASD`로 이동합니다. `T`를 누르면 훈련장과 고원을 오갑니다. 고원으로 돌아오면 마지막에 휴식한 비석에서 이어집니다.

첫 구역에는 백색 사수 두 기와 돌격병 한 기가 있습니다. 백검으로 날아오는 탄을 흡수하고 뿔 달린 적이 황금 링을 띄우면 돌격에 맞춰 다시 가드합니다. 패링 후 흑검으로 바꿔 근접 공격하면 세 기를 연달아 처치할 수 있습니다. 날개가 긴 적은 옆으로 이동하며 쏘고, 큰 고리가 달린 엘리트는 빔과 돌격을 번갈아 씁니다.

밝은 구체와 높은 차임은 백색, 심홍색 테두리가 있는 팔면체와 낮은 신스음은 흑색입니다. 화면 밖에서 접근하면 그 방향에 색과 모양이 표시됩니다. 금속음과 금빛 링은 검의 색과 무관하게 돌격을 알립니다.

필드는 생성기 1, 스테이지 1, 시드 2026으로 시작합니다. 같은 시드로 다시 시작하면 지도와 적의 위치가 같습니다. 구역에서 충분히 멀어지면 살아 있는 적만 제자리로 돌아갑니다.

## 비석과 잔향

- 빛나는 비석 옆에서 `Q`로 휴식하면 체력과 스태미나가 차고 일반 적이 되살아납니다. `↑`·`↓` 또는 `W`·`S`로 항목을 고른 뒤 `Enter`로 적용하고 `Q`나 `Esc`로 떠납니다. 화면을 클릭하면 전투가 재개됩니다.
- 첫 레벨업에는 공명치 200이 필요합니다. 흑결정이나 백결정으로 같은 광선검을 강화합니다. 3콤보를 달성하면 마지막 적의 색으로 결정 하나와 회복 충전 한 번을 얻습니다. 다쳤을 때 `H`를 누르면 충전 하나를 써서 회복합니다.
- 사망 후 `R`로 비석에 복귀합니다. 금빛 잔향에 접근하면 잃었던 공명치를 한 번 돌려받습니다. 회수 전 다시 쓰러지면 이전 잔향은 사라집니다.
- 같은 Chrome 프로필과 주소에서 진행이 자동 복원됩니다. 기록이 손상되었거나 다른 탭에서 바뀌면 화면 위에 경고를 띄우고 저장을 멈춥니다. 훈련장은 고원 기록에 영향을 주지 않습니다.

## 모노리스 파수꾼

절벽 초원 너머 석문을 지나면 전투가 시작됩니다. `Tab`으로 파수꾼을 바라보고 백검으로 부채꼴 탄과 빔을 받습니다. 황금 링이 뜨면 돌격 신호입니다. 빔을 끝까지 받은 뒤 가드를 풀고 **돌격이 닿기 직전에 다시 가드**해 패링합니다. 가드를 풀고 검을 반대 색으로 바꿔 `F`를 쓰면 기본 피해가 480입니다.

체력이 55%가 되면 흑색으로 바뀌고 이후 18초마다 교대합니다. 교차 탄은 항상 흑색입니다. 빔은 1.5초로 짧아지고 끝나는 순간 돌격합니다. 사망하면 문 바깥에서 잔향을 먼저 회수할 수 있습니다.

격파 후 구름다리 비석에서 백검이나 흑검 슬롯에 수호 코어를 장착합니다. 장착한 색에서 빔 흡수 소모량이 20% 줄고 퍼펙트 흡수 보너스가 20% 오릅니다. 한 코어는 한 슬롯에만 장착할 수 있습니다.

## 쌍극의 바람기사 에클립스

고원 끝 문 앞 비석에서 `Q`로 휴식하면 재도전 거리가 짧아집니다. 검기 세 번에 맞춰 가드를 다시 누릅니다. 보스와 반대 색인 드론이 세 기 나타나면 `C`로 드론을 록온하고 `E`로 처치해 회복 충전을 얻습니다. 첫 페이즈에서는 패턴 세 번 또는 체력 20% 손실마다 검의 색이 바뀝니다.

체력 60%부터는 0.75초 간격으로 백·흑 탄이 번갈아 나오고 십자 빔 옆으로 반대 색 유도탄이 접근합니다. 낙하참의 붉은 원은 가드를 뚫습니다. `Space`로 피한 뒤 첫 돌격을 패링하면 후속타가 취소됩니다. 이때 반대 색으로 `F`를 씁니다.

격파하면 두 번째 스테이지의 해금 상태가 기록됩니다. 현재 플레이할 수 있는 필드는 바람의 고원입니다.

- 엔딩에서 `Enter`로 마지막 비석에 돌아갑니다. 비석 메뉴에서 분할 방출 칩을 끼우면 게이지 50 이상 100 미만에서 50을 써 위력 55%로 해방합니다. 바람기사의 잔심 코어를 장착한 색으로 리듬 전환하면 스태미나를 6 더 회복하고 2초 동안 반대 색 피해가 20% 오릅니다.
- 엔딩에서 `R`을 누르면 같은 시드로 고원을 다시 시작합니다. 장비·능력치·보유 자원을 유지하고 보스와 비석은 초기화합니다. 엔딩을 닫았다면 비석 메뉴에서 `R`로 다시 열 수 있습니다.

## 훈련장

`WASD`와 마우스로 이동·시점 조절, `Tab` 또는 휠 클릭으로 록온을 전환합니다. `C`로 다음 표적을 고릅니다. `Space`를 누르면 입력 방향으로 대시합니다. 록온 중에는 표적을 보며 2.8m, 비록온에서는 진행 방향으로 3.5m 이동합니다. 이동하면서 계속 누르면 질주합니다. 스태미나가 바닥나면 걷다가 스태미나가 12가 되면 다시 달립니다.

검이 닿으면 접점에 불꽃이 튀고 반대 색과 3단 마무리에서 더 길게 멈춥니다. 피해가 들어온 쪽은 화면 가장자리에 표시됩니다. 동색 빔을 제때 막으면 검 위에 파동이 한 번 퍼집니다. 이후에는 검을 타고 흐르는 입자와 낮아지는 공명음으로 흡수와 다음 돌격을 구별하세요.

드론 가까이에서 좌클릭으로 약공격을 잇습니다. 맞힌 뒤 발밑에 흰 원이 뜰 때 `왼쪽 Shift`를 누르면 검의 색이 바뀌고 후딜을 끊으며 스태미나 12를 회복합니다. 드론은 파괴 2초 뒤 다시 나타납니다. 개발 서버의 `/?tune`에서 이동 속도·사거리·시점 감도를 조정할 수 있습니다.

첫 입력 후 흑색 드론이 혼합 탄막, 빔, 돌격 순서로 공격합니다. 중앙으로 오는 탄에 맞춰 백 → 흑으로 바꾸고 빔이 오기 전에 다시 백으로 바꿉니다. 같은 색 탄·빔을 향해 우클릭을 유지하면 흡수하고, 다른 색은 가드를 관통합니다. 황금색 링이 보이면 빔이 끝나는 순간 가드를 풀고 돌격이 닿기 직전에 다시 눌러 패링합니다.

게이지가 100이 되면 가드를 풀고 두 기술 중 하나를 씁니다.

- 백색 드론에 록온하고 `E`로 유도탄 6발을 쏩니다. 백색 검으로 세 기를 처치하면 공명치 450, 게이지 15, 회복 충전 1회를 얻습니다. 발사 후 검을 바꿔도 날아가는 탄의 속성과 처치 콤보는 유지됩니다.
- 패링으로 멈춘 흑색 드론 앞에서 백색 검으로 `F`를 쓰면 한 번에 처치할 수 있습니다. 빗나가면 0.4초 동안 다음 행동이 제한됩니다.

훈련장에서는 회복 충전 횟수까지 표시합니다. 회복 장치와 성장·저장은 고원에서 이용할 수 있습니다. `R`을 누르면 자원과 적을 모두 초기화합니다.

## 핵심 특징

- **흑·백 속성 전환 (`Shift`):** 광선검과 적의 투사체·빔은 흑/백 두 속성으로 나뉩니다. 같은 색은 가드(`RMB`)로 흡수해 에너지를 모으고, 반대 색에는 높은 배율의 피해를 입힙니다.
- **3층 방어 & 리듬 전환:** 일반 흡수, 퍼펙트 흡수(360° 오라), 색상 무관 돌격 패링, 공격 직후 후딜을 캔슬하는 리듬 전환으로 공방의 호흡을 잇습니다.
- **이원화된 에너지 해방 (`E` / `F`):** 게이지 100% 시 **원거리 표적 색 우선 유도탄(`E`)** 또는 **근접 슈퍼아머 초강력 슬래쉬(`F`)** 중 상황에 맞게 선택합니다.
- **3콤보 성장 루프:** 같은 색 적을 3연속 처치할 때마다 경험치(공명치) 보너스와 회복 장치 충전을 얻으며, 3배수 불변 스쿼드 스포너로 처치 순서를 설계할 기회를 제공합니다.
- **시드 고정 야외 필드**는 같은 지형과 배치를 반복해서 익히고 잔향을 회수할 수 있게 합니다. 다섯 지역을 계획했으며 첫 지역인 바람의 고원까지 구현했습니다.

## 프로젝트 구조

타입 안전성과 웹 60fps 탄막 성능을 동시에 확보하기 위해 단방향 3계층 구조를 따릅니다.

```text
src/
├── domain/      # Pure ADT & 순수 함수 (Three.js/DOM 의존 금지, Vitest 단위 테스트)
├── simulation/  # 60Hz 고정 타임스텝, 160ms 입력 버퍼, SoA(Float32Array) Zero-GC 풀링
├── shell/       # Three.js 렌더링, InstancedMesh, Selective Bloom, 오디오, HUD
└── app/         # Composition Root
```

## 개발 및 검증 환경

Node.js 22.13 이상(22·24·26 계열)과 npm을 사용합니다. Node.js 26.15.1, npm 12.2.3에서 아래 명령을 확인했습니다.

```sh
npm ci
npm run dev    # 출력된 로컬 주소를 Chrome 또는 Chromium에서 열기
npm run test:focus # 일반 Chrome에서 시점 잠금과 일시 정지, 복귀 클릭 확인
npm run play -- tools/play/scenarios/stride.json     # 측면 보행과 제동, 질주, 벽 충돌
npm run play -- tools/play/scenarios/directions.json # 네 방향 피격
npm run play   # 로컬 MCP로 37틱 이동·정지·시점 전환 재생
npm run play -- tools/play/scenarios/rhythm.json     # 록온·스텝·적중·리듬 전환
npm run play -- tools/play/scenarios/miss-roll.json  # 헛스윙·비록온 대시·질주
npm run play -- tools/play/scenarios/defense.json    # 퍼펙트 흡수·오라·관통·빔·패링
npm run play -- tools/play/scenarios/offscreen.json  # 뒤에서 접근하는 흑백 탄·빔·돌격
npm run test:visibility # 시드 2026에서 구름 통과 전후 무음 캡처 21쌍과 판정 비교
npm run play -- tools/play/scenarios/hold.json       # 일반 가드와 체력 소진 후 재시작
npm run play -- tools/play/scenarios/guard-break.json # 탈진과 회복
npm run play -- tools/play/scenarios/homing.json     # 가드·패링으로 충전 후 E로 백색 3콤보
npm run play -- tools/play/scenarios/combo-override.json # 백 2콤보에서 흑 록온과 처치
npm run play -- tools/play/scenarios/slash.json      # 패링 직후 F 적중
npm run play -- tools/play/scenarios/slash-miss.json # 방향을 돌려 F 실패 후 0.4초 후딜
npm run play -- tools/play/scenarios/field-trio.json # 첫 구역 3콤보와 다음 구역 진입
npm run play -- tools/play/scenarios/field-leash.json # 추격 한계, 제자리 복귀와 재진입
npm run play -- tools/play/scenarios/shrine-echo.json # 비석·장비·사망·잔향 회수·새로고침
npm run play -- tools/play/scenarios/monolith.json # 입구부터 파수꾼 격파·코어 장착·재접속
npm run play -- tools/play/scenarios/monolith-fall.json # 일반 방어·탈진·문 밖 회수·재도전
npm run play -- tools/play/scenarios/formation.json # 후반 12기 밀집 구역
npm run play -- tools/play/scenarios/eclipse-fall.json # 에클립스 문 앞 회수와 재도전
npm run play -- tools/play/scenarios/eclipse.json # 두 보스·보상·새 회차
npm run play:journey # 두 곁길과 강화·재도전을 포함한 탐색 완주
npm run test:world # 생성기 1의 0~999 시드 검사
npm test       # WebGL 없이 전투·성장·시드 계약 실행
npm run check  # 포맷 검사, 린트, 테스트, 타입 검사, Vite 빌드
npm run test:build # 위에서 만든 dist를 Chrome에서 실행해 저장·도움말·라이선스 확인
```

`npm run build`로 `dist/`를 만들고 `npm run preview`로 배포 빌드를 확인합니다. 구현 순서와 검증 기준은 [로드맵의 이슈 목록](docs/03_roadmap-and-implementation-notes.md#구현-이슈)에서 확인할 수 있습니다.

배포물에는 `CREDITS.txt`와 `licenses/`를 포함합니다. 게임 안의 **도움말 → 제작 정보와 라이선스**에서도 같은 고지를 볼 수 있습니다. [효과음 합성](tools/sound-bank.ts)은 `npm run audio`로 다시 실행할 수 있습니다.

현재 개발 대상은 Chrome과 Chromium입니다. 다른 브라우저 테스트는 생략합니다. 검증은 로컬에서 진행하고 GitHub CI는 [개발 원칙](docs/contributing/engineering.md#검증-범위와-github-크레딧)에 따라 꼭 필요한 경우에만 사용합니다.

### 로컬 AI 플레이

`npm run play`는 설치된 Chrome을 헤드리스로 엽니다. Chromium은 `EOTBIT_CHROMIUM` 환경 변수에 실행 파일의 절대 경로를 지정합니다. 별도 서버를 미리 띄울 필요가 없습니다. [이동 시나리오](tools/play/scenarios/movement.json)를 초기화 전후 두 번 실행해 상태·이벤트를 비교하고 `.playtest/run-…/`에 캡처와 기록을 남깁니다. 다른 시나리오나 실패 기록은 `npm run play -- 경로/record.json`으로 재생합니다.

MCP 클라이언트에서는 저장소 루트에서 `npm run --silent mcp`를 stdio 서버로 사용합니다. `game_start`로 세션을 열고 `game_reset`으로 초기화합니다. 도구 기본값은 훈련장입니다. 필드는 `game_start`나 재생 파일에 `"mode": "field"`를 지정하며 초기화할 때 모드가 유지됩니다. `game_reset`은 새 브라우저 컨텍스트를 열고 `game_reload`는 같은 컨텍스트의 저장 기록을 다시 읽습니다. `game_input`으로 키·마우스를 보내고 `game_step`으로 60Hz 고정 틱을 진행합니다. `game_observe`와 `game_capture`로 상태·이벤트와 화면을 확인합니다. `game_stop`은 브라우저와 임시 Vite 서버를 닫습니다. 제어기는 개발 빌드에서만 동작합니다.

`npm run play -- tools/play/scenarios/eclipse.json`은 시드 2026에서 첫 구역 3콤보 → 파수꾼 → 중간 비석 강화 → 문 앞 비석 → 에클립스 → 엔딩 → 보상 장착과 새 회차를 재현합니다. 빠른 경로는 일부 전투와 곁길을 생략해 60Hz 기준 10,912틱(3분 2초)에 격파합니다. `eclipse-fall.json`은 문 밖에서 잔향을 회수해 재도전합니다.

일반 검증은 [플레이 스킬](.agents/skills/eotbit-play/SKILL.md), 실패 비교는 [재생 스킬](.agents/skills/eotbit-replay/SKILL.md)을 따릅니다. 사람의 플레이 피드백은 GitHub 이슈로 비동기 반영합니다.

### 탐색 경로와 렌더링 측정

`npm run play:journey`는 시드 2026에서 [AI가 만든 입력](tools/play/expedition/journey.ts)을 새 게임에서 두 번 재생합니다. 여섯 구역을 돌며 두 보스에게 총 여섯 번 쓰러지고 매번 잔향을 회수한 뒤 58,814틱에 엔딩을 봅니다. 고정 60Hz 기준 16분 20초입니다. 전투 전략과 재도전 수에 따라 소요 시간이 달라집니다.

```sh
npm run profile -- 60 shots           # 투사체 300발 유지
npm run profile -- 600 duel           # 가드·패링·유도탄을 10분간 반복
npm run profile -- 210 field          # 곁길을 생략한 빠른 완주
npm run profile -- 1050 field journey # 탐색과 재도전, 엔딩에서 측정 종료
```

실제 속도 측정은 로컬 Chrome 창에서 1280×720, 1배 해상도로 진행합니다. 창을 보이는 상태로 두고 조작하지 않습니다. `.playtest/profile-…/result.json`에 렌더 호출, 고정 틱, 프레임 간격, 드로우콜, JS 힙과 GC를 남깁니다. [검증 기록](docs/06_highland-validation.md)에서 기기와 측정 조건, 부하별 결과를 비교할 수 있습니다.

## 기술 스택

- **Core:** TypeScript (`strict`), Vite, Three.js
- **Visual / World:** `postprocessing` (Selective Bloom), `simplex-noise`
- **Test / Util:** Vitest, ESLint, Zod, Howler.js

## 설계 문서

플레이 규칙과 수치는 GDD, 구현 경계는 기술 아키텍처, 작업 순서와 검증 목표는 로드맵을 기준으로 합니다. 벤치마크의 수치 제안은 플레이테스트 출발점입니다.

- [01. 프로젝트 제안서 및 GDD](docs/01_project-proposal-gdd.md)
- [02. 기술 아키텍처 및 ADT 모델링](docs/02_technical-architecture.md)
- [03. 개발 로드맵 및 구현 특이점](docs/03_roadmap-and-implementation-notes.md)
- [04. 참고 게임 벤치마크 분석](docs/04_reference-games-benchmark.md)
- [05. 바람의 고원 비주얼 가이드와 컨셉아트 3장](docs/05_visual-guide.md)
- [06. 바람의 고원 완주·성능·배포 검증](docs/06_highland-validation.md)
- [07. 시점·이동·전투 조작감 검증](docs/07-control-validation.md)

## 그래픽과 사운드

[애셋 도입 가이드](.agents/skills/eotbit-assets/SKILL.md)에 따라 무료 자료와 직접 제작한 리소스를 함께 활용합니다. 외부 자료의 출처와 변경 사항은 [크레딧](CREDITS.md)에 기록합니다.
