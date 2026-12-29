# 소울라이크 선택 기준 · 6차부터

> **역사 기록 — 현행 실행 지시 아님.** 아래 당시의 후속/합격/도구·테스트 지시는 완료 또는 기각된 단계의 관찰·기능 계약 근거다. 현행 제작/인수는 [R1–R8](absolute-rebuild.md) 및 [개발 원칙](../contributing/engineering.md), 전체 이력은 [색인](../history/README.md)을 따른다.

> **2026-12-27 사용자 결정: 이력 / 새 접근으로 대체** · #301/#302 등 기능 개선은 보존한다. 기존 25차 미시 감사의 절대 미적 목표는 실패로 판정하며 더 이상의 감사·미시 수정 반복은 중단한다. 대표 검사·선돌지기·장면을 [원화 기준 R1–R8](absolute-rebuild.md)로 재구축한다. 아래 보고서의 접촉 규칙 및 확인된 기능은 보존하고 참조하되, 이전 PR·자체 평가·비교 표본의 상대 우위를 절대 인수로 간주하지 않는다.

**이 게임을 고른 사람이 첫 실패 뒤 무엇을 달리해 보고 싶을까?** 첫 장면에서 약속한 선택을 직접 해 보고, 실패 원인을 읽고, 다음 장소에서 같은 규칙을 새 방식으로 쓸 수 있는지 본다. 비교 단위는 한 번의 결정과 그 결과다. 분량·예산·판매량을 대리 지표로 쓰지 않는다.

[미감 감사](aesthetics.md)의 일곱 축은 이 판단에 계속 적용한다. 색과 기하로 공격을 나누고, 소리와 침묵으로 사건을 잇고, 철학·조형·한글을 한 장면에 담는다. 규칙과 UI는 다음 행동을 남기고, 공간과 빛은 길을 잡고, 보스의 몸은 공격을 예고하고, 배경의 색과 깊이는 전장 너머의 규모를 보여 줘야 한다.

## 당시 다음 감사에 사용한 기준 (이력)

- 판본·장면·입력과 처음 기대한 결과를 고정한다. 직접 조작, 기존 기록, 코드, 외부 설명과 평자의 체험을 구분한다. 사람의 첫 선택이나 손맛은 별도 관찰 전까지 미판정이다.
- 출시된 대형 상용작과 독립작에서 같은 결정을 다룬 사례를 각각 찾는다. 출시일과 리뷰 언어·기간·확인일을 갱신하고, 다른 카메라에서 전이할 수 없는 부분과 호평작의 약점도 적는다.
- 아래 각 축에서 강점, 선택을 막는 장면, 바꿀 최소 단위와 반증 방법을 남긴다. **우선**은 판단을 막는 확인된 결손, **후속**은 특정 조건의 마찰, **보류**는 불충분한 증거다. 종합 점수로 판정 불신을 상쇄하지 않는다. 기존 이슈와 겹치면 해당 근거를 갱신한다.

## 25차 · 2026-12-27 EST · v0.100.0 · 30b0d3a

**내려치기를 시작한 뒤에도 V로 착지점을 바꿀 수 있을까?** 왼쪽 아래는 ‘방향 + V · 공중 대시 1회’를 권한다. 그대로 눌러도 여섯 틱에 0.5m만 간다. [#297](https://github.com/SaehwanPark/eotbit/issues/297)에서 고친 소진 후 재입력과 달리 이번에는 한 번도 쓰지 않은 상태다.

[99틱, 오른쪽으로 검을 내리긋는 동안에도 왼쪽 아래에 방향과 V를 권하는 한 줄이 남는다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/sky25-99.png)

**직접 관찰** · M3 Max, Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. field / sky 시드 2026에서 W를 유지한다. 72틱 뒤 Space, 18틱 뒤 좌클릭, 3틱 뒤 V를 각각 눌렀다 놓았다. 93틱 준비와 99틱 공격 판정 구간 모두 같은 V 안내가 뜨고 z는 −2.75에서 −3.25m로 변한다. 114틱에는 z −4.5m에 착지하고 기력 116과 착지 경직이 남는다. 공격 없이 첫 V로 3m를 간 기록은 아래 24차 반영분을 재사용했다.

**원인** · [HUD](https://github.com/SaehwanPark/eotbit/blob/30b0d3a/src/shell/ui/hud.ts#L401-L404)는 남은 횟수를 본다. [대시 실행](https://github.com/SaehwanPark/eotbit/blob/30b0d3a/src/simulation/flight.ts#L13-L30)은 여기에 공중 이동 상태까지 요구한다. 공격 중에도 잔량은 참이다. 이때 소진으로 표시해도 틀린다.

**비교와 한계** · 아래 24차에서 같은 날 확인한 엘든 링과 Celeste의 공식 설명과 평가 표본을 이어 쓴다. 기승 여부처럼 몸의 상태로 조작 조건이 드러나면 다음 입력을 고르기 쉽다. 다만 탈것과 달리 내려치기의 준비 자세는 잠깐만 보인다. 횡화면의 공중 대시와 달리 등 뒤에서 보면 전진 거리의 차이도 깊이로 압축된다. 이카루가의 색과 규칙을 일관되게 연결하는 원칙을 이 장면에 적용하면, 같은 V 권유는 같은 이동 가능성을 뜻해야 한다.

99틱에는 보랏빛 능선 위로 검 끝의 청백색 궤적과 왼쪽으로 날리는 천이 갈라져 공격 방향이 보인다. 견갑과 장화의 반사는 좁고 바닥의 돌결은 먼 경사까지 반복된다. 여기서 새 발광이나 글줄을 더하면 검과 길 사이의 여백을 쓴다. 기존 한 줄에서 행동 제약만 반영하는 편이 낫다. 실제 추락이나 사람의 오인, 직접 비교 선호는 확인하지 않았다. 이 표본으로 보행·질주와 공격의 무게, 인체 비례·재질의 동시대 수준, 음향·서사, 보스와 탄·빔 접촉의 우열은 판단하지 않는다.

**후속 [#301](https://github.com/SaehwanPark/eotbit/issues/301)** · 같은 경로 한 번에서 내려치기 중 V를 권하거나 아직 남은 기회를 소진으로 표시하면 실패다. 착지하면 입구 안내로 돌아온다. 상시 조작표와 위험 전조, 이동·공격·충전 규칙은 유지한다. 선행 작업은 없다.

### 내려치기 중에 남은 공중 대시

**[0.101.0 · #302](https://github.com/SaehwanPark/eotbit/pull/302)** · [대시 입력](../../src/simulation/flight.ts)과 [왼쪽 아래 안내](../../src/shell/ui/hud.ts)가 같은 실행 조건을 쓴다. 대시가 남아 있고 공중 이동 상태일 때만 방향과 V를 권한다. 내려치기로 입력이 막히면 ‘내려치기 중에는 공중 대시 불가’가 뜬다. 상시 조작표의 V는 그대로다.

![99틱, 검을 내리그을 때 왼쪽 아래에 ‘내려치기 중에는 공중 대시 불가’가 보인다](../screenshots/sky25-plunge-99.png)

M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. [시드 2026의 같은 경로](../../tools/play/scenarios/sky-entry-plunge.json)를 한 번 재생했다. 90틱에는 대시 1회를 안내했다. 93틱 준비와 99틱 공격 판정 때는 모두 내려치기 제약을 표시했다. V 입력 뒤 z는 −2.75에서 −3.25m로 변했고 잔량은 1회였다. 114틱에 z −4.5m로 착지하자 기력 116과 착지 경직이 남은 채 첫 부유석 안내로 돌아왔다. [틱별 관찰](https://github.com/SaehwanPark/eotbit/pull/302#issuecomment-8124109629)

정상 대시·소진·착지 충전은 [24차 확인 기록](#첫-부유석으로-가는-길에서-공중-대시를-쓴-뒤)을 재사용했다. 위험 전조의 우선순위는 코드로 확인했다. 실제 음향과 사람의 반응은 평가하지 않았다.

## 24차 · 2026-12-27 EST · v0.99.0 · 4a2804f

**첫 부유석에 가기 전에 한 번 더 밀어 볼 수 있을까?** 하늘의 묘지 입구에서 점프한 뒤 V를 두 번 눌렀다. 첫 여섯 틱에 3m, 다음 여섯 틱에 0.5m 전진했다. 기력은 줄지 않는다. 두 번째 입력 뒤에도 왼쪽 아래는 여전히 ‘W + Space 후 V로 공중 대시’를 권한다.

| 90틱 · 첫 입력 직전 · 1회 가능 | 102틱 · 두 번째 입력 뒤 · 소진 |
| --- | --- |
| [첫 부유석까지 76m, 점프 중인 검사와 왼쪽 아래의 V 안내](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/sky24-90.jpg) | [첫 부유석까지 72m, 하강 중에도 같은 V 안내](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/sky24-102.jpg) |

**직접 관찰** · M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 6장 입구를 여는 field / sky 시드 2026에서 W를 계속 누르고 72틱 뒤 Space, 18틱 뒤 V, 6틱 뒤 V를 각각 눌렀다 놓았다. 90·96·102틱의 z는 −2.5·−5.5·−6.0m, `canDash`는 참·거짓·거짓, 기력은 130이다. 입구 비석 옆에서 제자리 점프 후 D와 V로 오른쪽으로 건널 때는 같은 자리가 ‘공중 대시 1회’에서 ‘착지하면 공중 대시 충전’으로 바뀌었다.

**원인** · [입구 안내](https://github.com/SaehwanPark/eotbit/blob/4a2804f/src/shell/ui/hud.ts#L394-L406)가 첫 지역 z < 0에서 체공 상태보다 앞선다. [실제 이동](../../src/simulation/flight.ts)은 체공당 한 번이다. [이동석 위](sky.md)에서는 전용 안내가 먼저 잔량을 표시한다. 이번 관찰은 입구에서 처음 조작을 익히는 구간에 한정된다. 추락이나 사람의 오입력을 관찰한 것은 아니다.

**공식 설명과 비교** · [엘든 링 조작 안내](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-starter-guide-tips-know-playing-the-game)는 기승 중 점프를 두 번 누르면 이단 점프가 된다고 구분한다. 탈것을 보고 조작 조건을 짐작할 수 있는 사례다. 엇빛에서는 같은 복장과 기력으로 공중 이동권만 사라진다. [Celeste](https://store.steampowered.com/app/504230/Celeste/?l=english)는 점프·공중 대시·등반을 핵심 조작으로 소개한다. 횡화면에서 발판과 몸 사이 거리를 보는 방식은 등 뒤에서 경사로가 짧아 보이는 이 장면에 그대로 옮기기 어렵다. 두 자료로 실제 잔량 표시의 우열을 매기지는 않았다. Celeste는 2018-01-25 출시, 2026-12-27 EST 확인한 Steam 영어 누적 평가 표본은 63,907건 중 97% 긍정이다. 상용작과 소울라이크 독립작의 같은 날 표본은 아래 22차를 참고했다. 이 수치로 특정 안내에 대한 선호를 알 수 없다.

**화면과 한계** · 보랏빛 안개가 앞쪽 비석과 먼 검의 실루엣을 나눈다. 옆으로 뻗은 다리와 뒤에 남는 옷자락은 방향을 보여 주지만 전진할 때는 두 장화가 몸 아래로 겹친다. 왼쪽 아래 한글 한 줄에 이미 쓸 수 있는 공간이 있다. 흑백과 발광을 전투에 남겨 두고 이 자리에 충전 조건을 돌려주는 편이 간결하다. 좁은 견갑 반사와 각진 구름만으로 재질·비례나 동작 전반의 완성도는 판정하지 않았다. 음향과 서사, 보스 조형, 적탄·빔 접촉은 이번 장면의 근거가 없다.

**후속 [#297](https://github.com/SaehwanPark/eotbit/issues/297) · 발이 뜨면 남은 기회부터** · 지상에서는 첫 부유석으로 가는 법을 알려 준다. 공중에서는 기존 한 줄로 남은 한 번과 착지 충전을 구별한다. 같은 경로를 착지까지 한 번 이어 본다. 첫 사용 뒤에도 V를 권하거나 재입력만으로 충전된다면 실패다. 구간별 위험 안내와 이동·전투 규칙은 유지한다. 선행 작업은 없다.

### 첫 부유석으로 가는 길에서 공중 대시를 쓴 뒤

**[0.100.0 · #299](https://github.com/SaehwanPark/eotbit/pull/299)** · 입구에서 점프하면 왼쪽 아래의 첫 부유석 안내가 ‘방향 + V · 공중 대시 1회’로 바뀐다. 대시를 쓰면 같은 한 줄에 ‘착지하면 공중 대시 충전’이 뜬다. [안내 순서](../../src/shell/ui/hud.ts)는 전투·돌풍·발판 등 구간별 안내를 먼저 확인하고, 그다음 체공 상태, 마지막으로 입구 지상을 확인한다.

| 90틱 · 첫 V 직전 | 102틱 · 두 번째 V 뒤 |
| --- | --- |
| [점프 중인 검사와 왼쪽 아래의 공중 대시 1회 안내](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/sky24-dash-90.png) | [두 번째 V를 누른 뒤에도 남은 착지 충전 안내](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/sky24-dash-102.png) |

M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. [시드 2026 입구 입력](../../tools/play/scenarios/sky-entry-dash.json)을 한 번 재생했다. 72틱에는 지상 안내가 보였다. 90·96·102틱의 z는 −2.5·−5.5·−6.0m, `canDash`는 참·거짓·거짓이었다. 첫 6틱에 3m, 재입력 뒤 6틱에 0.5m 전진했다. 기력은 130으로 유지됐다. 113틱까지 충전 안내가 남고 114틱에 입구 바닥(z −7m)에 착지하자 `canDash`가 참으로 돌아오며 지상 안내가 다시 떴다.

일반 타이틀에서는 별도 테스트 저장으로 6장을 이어서 열고 시점을 잠근 뒤 W로 지상 안내까지 확인했다. 경량 셸이 잠금을 거부해 이 확인에는 같은 버전의 Chromium 본체를 창 없이 썼다. 실제 이동석·돌풍 구간은 다시 재생하지 않았다. 소리와 사람의 첫 반응은 평가하지 않았다.

## 23차 · 2026-12-27 EST · v0.98.0 · eda5cb3

**내가 빔으로 내려왔나, 빔이 나를 따라 올라왔나?** 백색 빔 위에서 무릎을 접은 검사가 한 틱에 약 6cm 내려온다. 그 순간 왼쪽에서 수평으로 들어오던 흰 심이 장화 쪽으로 솟는다. 몸 뒤의 빛이 끊기고 붉은 가장자리가 떠서 맞았다는 것은 분명하다. 다음 점프에서 믿어야 할 높이가 흔들린다.

| 314틱 · 공중 1.282m · 체력 89 | 315틱 · 공중 1.224m · 체력 88.3 |
| --- | --- |
| [장화 아래를 수평으로 가로지르는 흰 심](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/beam23-314.jpg) | [왼쪽에서 장화로 기울어진 심과 몸 뒤로 드러난 바닥](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/beam23-315.jpg) |

**직접 관찰** · M3 Max, Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 훈련장 시드 22에서 우클릭을 240틱 유지한 뒤 놓고 오른쪽 화살표를 39틱 눌러 옆으로 봤다. 놓고 6틱 뒤 Space를 한 틱 눌렀다. 286틱 점프, 306틱 정점 1.50m에서 백색 빔 발사. 306·314틱 접촉 없음, 315틱 첫 `HIT` 피해 0.7, 해방 32 유지. 체력 정수 표시는 두 화면 모두 89다.

**계산** · [판정선](https://github.com/SaehwanPark/eotbit/blob/eda5cb3/src/simulation/beamRegistry.ts#L91-L105)은 높이 1.10m에 고정된다. 빔과 몸의 반경 합 1.25m를 넘던 간격이 안으로 들어왔다. [입사 법선](../../src/simulation/collisionSweep.ts)의 수직 성분은 이때 −1.22449 / 1.25다. [화면](https://github.com/SaehwanPark/eotbit/blob/eda5cb3/src/shell/visuals/beam.ts#L112-L130)은 체표 접점까지 원통 전체를 돌린다. 끝의 축 높이가 1.10 + 1.22449 × (1 − 0.45 / 1.25) ≈ 1.884m로 뛰는 이유다. 외피가 먼저 닿는 순간에도 중심이 그 자리를 향한다.

**비교** · 바로 아래 22차의 공식 안내·상점 설명과 같은 날의 영어 누적 평가 표본을 재사용했다. [엘든 링](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-starter-guide-tips-know-playing-the-game)의 도약과 낙하 공격처럼 몸으로 높이와 시점을 가늠하려면 기준이 되는 물체의 궤도가 중요하다. 인왕 3의 순간 회피처럼 성공 뒤에 기회가 연장되는 규칙은 여기 없다. 정점에서 피했어도 하강 중 다시 위험해진다. Nine Sols의 횡화면은 높이를 한 평면에 놓기 좋지만 등 뒤 시점에서는 발과 심이 포개진다. 이번 옆모습에서조차 축이 변한다. 이카루가의 두 색처럼 흑백은 이미 어느 검으로 받을지 알려 준다. 높이는 새 아이콘이나 색을 더하지 않고 곧은 선과 발 사이 여백으로 보여 줄 수 있다. 외부작의 충돌 구현이나 사람의 선호는 이 자료로 알 수 없다.

**우선 [#295](https://github.com/SaehwanPark/eotbit/issues/295) · 외피가 닿아도 심은 같은 높이로** · 피해를 받는 쪽의 체표 접점과 광선 축의 끝을 분리한다. 입사 방향을 유지하고 몸 뒤로 빛이 새지 않게 끝을 자른다. 위 두 순간에서 같은 바닥 무늬를 기준으로 심이 들리거나 몸 뒤로 이어지면 실패다. 첫 피해와 자원은 그대로 둔다. 기존 검·막 흡수와 회피 규칙은 유지한다. 선행 작업은 없다.

**한계** · 들린 무릎과 접힌 뒷발, 견갑의 좁은 반사는 보인다. 투구와 어깨의 매끈한 곡면만으로 판금의 재질과 비례가 상용작 수준인지 판단하기 어렵다. 보행·질주·베기·점프 공격의 연속성, 보스 조형과 배경 깊이, 일반 탄의 접촉, 한글과 서사의 조화는 이번 장면으로 재평가하지 않았다. 재생음을 듣지 않아 소리의 무게와 음악은 미판정이다.

### 점프에서 내려오며 빔 가장자리에 닿을 때

**[0.99.0 · #296](https://github.com/SaehwanPark/eotbit/pull/296)** · 314틱에는 흰 심이 장화 아래를 지나 화면 오른쪽까지 이어진다. 한 틱 뒤 검사가 내려와 푸른 외피에 닿는다. 심은 같은 높이에서 끊기고 망토 뒤로 바닥의 원과 석판 이음매가 보인다.

| 314틱 · 접촉 없음 | 315틱 · 첫 피해 0.7 |
| --- | --- |
| ![장화 아래를 지나 오른쪽까지 이어진 수평 빔](../screenshots/beam23-level-314.png) | ![외피가 다리에 닿고 수평을 유지한 심과 외피가 함께 끝난 모습](../screenshots/beam23-level-315.png) |

M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 일반 타이틀에서 훈련장을 고르고 클릭으로 시점이 잠기는 것을 확인했다. 두 화면은 [시드 22의 같은 입력](../../tools/play/scenarios/beam-descent.json)을 수동 틱으로 한 번 재생해 얻었다.

[그려진 원통](../../src/shell/engine/inspectFrame.ts)의 양 끝 높이는 두 틱 모두 1.10m, 외피 반경은 0.80m였다. 315틱의 체표 접점 높이는 계산상 1.884m다. [입사 축에 투영한 끝](../../src/shell/visuals/beam.ts)은 z 4.910m로 검사 중심(z 5m)보다 발사점 쪽으로 약 9cm 앞이다. 체력은 89 → 88.3, 해방은 32였다. 처음부터 315틱까지 기록한 여덟 시점의 상태와 이벤트가 수정 전과 일치했다. 음소거 재생이라 실제 청감은 확인하지 않았다.

## 22차 · 2026-12-27 EST · v0.97.0 · 3ea165e

**앞으로 파고들 때 둘째 백탄도 지났는가?** 첫 탄이 투구 앞에서 사라져도 그 위에는 한 발이 더 있다. 옆의 흑탄은 망토를 지나 화면 아래로 이어진다. 정작 몸과 겹친 두 발은 어디로 빠졌는지 흔적이 없다.

| 119틱 · 중앙 백탄 둘 | 120틱 · 첫 회피 | 125틱 · 둘째 회피 |
| --- | --- | --- |
| [투구 왼쪽과 표적 아래에 겹쳐 다가오는 흰 원 두 개](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/evade22-119.jpg) | [투구 앞은 비고 후속탄 하나와 왼쪽 아래 회피가 남았다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/evade22-120.jpg) | [검사 앞이 비었고 회피 문구는 같다. 흑탄 둘은 하단까지 내려왔다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/evade22-125.jpg) |

**직접 관찰** · M3 Max, Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 훈련장 시드 1에서 Tab을 눌렀다 놓고 118틱 진행했다. W와 V를 함께 한 틱 누르고 놓았다. 탄 수는 6 → 5 → 4다. 120·125틱 모두 백탄에 대한 `EVADE`가 한 번씩 기록됐다. 각 피해 0, 체력 100, 대시 후 기력 80, 해방 0이다. 두 번째 결과는 남은 탄을 세면 알 수 있다. 시선이 머무는 투구 곁에는 두 번째 통과를 따로 알리는 신호가 없다.

**코드 대조** · [탄 처리](https://github.com/SaehwanPark/eotbit/blob/3ea165e3a1d2b78bbb081a3944fa0ce795056f62/src/simulation/barrage.ts#L171-L185)는 입사 법선과 색을 기록하고 회피한 탄도 즉시 지운다. [HUD](../../src/shell/ui/hud.ts)는 36틱 동안 최근 결과 하나를 보여 준다. [소리](../../src/shell/audio/cues.ts)는 두 사건에 각각 `step`을 지정한다. 두 소리가 귀로 나뉘는지는 미판정이다. 이번 결손은 대시 자체의 무적 시간 표시와 별개다.

**비교** · [이카루가](https://store.steampowered.com/app/253750/Ikaruga/)에서는 동색 탄을 받아들이는 것 자체가 선택이다. 엇빛은 흰칼로 백탄과 겹쳐도 막기와 회피의 보상이 갈린다. 흡수 때 검으로 모이는 빛과 반대로 회피 때는 몸 바깥으로 흘려보내면 같은 두 색으로 두 결과를 말할 수 있다. [엘든 링](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-starter-guide-tips-know-playing-the-game)의 방향 구르기처럼 몸이 움직인 방향은 읽혀도 그 동작 하나로 몇 발을 넘겼는지까지 드러나지는 않는다. [인왕 3](https://www.gamecity.ne.jp/manual/nioh3/eng/3300.html)의 순간 회피 성공은 무적 연장과 연속 회피로 이어진다. 엇빛에서 빛을 오래 끌면 같은 연장을 암시할 위험이 있다. [Nine Sols](https://store.steampowered.com/app/1809540/Nine_Sols/?l=english)의 횡화면 쳐내기와 달리 여기서는 적탄과 투구가 깊이 방향으로 포개진다. 옆 윤곽을 쓸 이유다.

외부작은 공식 안내·상점 설명으로 비교했다. 2026-12-27 EST 확인한 Steam 영어 누적 평가 표본은 [인왕 3](https://store.steampowered.com/app/3681010/3/?l=english&pubDate=20260212) 80%·5,148건(2026-02-05 출시), Nine Sols 95%·21,215건(2024-05-28 출시)이다. 색인 시점이 다르며 해당 연출에 대한 선호를 뜻하지 않는다.

**후속 [#292](https://github.com/SaehwanPark/eotbit/issues/292) · 두 번째 탄까지 스쳤음을 몸 곁에서 읽기** · 선행 작업은 없다. 실제 일반 적탄 회피마다 입사 쪽에서 어깨 옆으로 가는 빛을 잠깐 흘린다. 위 세 순간에서 첫 신호가 미리 뜨거나 뒤의 백탄을 가리거나 둘째가 첫째와 이어져 보이면 기각한다. 피격 반동이나 살아 있는 탄두를 만들지 않는다. 두 회피와 탄 수·자원, 무적 길이, 소리와 한글 안내는 유지한다.

**범위** · 회청색 바닥 위에 흰 원과 붉은 마름모가 분리되고 망토 주름 사이로 뒷발이 보인다. 투구 옆에 새 판이나 문자를 올릴 이유는 없다. 전진 한 동작만으로 신체 비례·보행·질주·베기·점프·공중 공격의 자연스러움이나 갑옷 재질의 상용작 동급 여부를 판단하지 않았다. 빔·실피격·막기, 보스와 배경의 규모, 서사와 음악, 사람의 오인과 선호도 미판정이다.

### 두 백탄이 어깨를 스친 순간

**[0.98.0 · #293](https://github.com/SaehwanPark/eotbit/pull/293)** · 첫 백탄이 사라지면서 청백색 선이 왼쪽 어깨 밖으로 휜다. 그 위로 다음 백탄의 둥근 테두리가 온전히 보인다. 둘째 탄이 투구와 겹치는 124틱에는 왼쪽 선이 걷히고 오른팔 뒤의 [대시 잔상](#어깨-뒤의-빛이-사라지는-순간)은 남아 있다. 한 틱 뒤 둘째 탄도 사라지고 왼쪽에 새 선이 생긴다.

| 회피 직전 | 회피 판정 |
| --- | --- |
| [119틱, 투구 앞과 그 위에 백탄 두 발이 보이고 왼쪽 어깨 밖은 비어 있다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/evade22-pass-119.png) | [120틱, 왼쪽 어깨를 스치는 선과 그 위에 남은 백탄](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/evade22-pass-120.png) |
| 119틱 · 적탄 6발, 대시 시작 | 120틱 · 5발, 첫 백탄 회피 |
| [124틱, 투구와 둘째 백탄이 겹치고 왼쪽 선은 사라졌다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/evade22-pass-124.png) | [125틱, 둘째 백탄이 사라진 뒤 어깨 밖으로 새로 휘는 빛](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/evade22-pass-125.png) |
| 124틱 · 5발, 첫 빛 소멸 | 125틱 · 4발, 둘째 백탄 회피 |

M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 일반 타이틀에서 훈련장을 골랐다. 경량 셸이 시점 잠금을 거부해 같은 버전의 Chromium 본체에서 클릭으로 잠금을 확인했다. 위 네 장은 경량 셸에서 [훈련장 시드 1, Tab 고정 후 118틱, W와 V 한 틱 뒤 해제](../../tools/play/scenarios/projectile-evade.json)를 한 번 재생한 결과다.

120·125틱에 각각 피해 0의 `EVADE`가 한 건씩 기록됐다. 두 탄 모두 백색이고 입사 법선이 거의 (0, 0, −1)이어서 [같은 쪽으로 빛이 흐른다](../../src/shell/visuals/projectileEvade.ts). 네 시점 모두 체력 100, 기력 80, 해방 0, 흡수량 0이었다. 음소거 재생이라 두 `step` 소리가 실시간으로 구별되는지는 확인하지 않았다. 흑탄과 측면 입사, 사람의 체감도 미판정이다.

## 21차 · 2026-12-27 EST · v0.96.0 · d8836fd

**검사가 어디서 발을 뗐고, 언제부터 다시 맞을까?** 고정한 적을 보며 왼쪽으로 한 번 피했다. 오른발 아래 흰 먼지와 바닥 마름모를 보면 출발점을 짚을 수 있다. 그런데 청록색 잔상 세 겹은 첫 순간부터 그보다 오른쪽까지 뻗는다.

| 11틱 · 첫 이동 | 25틱 · 무적 마지막 | 26틱 · 대시 중 무적 종료 |
| --- | --- | --- |
| [뒷발과 돌바닥의 흰 마름모 너머까지 뻗은 청록색 덩어리](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/dodge21-11.jpg) | [검사가 일어서는 동안에도 세 겹이 오른팔과 장화 사이를 채운다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/dodge21-25.jpg) | [검과 망토는 움직이고 청록색 세 겹만 사라졌다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/dodge21-26.jpg) |

**직접 관찰** · M3 Max, Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 훈련장 시드 1에서 Tab을 눌렀다 놓고 10틱 대기, A와 V를 함께 한 틱 누른 뒤 놓았다. x는 0 → −0.532 → −3.403 → −3.457m, 기력은 100 → 80이다. 26틱에도 DODGE가 이어졌다. D와 V로 반대쪽을 확인해도 첫 이동은 0.532m였다.

[감사 당시 잔상](https://github.com/SaehwanPark/eotbit/blob/d8836fd9cedb4c531c6b4b2d01083fc9657c9c9e/src/shell/visuals/swordsman.ts#L84-L150)은 높이 1.22m의 칠각기둥 모양 세 개를 현재 몸에서 0.4·0.8·1.2m 뒤에 놓는다. 첫 틱에 마지막 중심은 출발점 너머 0.668m다. 감속해서 한 틱에 5cm 남짓 가기 직전에도 간격은 같다. 기울어진 견갑과 벌어진 장화, 길게 당겨지는 망토 사이로 평평한 면이 겹쳐 몸의 어느 부분이 지나갔는지 읽기 어렵다. 반면 [방어 판정](../../src/domain/combat/defense.ts)의 0.25초 경계는 화면에서 또렷하다. 이 장면에 날아온 탄은 없었다.

**비교** · [엘든 링의 방향 구르기](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-starter-guide-tips-know-playing-the-game)는 몸의 회전으로 이동 종류를 구분할 수 있지만 구르는 모습만으로 무적이 끝나는 틱을 특정하기는 어렵다. [인왕 3의 안개](https://www.gamecity.ne.jp/manual/nioh3/eng/3300.html)는 근처 적의 주의를 끄는 분신까지 만든다. 엇빛의 잔상에는 별도 몸이나 유인 판정이 없다. [Nine Sols](https://store.steampowered.com/app/1809540/Nine_Sols/?l=english)의 손그림 횡화면은 돌진과 쳐내기의 방향을 한 평면에서 보여 줄 수 있다. 등 뒤에서 보는 엇빛에서는 뒤로 날리는 망토와 다리 사이의 여백이 그만큼 중요하다.

2026-12-27 EST에 확인한 Steam 영어 누적 평가 표본은 [인왕 3](https://store.steampowered.com/app/3681010/Nioh_3/) 80%·5,148건(2026-02-05 출시), Nine Sols 95%·21,215건(2024-05-28 출시)이다. 색인 시점이 다르며 외부 작품은 공식 설명과 상점 자료로만 비교했다.

**후속 [#289](https://github.com/SaehwanPark/eotbit/issues/289) · 지나온 자리로 무적 구간을 보여 주기** · 어깨나 옷자락이 실제로 움직인 구간을 따라 칼과 같은 색의 가는 빛을 남긴다. 첫 이동은 짧게, 감속할 때는 뒷발과 바닥이 드러나게 한다. 위 세 순간만 비교한다. 출발점 너머에 별도 덩어리가 생기거나 11·25틱에 무적을 읽을 수 없거나 26틱에 빛이 남으면 기각한다. 선행 작업은 없다. 기존 이동·기력·접촉 판정과 소리, 한글 안내를 유지한다.

**범위** · 원과 마름모는 흡수할 탄과 노릴 적을 구분하는 데 쓰인다. 이카루가에서 참고한 기하의 절제는 이런 구분에 남기고, 갑옷 옆에 반복되는 각진 면부터 덜어 낸다. 이 화면에서는 투구의 둥근 반사와 망토 주름을 확인했다. 보행·질주·베기·점프·내려치기의 연속성, 신체 비례와 재질의 상용작 동급 여부, 보스와 배경의 규모·색, 적탄과 빔의 실접촉, 음악과 충격음의 무게, 사람의 오인과 선호는 이번에 판정하지 않았다.

**20차 확인** · 일반 주소에서 훈련장을 선택하고 I를 열어 먼 한 적과 가까운 여럿의 차이를 읽었다. 위와 별도로 시드 1에서 아래 두 입력을 4.5m까지 재현했다. 447틱 ‘고정한 적만’과 ‘근접 부채꼴’, 448틱 양쪽 해방 100 → 0, 고정 457틱 피해 960과 자유 466틱 빗나감을 확인했다.

### 어깨 뒤의 빛이 사라지는 순간

**[0.97.0 · #290](https://github.com/SaehwanPark/eotbit/pull/290)** · 첫발을 떼면 흰 먼지가 출발점에 남는다. [가는 빛](../../src/shell/visuals/dodgeTrail.ts)은 오른쪽 어깨를 따라 짧게 휘고, 몸을 일으킬 때 장화 아래로 돌바닥의 흰 선이 드러난다. 26틱에는 검과 바닥에 비친 검빛은 그대로 보이고 어깨의 빛만 사라진다.

| 11틱 · 첫 이동 | 25틱 · 무적 마지막 | 26틱 · 무적 종료 |
| --- | --- | --- |
| [흰 먼지 위쪽에서 끝나는 짧은 청록색 선](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/dodge21-trail-11.png) | [오른쪽 견갑 뒤로 휜 빛과 그 아래 드러난 장화와 돌바닥](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/dodge21-trail-25.png) | [대시가 이어지는 동안 어깨의 빛만 걷힌 모습](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/dodge21-trail-26.png) |
| 검사 x = −0.532m. 잔상은 −0.532~0m. | 검사 x = −3.403m. 잔상은 −3.150~−2.625m. | 검사 x = −3.457m. 잔상 없음. |

M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 일반 타이틀에서 훈련장을 선택하고 클릭으로 시점을 잠갔다. 위 세 장은 수동 틱 훈련장 시드 1에서 [Tab 고정 후 10틱, A와 V 한 틱 뒤 해제](../../tools/play/scenarios/dodge-trail.json)를 한 번 재생한 기록이다. [같은 화면의 양쪽 가장자리 좌표](../../src/shell/engine/inspectFrame.ts)로 잔상의 x 범위를 확인했다. 기력은 100에서 80으로 줄었다. 26틱에도 대시는 이어졌고 경과 시간은 0.25초였다. 이 구간에는 탄과 빔이 없어 실접촉은 확인하지 않았다.

## 20차 · 2026-12-27 EST · v0.95.0 · 19d8330

**해방 100을 모았다. 저 거리에서 F를 쓰려면 앞으로 뛰어야 할까?** 훈련장의 흑색 기체까지 4.5m다. 검을 든 채 뒤로 물러났다. 두 화면 모두 오른쪽 아래에 금빛 F와 ‘참격’이 보인다.

| 표적 고정 유지 | Tab으로 해제 |
| --- | --- |
| [447틱, 적 중앙에 흰 마름모가 겹치고 검사가 뒤로 걷는다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/slash20-locked.jpg) | [447틱, 검사가 카메라 쪽을 향하고 F 참격은 그대로다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/slash20-free.jpg) |
| 457틱 SLASH_HIT · 피해 960, 적 체력 208 → 0 | 466틱 SLASH_MISSED · 적 체력 208 유지 |

**직접 관찰** · M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 일반 Vite 루트에서 훈련장을 선택하고 I로 읽은 반격 설명은 ‘F 근접 참격’이다. 별도 수동 틱 훈련장 시드 1에서 [고정](../../tools/play/scenarios/slash-far.json)과 [해제](../../tools/play/scenarios/slash-free.json)의 입력을 사용했다. 411틱 쳐내기 뒤 우클릭을 놓고 S 36틱, 해제 쪽만 후퇴 시작 때 Tab. 두 경우 모두 검사 z=8, 기체 z=3.5에서 S를 놓고 448틱에 백검 F를 썼다. 해방은 모두 0이 됐다.

**왜 빗나갔나** · 고정을 풀면 몸도 돌아선다. 그러나 [참격 시작](../../src/simulation/releaseRuntime.ts) 때 자유 시점은 카메라 방향을 쓴다. 정면을 정확히 겨눠도 [날 길이 2.85와 판정 반경 0.82](../../src/domain/combat/constants.ts)를 합쳐서는 닿지 않는다. 반대로 고정하면 거리 검사 없이 그 한 기체에만 판정한다. [README](../../README.md)는 이 교환을 설명한다. [15차의 칼금](impact.md#검이-첫-파편을-지날-때)은 해방을 쓴 뒤에야 보인다.

**비교** · [인왕 3 공식 조작 안내](https://www.gamecity.ne.jp/manual/nioh3/eng/3100.html)는 고정을 카메라 중심에 적을 두는 기능으로 설명하고, 수호령 기술의 사용 가능 여부는 아이콘의 빛으로 알린다. 이 둘만으로 기술의 사거리까지 알 수는 없다. 엇빛에서는 고정이 공격 범위 자체를 바꾼다. [Nine Sols](https://store.steampowered.com/app/1809540/Nine_Sols/?l=english&queue=1)의 횡화면에서는 받아친 뒤 적까지 남은 가로 간격을 볼 수 있다. 여기서는 Tab만 눌러도 시야의 기울기와 바닥 원의 폭이 달라진다. 화면상의 칼끝과 적 사이 간격에 맡기기 어렵다.

2026-12-27 EST에 확인한 Steam 영어 누적 평가 표본은 [인왕 3](https://store.steampowered.com/app/3681010/Nioh_3/) 80%·5,125건(2026-02-05 출시), Nine Sols 95%·21,170건(2024-05-28 출시)이다. 색인 시점은 서로 다르다. 외부 작품은 공식 자료로만 비교했다. 실제 사용자의 오인 빈도와 선호는 미판정이다.

**후속 [#286](https://github.com/SaehwanPark/eotbit/issues/286) · 해방을 쓰기 전에 한 적과 가까운 여럿 중 고르기** · 기존 F 자리에서 고정 시 ‘한 적’, 해제 시 ‘근접 부채꼴’의 차이를 읽히게 하고 [I 도움말](../../index.html)에 고정하면 멀리 있어도 닿는다는 점을 담는다. 금빛은 계속 사용 가능 여부만 뜻한다. 위 두 장에서 입력 전에 구별되고 같은 결과가 유지되면 충분하다. 빗나갈 수 있는 자유 참격을 비활성화하거나 고정이 명중을 보장한다고 쓰면 기각한다. 선행 작업은 없다. 판정·비용·보스 추천·타격 연출은 유지한다.

청록 원 셋과 붉은 마름모 하나가 갈리고, 흰 고정점은 적의 색을 남긴다. 이카루가에서 참고한 형태와 색의 절제를 지키려면 여기에 사거리 원을 더할 이유가 없다. 견갑의 좁은 반사광과 갈라진 망토 자락은 보이지만 두 정지 화면으로 보행의 무게나 재질의 상용작 동급 여부를 판정하기 어렵다. 점프·베기 동작의 연속성, 보스와 배경의 규모, 빔과 적탄 접촉, 청감은 이번에 재평가하지 않았다.

### 참격을 쓰기 직전

**[0.96.0 · #287](https://github.com/SaehwanPark/eotbit/pull/287)** · 두 화면 모두 해방 100, 적까지 4.5m다. 금빛 키는 지금 해방할 수 있다는 뜻이다. [F 옆 문구](../../src/shell/ui/hud.ts)는 [발동할 때](../../src/simulation/releaseRuntime.ts)와 같은 표적 고정 상태를 읽는다. 고정을 풀어도 F를 쓸 수 있고, 빗나가도 해방은 소모된다.

| [고정 유지](../../tools/play/scenarios/slash-far.json) · 447틱 | [Tab으로 해제](../../tools/play/scenarios/slash-free.json) · 447틱 |
| --- | --- |
| [흰 고정점과 금빛 F 옆의 ‘고정한 적만’](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/slash20-cue-locked.png) | [고정점이 사라지고 금빛 F 옆에 ‘근접 부채꼴’이 뜬다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/slash20-cue-free.png) |
| 457틱에 그 적에게만 칼금이 생겼다. `SLASH_HIT` 피해 960, 체력 208 → 0. | 466틱에 부채꼴 너머로 적이 남았다. `SLASH_MISSED`, 체력 208 유지. |

같은 M3 Max에서 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high로 확인했다. 경량 셸이 시점 잠금을 거부해 같은 버전의 Chromium 본체를 사용했다. 일반 타이틀 → 훈련장 → 클릭으로 시점을 잠근 뒤 Tab으로 고정하고 다시 풀어도 E와 F의 위치는 그대로였다. [I 도움말의 ‘해방’](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/slash20-guide.jpg)에서 멀리 있는 적 하나와 가까운 여럿을 고르는 법을 읽었다.

두 화면은 별도 수동 틱 훈련장 시드 1에서 위와 같은 입력으로 재생했다. [재생 기록](../../src/app/playtest.ts)에 447틱의 문구와 해방 가능 표시를 남겼다. 두 경우 모두 448틱에 백검 F가 발동해 해방이 100에서 0으로 줄고 키의 금빛이 꺼졌다. 사람의 오인 빈도와 선호는 미판정이다.

## 19차 · 2026-12-27 EST · v0.94.0 · 22db2a8

**흰 원을 보고 지금 검을 바꾸면 기력이 돌아올까?** 흑색 드론을 벤 뒤 검을 바꾸면 다음 약공격의 상성 이득을 놓친다. 그 대신 즉시 움직이고 기력을 되찾을 수 있을 때가 있다. 아래 장면에서 그 대가는 이미 사라졌다.

[54틱, 두 발을 둘러싼 흰 원과 왼쪽 아래 Shift · 칼 바꾸기. 상시 조작표의 Shift와 별개다.](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/rhythm19-54.jpg)

**직접 관찰** · Apple M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 일반 Vite 루트에서 훈련장을 선택하고 클릭으로 캔버스 시점 잠금까지 확인했다. 아래 경계는 별도 수동 틱 훈련장 시드 2026에서 [첫 베기 입력](../../tools/play/scenarios/saber-first.json)으로 비교했다. W+V 35틱 뒤 둘을 놓고 36틱 좌클릭, 42틱 백검으로 40 피해. 다른 입력 없이 각 화면 직후 왼쪽 Shift를 한 번 눌렀다.

| 입력 전 완료 틱 | 전환 안내와 내부 기력 | 다음 틱의 결과 |
| --- | --- | --- |
| 53 | Shift · 칼 바꾸기, rhythmReady 참, 64.4 | 54틱 흑검, 기력 76.4, 이동 가능 |
| 54 | Shift · 칼 바꾸기, rhythmReady 참, 64.4 | 55틱 흑검, 기력 64.4, 1격 후딜 유지 |

**원인** · [도움말](../../index.html)은 흰 원을 기력 회복과 연결한다. 0.94.0의 [검의 원](https://github.com/SaehwanPark/eotbit/blob/3c9608f8ed7cc8d0ca1ec12fec69d0857748b205/src/shell/visuals/saberMotion.ts#L46-L50)과 [임시 문구](https://github.com/SaehwanPark/eotbit/blob/3c9608f8ed7cc8d0ca1ec12fec69d0857748b205/src/shell/ui/hud.ts#L296)는 모두 [현재 틱의 판정](../../src/simulation/fighter.ts)을 쓴다. [첫 적중 뒤 12틱까지](../../src/domain/combat/player.ts)라는 규칙상 54틱에 처리한 전환은 성공한다. 그 틱의 화면이 나온 뒤에는 빨라도 13틱째다. [기존 계약](../../src/tests/simulation/rhythm.test.ts)도 마지막 순간의 참과 다음 틱의 일반 전환을 함께 허용한다. 판정 오류로 분류하지 않는다.

**후속 [#283](https://github.com/SaehwanPark/eotbit/issues/283)** · [검 사양](../17-saber.md)의 판정 시각과 표시 시각을 구분한다. 지금부터 다음 입력으로 회복할 수 있는 동안만 두 신호를 함께 보인다. 마지막에만 닫고, 선딜이나 쿨타임 중 미리 켜지 않는다. 53틱에 남고 전환하지 않은 54틱에 둘 다 사라지며 위 두 결과가 유지되는지 확인한다. 상시 조작표와 성공 후 색 파동은 남긴다. 입력 버퍼·상성·보상·음향은 유지한다. 선행 작업은 없다. 차이는 한 틱이며 실시간에 몇 명이 이를 보고 오판하는지는 미판정이다.

**비교와 보류** · 2026-12-27 EST 공식 안내를 확인했다. [인왕 3](https://www.gamecity.ne.jp/manual/nioh3/eng/9100.html)은 사무라이의 공격 뒤 잔심으로 기력을 일부 돌려준다. 이 설명으로 신호의 마지막 프레임을 판단할 수 없다. 엇빛에서는 회복에 실패해도 다음 방어에 쓸 색까지 바뀐다. [Nine Sols](https://store.steampowered.com/app/1809540/Nine_Sols/?l=english)의 횡화면 받아치기와 달리 등 뒤에서 정면 적과 양발을 함께 본다. 여기서는 흰 원 안에 두 발이 벌어지고 푸른 망토의 주름과 어깨 금속광이 갈린다. 드론의 붉은 마름모와 청백색 원을 가릴 새 글자나 섬광은 필요 없다. 상성을 단순한 도형으로 읽히게 하는 이카루가의 기준을 시간에도 적용한다.

Steam 영어 누적 평가는 Nine Sols(2024-05-28) 95%·21,215건, [인왕 3](https://store.steampowered.com/app/3681010/Nioh_3/?l=english)(2026-02-05)은 새 표본을 확인하지 못해 같은 날 16차의 80%·5,151건을 인용한다. 외부작을 직접 조작하지 않았다. [엘든 링과 비교한 보행·검 자세](form10-result.md), [탄과 빔의 접촉](#앞으로-지킬-접촉-규칙), [보스·공간·한글·악곡](aesthetics.md)은 기존 기록으로 한정한다. 이번 정지 화면에서 동작의 매끄러움, 재질의 동급 여부, 소리의 구별이나 사람의 선호를 판정하지 않는다.

### 흰 원이 닫히는 순간

**[0.95.0 · #284](https://github.com/SaehwanPark/eotbit/pull/284)** · 두 화면 모두 백검으로 흑색 드론을 벤 뒤다. 발밑의 흰 원과 조작표 위의 임시 안내만 함께 사라진다. 바닥에 새긴 두 줄과 조작표의 Shift는 그대로 남는다.

| 53틱 · 다음 전환으로 회복 가능 | 54틱 · 아직 검을 바꾸지 않은 경우 |
| --- | --- |
| [두 발을 감싼 흰 원과 왼쪽 아래의 Shift 안내](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/rhythm19-cue-53.jpg) | [흰 원과 임시 안내가 사라지고 하단 조작표는 남아 있다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/rhythm19-cue-54.jpg) |
| 직후 Shift → 54틱에 흑검, 기력 64.4→76.4, 이동 가능. 붉은 파동과 ‘전환 성공 · 기력 +12’가 뜬다. | 직후 Shift → 55틱에 흑검, 기력 64.4, 1격 후딜 유지. 성공 파동과 문구는 없다. |

위와 같은 M3 Max와 창 없는 Chromium 159.0.8154.6, 1280×720 DPR 1 high에서 일반 타이틀 → 훈련장 → 클릭으로 시점 잠금을 확인했다. 두 화면은 별도 수동 틱 훈련장 시드 2026에서 위와 같은 입력으로 42틱에 처음 맞힌 뒤 각각 재현했다. 두 화면 모두 `rhythmReady`는 참이고, [`rhythmCueReady`](../../src/simulation/fighter.ts)는 53틱에만 참이다. [Web Audio에서 재생을 확인한 결과](../../tools/play/audioProbe.ts) 두 경우에 각각 성공음과 일반 전환음이 한 번씩 시작됐다. 실제 청감과 사람의 오인 빈도는 미판정이다.

## 18차 · 2026-12-27 EST · v0.93.0 · 74f072a

**거리를 좁혀야 할까, 더 일찍 검을 들어야 할까?** 바로 앞 흑색 드론을 향해 흰칼을 들었다. 기력이 78에서 64로 줄고 칼끝이 내려왔지만 이번에는 아무리 가까이 있어도 맞힐 수 없었다. 발이 먼저 닿아 가격할 순간 자체가 사라졌다.

| 80틱 · 검을 당긴 마지막 순간 | 84틱 · 예정 시점이 지난 뒤 | 87틱 · 다시 수평으로 |
| --- | --- | --- |
| [투구 오른쪽으로 비스듬히 선 흰칼](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form18-80.jpg) | [드론 옆으로 내려온 검끝과 굽힌 무릎](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form18-84.jpg) | [검이 허리 높이로 돌아왔지만 막기는 아직 시작되지 않았다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form18-87.jpg) |

**직접 조작** · M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 일반 Vite 루트 → 새 게임 보통 → Enter로 도입 생략 → 클릭으로 시점 잠금. 들머리에서 Space 약 570ms 뒤 좌클릭하자 기력 86과 오른쪽으로 든 흰칼이 보였다. 빈 들판에서는 명중 여부를 판정하지 않았다.

**위 세 장은 별도 훈련장** · 시드 2026, [기존 입력](../../tools/play/scenarios/saber-plunge.json)처럼 W+V 39틱 뒤 둘을 놓고 40틱에 Space. 좌클릭을 54틱에서 77틱으로 늦추고 Shift 없이 81틱부터 우클릭을 유지했다. 77틱 ATTACK_START → 80틱 준비 중 → 81틱 LAND와 동시에 이동 상태 → 90틱 적 일제사격 → 93틱 GUARD_START. 정면 적 체력은 208 그대로였고 MELEE_HIT는 없었다. [앞서 54틱에 누른 기록](form10-result.md)은 60틱에 56을 깎았다.

[내려치기 시작](https://github.com/SaehwanPark/eotbit/blob/74f072a073161d557c8d6611493822c410a331e4/src/simulation/fighter.ts#L264-L285) 때 기력 14를 쓰고 첫 가격은 6틱 뒤인 83틱으로 정한다. 그 전에 [착지](https://github.com/SaehwanPark/eotbit/blob/74f072a073161d557c8d6611493822c410a331e4/src/simulation/fighter.ts#L300-L310)가 공격을 닫아 [타격 검사](https://github.com/SaehwanPark/eotbit/blob/74f072a073161d557c8d6611493822c410a331e4/src/simulation/worldRuntime.ts#L245)에 들어갈 수 없다. 그래도 착지 후 12틱은 막지 못한다. 적이 사거리 밖이라서 헛친 경우와 다음 시도에서 고칠 입력이 다르다.

**후속 [#280](https://github.com/SaehwanPark/eotbit/issues/280)** · [팔을 거두는 보간](https://github.com/SaehwanPark/eotbit/blob/74f072a073161d557c8d6611493822c410a331e4/src/shell/visuals/airStroke.ts#L145-L172)은 이미 있다. 문제는 그동안에도 밝은 날이 위에서 아래로 움직인다는 점이다. [공중 휘두르기 음](https://github.com/SaehwanPark/eotbit/blob/74f072a073161d557c8d6611493822c410a331e4/src/shell/audio/cues.ts#L111-L112)도 첫 가격에 앞서 시작 이벤트에서 선택한다. [I 도움말](https://github.com/SaehwanPark/eotbit/blob/74f072a073161d557c8d6611493822c410a331e4/index.html#L162-L165)은 비용까지 설명하지만 발이 먼저 닿으면 베지 못한다는 단서는 없다.

착지 직전까지 준비 중이었을 때만, 검을 가슴 쪽으로 당겨 날의 하강을 끊고 무릎이 무게를 받는 순간 바람 소리도 짧게 닫아 본다. 도움말에는 ‘발이 닿기 전에 베도록 일찍 누르세요’ 정도로 잇는다. 빈 곳에서 끝까지 벤 궤적과 위 장면을 무음으로 구별할 수 없거나, 소리를 켰을 때 착지가 타격처럼 들리면 기각한다. [정상 내려치기](form10-result.md)와 [드론의 혼합 전조](form11.md)를 보존한다. 시간과 비용, 전환, 막기, 흑백 판정은 그대로 둔다. 별도 선행 작업은 없다.

**비교 근거** · 2026-12-27 EST에 확인한 공식 설명과 기존 사진 관찰이다. 외부 작품의 착지 취소 동작을 직접 시험하지 않았다.

- [엘든 링](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-starter-guide-tips-know-playing-the-game)은 점프 공격의 자세 붕괴와 낙하 중 공격을 구별해 설명한다. 그 설명만으로 마지막 입력 시점은 알 수 없다. [사진 속 벌어진 팔다리와 무기의 삼각형](form10.md#검을-든-몸)은 상대 쪽에서 본다. 엇빛의 등 뒤에서는 어깨 밖의 흰칼과 왼쪽 망토가 벌어질 때는 선명하지만, 공격을 접는 팔은 몸통 뒤로 사라진다. 검끝이 그 차이를 보여 줘야 한다.
- [인왕 3](https://www.gamecity.ne.jp/manual/nioh3/eng/9100.html)은 공격 후 잔심으로 소모한 기력을 일부 되찾는다. 엇빛은 첫 적중이 있어야 전환으로 보상받는다. 기력만 줄면 간격과 시기 중 무엇을 고칠지 남지 않는다. [Nine Sols](https://store.steampowered.com/app/1809540/Nine_Sols/?l=english)의 받아치기 중심 횡화면과 달리 여기서는 손목 바로 뒤에 적의 흰 구와 붉은 모서리가 모인다. 그 틈에 실패 문구나 새 섬광을 넣으면 다음 막기의 근거가 가려진다.
- Steam 영어 누적 표본은 Nine Sols(2024-05-28 출시) 95%·21,215건이다. [인왕 3](https://store.steampowered.com/app/3681010/Nioh_3/?l=english)(2026-02-05 출시)은 연령 확인으로 같은 날 16차 기록 80%·5,151건을 인용한다. 이 수치로 동작 선호를 추정하지 않는다.

**조형과 한계** · 들머리의 낮은 청회색 산등성이 위로 두 기둥 사이만 밝다. 비석의 빈 마름모와 검의 빛이 ‘저물지 않는 해’를 이어 준다. 훈련장에서는 둥근 투구와 넓은 견갑이 손을 덮지만 망토의 긴 주름과 장화 사이에는 틈이 남는다. [기존 보행·질주와 지상 베기](form10-result.md)의 지지발과 달리 여기서 체중을 읽을 곳은 착지하는 두 무릎이다. 이 거리에서 새 각짐이나 재질 파손을 특정하지 못했다. 2026년 상용작과의 인체 비례·폴리곤·텍스처 동급 여부, 보스와 빔 접촉·회피의 새 결함, 실제 청감과 사람의 오인은 미판정이다.

### 발이 먼저 닿았을 때

**[0.94.0 · #281](https://github.com/SaehwanPark/eotbit/pull/281)** · 검끝이 어깨 위에 남으면 다음 점프에서 더 일찍 좌클릭한다. 허리 옆까지 내려왔다면 거리를 좁혀 본다. 왼쪽과 가운데는 모두 81틱에 착지한 뒤 3틱이 지난 모습이다.

| 84틱 · 발이 먼저 닿음 | 84틱 · 허공을 끝까지 벰 | 90틱 · 검을 거둔 뒤 일제사격 |
| --- | --- | --- |
| [오른쪽 어깨 곁에 선 칼날과 깊게 굽힌 무릎](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form18-fold.jpg) | [오른쪽 허리 옆으로 내려간 검끝](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form18-miss.jpg) | [검이 오른쪽으로 빠지고 드론 앞에서 혼합탄이 출발한다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form18-volley.jpg) |

- [x] **거둠** · 위와 같은 M3 Max, Chromium 159, 1280×720 DPR 1 high에서 [77틱에 누른 입력](../../tools/play/scenarios/saber-fold.json)을 재생했다. 기력 표시는 78→64, 정면 드론 체력은 208 그대로다. 84틱에 오른쪽 골반 관절이 지면에서 52cm까지 낮아지고 날이 위로 선다. 같은 틱의 검끝은 [수정 전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form18-84.jpg) (801, 425)에서 (689, 305)px로 옮겨졌다. 잔상과 불꽃은 없었다.
- [x] **헛침** · 훈련장 2026에서 접근을 생략하고 40틱에 Space, 70틱에 좌클릭했다. 76~80틱에 잔상을 남기며 벴다. 84틱에 검끝은 날 밑동보다 44cm 아래에 있었다. 앞 장면에서는 149cm 위였다. 녹음을 듣기 전에 두 자세가 구별됐다.
- [x] **막기** · 가까운 드론의 [흰 구와 양옆 흑팔면체](form11.md#날개-안쪽의-다섯-발)가 84·87틱에 보였다. 90틱에 탄이 나올 때 검은 오른쪽으로 빠졌다. 81틱부터 우클릭해도 92틱까지 회복 중이었고 93틱에 검이 왼쪽으로 넘어가며 방어 원이 나타났다.
- [x] **효과음** · 훈련장 Web Audio에서 77틱 준비음 → 81틱 거둠 → 90틱 백탄, 헛침에서는 70틱 준비음 → 76틱 휘두르기 순으로 시작했다. 고정 틱을 묶어 진행한 훈련장에서는 소리의 순서만 판단했다. 일반 주소에서 새 게임 보통 → 도입 생략 → 시점 잠금 → I 도움말 → 다시 잠금까지 거쳤다. 경량 셸에서 잠금이 실패해 같은 버전의 Chromium 본체를 창 없이 썼다. [들머리의 실시간 녹음](../saber-sfx/form18-landing.wav)은 점프 약 0.6초 뒤 좌클릭한 Web Audio 출력이다. 검의 지속음 위에서 바람이 짧게 닫혔다. 금속성 적중음은 들리지 않았다. 배경음악은 끄고 녹음했다.

[정상 명중](form10-result.md#정점에서-검을-내리칠-때)은 기존 기록만 대조했다. 54틱에 눌러 60틱에 피해 56, 65틱에 전환, 93틱에 막기가 성립한 경우다. 이번 판본은 공중 준비음을 바꾸고 첫 가격 틱에 맞으면 기존 접촉음을 남긴다. 사람의 첫 시도와 오인 빈도는 미판정이다.

## 17차 · 2026-12-27 EST · v0.92.0 · eecb5f6

**금빛 고리를 보고 옆으로 피하려면 언제부터 달리기를 멈춰야 할까?** 바람길에 닿았을 때 기력이 15 남았다. 방향을 바꿔 V를 다시 누르자 검사는 오른쪽으로 계속 달렸다. 대시 한 번에 필요한 기력은 이미 지나쳤다.

[체력 100, 기력 15. 앞에는 돌격 고리, 발뒤에는 흰 탄이 겹친다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form17-ring.jpg)
[체력 82, 기력 12. 오른발을 뻗고 뒤로 먼지가 흩어진다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form17-run.jpg)

**직접 조작** · M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 일반 Vite 루트 → 새 게임 보통 → Enter로 도입 건너뛰기 → 클릭으로 시점 잠금. 자유 시점에서 W 약 1.6초 뒤 V를 더해 기력 15에서 둘을 놓고 D를 눌렀다. 위 화면을 찍고 HUD를 읽자 이미 체력 82, 기력 15였다. 그 뒤 D를 유지하며 V를 다시 누르고 약 225ms 뒤 아래 화면을 찍었다. **18 피해는 두 번째 V보다 먼저 들어왔다.** 어느 공격이 맞았는지, 더 일찍 눌렀다면 피했을지는 미판정이다.

**후속 [#276](https://github.com/SaehwanPark/eotbit/issues/276)** · [대시](https://github.com/SaehwanPark/eotbit/blob/eecb5f677ef95b6e38645b07b32b709397b26131/src/simulation/fighter.ts#L339)는 기력이 [비용 20](https://github.com/SaehwanPark/eotbit/blob/eecb5f677ef95b6e38645b07b32b709397b26131/src/domain/combat/constants.ts#L53)을 넘어야 나간다. [질주](https://github.com/SaehwanPark/eotbit/blob/eecb5f677ef95b6e38645b07b32b709397b26131/src/simulation/fighter.ts#L409)는 그 아래에서도 같은 키로 초당 12를 쓰며 회복을 미룬다. 화면에서 달리는 자세와 줄어드는 기력은 모두 입력에 반응한다. 그런데 다음 무적 회피에 쓸 몫을 얼마나 남겨야 할까? 바로 아래 해방 막대에는 경계선이 있고 기력에는 없다. [도움말](https://github.com/SaehwanPark/eotbit/blob/eecb5f677ef95b6e38645b07b32b709397b26131/index.html#L131)도 대시에서 질주로 잇는 법만 알려 준다.

기존 기력 막대에서 한 번의 대시 비용에 작은 눈금을 두고 잔량이 그 선을 넘을 때만 눈금을 밝히는 안을 먼저 본다. I 도움말에 눈금의 뜻을 연결한다. 기력 숫자를 가리고 질주와 회복을 한 번 이어 봤을 때 두 방향 모두 경계를 읽어야 한다. 정확히 20에서도 밝거나, 무적이 이미 시작됐다는 신호처럼 보이거나, 금빛 고리에서 눈을 떼게 한다면 기각한다. 탈진이나 해방 키의 상태와는 독립된 판단이다.

**비교 근거** · 2026-12-27에 공식 조작 설명과 배포 자료를 대조했다. 외부 게임을 직접 조작하지 않았다.

- [엘든 링의 이동 안내](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-starter-guide-tips-know-playing-the-game)에서 방향을 주고 같은 버튼을 누르면 구르고 유지하면 달린다. 입력 수를 줄이는 대신 한 버튼의 뜻을 동작으로 구별해야 한다. 엇빛은 대시 뒤 곧장 질주로 이어지므로 누르는 길이만 알아서는 다음 대시를 계획하기 어렵다. [인왕 3의 기력 안내](https://www.gamecity.ne.jp/manual/nioh3/eng/9100.html)는 거리를 벌리고 공격과 방어를 쉬라는 회복 방법까지 짚는다. 엇빛에서는 거리를 벌리는 중에도 V를 놓아야 한다. 두 작품에 같은 눈금이 있다는 주장은 아니다.
- [Nine Sols](https://store.steampowered.com/app/1809540/Nine_Sols/?l=english)의 받아치기 중심 설계와 [15차에서 본 39~42초](#15차--2026-12-27-est--v0900--d27045a)에서는 횡으로 뻗은 궤적을 따라 반격 방향을 볼 수 있다. 여기서는 흰 탄이 종아리를 덮어도 양 뿔과 금색 원은 남는다. 이 구도에 발밑 경고를 더하면 다시 탄과 겹친다. Steam 영어 누적 표본은 Nine Sols(2024-05-28 출시) 95%·21,215건이다. 인왕 3(2026-02-05 출시)은 연령 확인으로 재조회하지 못해 같은 날 16차의 80%·5,151건을 인용한다. 평가 수치로 특정 UI의 효과를 추정하지 않는다.

**조형과 범위** · 옆에서 보니 어깨판에 좁은 빛이 층층이 맺히고, 뒤로 접힌 정강이와 흩날리는 천이 진행 방향을 남긴다. 전경의 검은 장갑과 손잡이는 한 덩어리로 보이고 둥근 투구와 두툼한 장화가 도드라진다. 멀리 선 문의 빈 중앙과 낮은 능선은 세 기체 사이의 여백을 살린다. 이 두 장으로 인체 비례나 재질 개편을 결정하기는 어렵다. 보행 주기와 칼 휘두르기, 점프 공격, 보스와 빔, 실제 청감과 초심자 오인율은 이번 판정에서 제외했다.

### 질주하다가 기력을 남길 때

**[0.93.0 · #278](https://github.com/SaehwanPark/eotbit/pull/278)** · 기력 막대에 짧은 가로획이 있는 눈금을 두었다. 해방 막대의 흰 사선은 그대로다. 기력 숫자만 가린 같은 교전의 세 장면이다.

| 바람길에서 한 조작 | 왼쪽 위 자원 막대 |
| --- | --- |
| W와 V를 누른 채 질주한다. 밝은 눈금 너머로 초록색이 남는다. | [대시 비용을 넘긴 기력과 밝은 눈금](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form17-sprint.png) |
| 조금 더 달린다. 채움이 눈금에 못 미치고 둘 다 어두워진다. | [대시 비용보다 적은 기력과 어두운 눈금](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form17-low.png) |
| 두 키를 놓고 D로 옆걸음한다. 기력이 차면서 눈금이 다시 밝아진다. | [회복한 기력과 다시 밝아진 눈금](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form17-restored.png) |

위와 같은 M3 Max와 Chromium 159에서 일반 주소로 새 게임 보통을 한 번 진행했다. W로 약 1.6초 걷고 V를 더했다. 가려 둔 수치가 26에서 20으로 내려가자 눈금이 어두워졌다. 18에서 두 번째 화면을 찍고 15에서 두 키를 놓았다. [옛 돌담까지 75m](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form17-dash.jpg)에서 금빛 고리와 발뒤의 백탄이 보였다. V를 다시 누르지 않고 회복을 기다리자 표시값 21에서 눈금이 밝아졌다. `I`의 이동 안내에 대시 비용과 눈금의 뜻이 함께 보였다. Web Audio에서 기존 백탄·돌격 전조·돌격·피격 효과음의 재생을 확인했다. 청감과 초심자의 판단은 미판정이다.

[눈금](../../src/shell/ui/hud.ts#L574-L580)은 [지상 대시 판정](https://github.com/SaehwanPark/eotbit/blob/74f072a073161d557c8d6611493822c410a331e4/src/simulation/fighter.ts#L180-L182)과 같은 기력값을 읽는다. 별도 경계 확인에서 기력이 정확히 20이면 눈금이 어두웠고 같은 틱에 대시가 시작되지 않았다. 20을 조금 넘으면 숫자가 여전히 20으로 보여도 눈금이 밝아지고 지상 대시가 시작됐다. 최대 기력 100과 160에서 눈금 위치는 각각 20%와 12.5%였다. 눈금은 행동 가능 여부나 무적 시작을 알려 주지 않는다.

## 16차 · 2026-12-27 EST · v0.91.0 · e8ea434

**해방 32를 모았다. 지금 F를 누를까?** 위는 탈진 중, 아래는 다시 움직일 수 있을 때다. 왼쪽을 가리면 두 상태의 오른쪽 키가 똑같이 빛난다.

[탈진과 회복 뒤 하단 원본 폭 비교. 두 장 모두 해방 32%와 금빛 E 유도탄, F 참격이 보인다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form16-ready.jpg)

**직접 조작** · M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 일반 Vite 루트에서 새 게임 → 보통 → Enter로 도입 건너뛰기 → 클릭으로 시점 잠금. 바람길까지 41m에서 기력을 채운 뒤 W+V 약 4초, 놓고 Tab, 흰칼 우클릭. 금빛 고리가 다가오는 동안 양옆의 두 백탄과 첫 흡수 뒤 오른쪽 탄이 보였다. 막기를 놓고 F를 누른 직후 체력 100→95, 기력 36→0, 해방 16→32와 ‘탈진’을 봤다. 기력이 30으로 돌아올 때까지 32가 남았다. Esc로 멈췄다가 클릭으로 복귀한 뒤 다시 F를 누르자 0, 백 1콤보와 울림 100이 이어졌다. 첫 입력과 충돌의 틱 순서나 입력 유실은 단정하지 않는다.

**후속 [#273](https://github.com/SaehwanPark/eotbit/issues/273)** · [행동 선택](https://github.com/SaehwanPark/eotbit/blob/e8ea4348f0c7102be8dc6f24ee50df3827d97e79/src/simulation/fighter.ts#L326)은 지상 이동 상태에서 해방 요청을 꺼낸다. [짧은 입력 보관](https://github.com/SaehwanPark/eotbit/blob/e8ea4348f0c7102be8dc6f24ee50df3827d97e79/src/simulation/inputBuffer.ts) 덕분에 탈진 끝의 입력은 남을 수 있다. [안내](https://github.com/SaehwanPark/eotbit/blob/e8ea4348f0c7102be8dc6f24ee50df3827d97e79/src/shell/ui/hud.ts#L574)는 막기 중에는 조건을 알려 주지만 탈진하면 그 조건이 사라지고 [키와 게이지](https://github.com/SaehwanPark/eotbit/blob/e8ea4348f0c7102be8dc6f24ee50df3827d97e79/src/shell/ui/battle.css#L211)가 함께 빛난다. 막기가 깨진 순간이 오히려 반격 신호처럼 보인다. 왼쪽의 ‘탈진’은 정확하므로 경고를 더할 필요는 없다. 보유량을 유지하고 탈진 동안 키의 밝은 채움만 걷어 보자. 오른쪽만 보아도 복귀를 구별할 수 있어야 한다. 키가 사라져 해방량을 잃었다고 읽히거나 기력 회복만으로 켜지면 기각한다.

**비교 근거** · 2026-12-27에 확인한 Steam 영어 누적 평가 표본은 [인왕 3](https://store.steampowered.com/app/3681010/Nioh_3/?curator_clanid=39128099&l=english) 80%·5,151건(2026-02-05 출시), [Silksong](https://store.steampowered.com/app/1030300/Hollow_Knight_Silksong/) 93%·155,487건(2025-09-04 출시)이다. 상점 색인 시점에 따라 달라지며 이 HUD를 선호한다는 근거로 쓰지 않았다.

- [인왕 3의 행동 규칙](https://www.gamecity.ne.jp/manual/nioh3/eng/9100.html)은 기력 고갈과 그때 맞아 움직일 수 없는 상황을 구분한다. [화면 안내](https://www.gamecity.ne.jp/manual/nioh3/eng/4100.html)도 무예 숙련 사용 가능 여부를 따로 다룬다. 엇빛에서는 흡수에 성공한 바로 그 순간 방어가 무너질 수 있다. 이 역설이 장점이다. 자원과 행동을 분리해 보여 주되 표시를 하나 더 늘리면 흑백 두 색으로 결정을 줄인 이점이 약해진다.
- [Silksong 공식 스틸](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1030300/8e09f2b2eedd3fa9b4479dd5c26d8bdf60562478/ss_8e09f2b2eedd3fa9b4479dd5c26d8bdf60562478.600x338.jpg?t=1797001238)에서는 왼쪽 위 자원과 중앙 참격, 양옆의 적이 분리된다. 휘두른 흰 호와 뒤의 등불은 밝기가 비슷해 일부 경계가 약하다. 엇빛의 청록 원과 금빛 고리도 어두운 바닥 위에서 형태로 읽힌다. 횡시점의 여백을 그대로 기대하기 어려운 후방 구도에서, 다음 입력을 정하려고 양쪽 하단까지 왕복해야 하는 점이 더 아쉽다.
- [엘든 링의 근접 장면](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/ss_3c41384a24d86dddd58a8f61db77f9dc0bfda8b5.600x338.jpg?t=1790290043)은 꺾인 몸과 뻗은 무기가 힘의 방향을 남긴다. 엇빛도 돌격 뒤 검이 오른쪽 아래로 떨어지고 다시 들린다. 어두운 망토가 하체를 덮어 어느 순간부터 행동이 가능한지 자세만으로 판정하기 어렵다. 이 한 컷으로 보행·점프 공격이나 갑옷 재질 전체의 수준을 판정하지 않는다.

**범위** · 외부 게임은 공식 설명과 배포 스틸을 직접 대조했다. 실제 조작과 음향 비교는 하지 않았다. ‘어느 날부터 해가 지지 않았다’는 도입의 한 줄과 어두운 능선 너머의 밝은 문이 만든 여백을 전투에서도 지킨다. 이번에는 보스 조형, 빔의 접촉과 회피, 참격 직후 후속탄 가림, 음악과 효과음의 믹스, 사람의 손맛과 오인 빈도는 미판정이다.

### 해방 키가 다시 켜질 때

**[0.92.0 · #275](https://github.com/SaehwanPark/eotbit/pull/275)** · 두 장면 모두 해방 32%다. 돌격에 막기가 깨진 직후에는 오른쪽 아래에 E와 F의 윤곽만 남는다. 막기를 놓고 다시 행동할 수 있게 되자 같은 자리의 두 키가 금빛으로 채워졌다.

[탈진 중 해방 32%. 오른쪽 아래 E와 F는 테두리와 글자만 밝다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form16-broken.jpg)
[행동 복귀 직후 해방 32%. 같은 자리의 E와 F가 금빛으로 채워졌다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form16-recovered.jpg)

같은 M3 Max와 Chromium에서 일반 주소로 새 게임 보통을 한 번 진행했다. 바람길까지 41m에서 기력을 채우고 W+V로 달려 ‘옛 돌담 82m’에서 멈췄다. Tab으로 고정하고 흰칼로 두 발을 막자 해방이 16 → 32로 오르고 ‘막기를 풀고 해방’이 떴다. 돌격으로 탈진하자 우클릭을 놓고 F를 눌렀다. 기력 표시가 0 → 1로 오를 때도 해방 32%와 두 키의 윤곽은 그대로였다. 복귀를 확인한 화면에서 기력은 9였다. [키의 채움](https://github.com/SaehwanPark/eotbit/blob/eecb5f677ef95b6e38645b07b32b709397b26131/src/shell/ui/hud.ts#L574-L583)은 기력 수치와 무관하게 현재 행동과 공중·착지 상태를 따른다.

[복귀 뒤 F로 벤 순간](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form16-spent.jpg) 해방은 32 → 0이 됐고 백 1콤보와 울림 100이 떴다. Web Audio가 실행 중일 때 두 번의 흡수와 막기 붕괴, 참격 효과음의 재생 기록을 확인했다. 탈진 끝의 입력 보관 경계와 실제 청감, 초심자의 오인 빈도는 미판정이다.

## 15차 · 2026-12-27 EST · v0.90.0 · d27045a

**표적을 고정하고 F를 누르면 검이 어디까지 닿는가?** 흰 마름모가 붙은 기체가 깨지고 백 1콤보와 울림 100이 뜬다. 그때 칼끝과 부채꼴은 아직 왼쪽에 있다. 검이 정면을 지날 때는 이미 파편만 남았다.

[왼쪽부터 고정 중인 돌격 기체, 검 왼쪽에서 시작된 궤적과 정면의 파편, 파편 아래로 뒤따라온 부채꼴](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/form15-slash.jpg)

**직접 조작** · M3 Max, 창 없는 Playwright Chromium 159.0.8154.6, 1280×720 DPR 1 high. 일반 Vite 루트 → 새 게임 → 보통 → 도입 건너뛰기 → 시점 잠금. 바람길까지 42m에서 쉬고 W+V 약 4.1초 뒤 놓고 Tab. 중앙 돌격 기체를 고정하고 백검 우클릭으로 해방 32를 모으자마자 놓고 F. 체력 100 → 90, 해방 32 → 0. 위는 같은 위치를 자른 실시간 표본 세 장이다. 피해와 입력의 틱 순서는 추정하지 않았다. F 구간의 출력 계측은 무음이라 타격음 동기는 보류한다. 계속하기로 돌아온 들머리에서 Shift로 흑검을 뽑을 때 ridge.ogg와 switch.wav 동시 재생과 마스터 출력 파형을 확인했다. 청감과 선호는 미판정이다.

**영상 비교** · 이날 Steam 공식 예고편의 영상 트랙만 0.25초 간격으로 봤다. [카잔 57~60초](https://video.akamai.steamstatic.com/store_trailers/2680010/1341238726/d8d512bf33c2c42435c46232d474791fff8c3805/1750818579/hls_264_1_video.m3u8)에서 붉은 섬광이 발과 손을 가리지만 비스듬한 무기와 세로로 긴 표적이 만나는 자리에 빛이 모인다. [Nine Sols 39~42초](https://video.akamai.steamstatic.com/store_trailers/1809540/706461/7def859a76fd49482082d089a437e55d4a3da2eb/1750737040/hls_264_1_video.m3u8)에서는 주인공이 잠깐 흰빛 속에 묻혀도 가로 궤적이 오른쪽 적까지 이어진다. 편집 영상으로 판정 시점을 알 수 없고 횡시점의 간격을 후방에 옮길 수도 없다. 엇빛은 어두운 바닥 덕에 검과 파편을 따로 찾기 쉽다. 둘 사이를 눈으로 잇기 어려운 순간이 문제다.

**후속 [#270](https://github.com/SaehwanPark/eotbit/issues/270)** · [고정 해방](../../src/simulation/releaseRuntime.ts)은 첫 유효 틱에 거리와 무관하게 한 적만 맞힌다. [검의 방향 보정](../../src/shell/visuals/specialStroke.ts)이 읽는 접촉점은 [약공격](../../src/simulation/worldRuntime.ts#L311)에서만 기록된다. 고정을 풀면 실제로 부채꼴을 따라 맞으므로 같은 궤적으로 두 규칙을 배우기 어렵다. 근거리 고정 때 첫 파편까지 검이나 짧은 절단선을 잇고, 다음 탄과 다른 두 기체는 그대로 보여야 한다. 상단을 가려도 이미 타격 방향이 읽히거나 보정으로 칼끝이 튀면 채택하지 않는다. 원거리와 비고정은 코드만 대조했다.

**[0.91.0 반영](https://github.com/SaehwanPark/eotbit/pull/272)** · [검이 첫 파편을 지날 때](impact.md#검이-첫-파편을-지날-때) 접촉 지점을 한 번 지나 오른쪽에서 멈춘다. 돌격을 맞은 직후에도 칼끝이 반대편으로 튀지 않는다. 원거리 고정은 한 기체에만 칼금을 남기고 고정을 풀었을 때만 부채꼴이 펼쳐진다.

## 14차 · 2026-12-27 EST · v0.89.0 · 51b1f04

[질주 중 뒤로 돌아설 때](form14.md) · 바람길까지 거리는 54m에서 55m로 늘지만, 등에서 정면으로 바뀌는 사이에 어느 발로 돌아섰는지 보이지 않는다. [#267](https://github.com/SaehwanPark/eotbit/issues/267)은 표적을 고정하지 않은 질주 반전만 다룬다.

**[0.90.0 반영](https://github.com/SaehwanPark/eotbit/pull/269)** · [왼발에서 오른발로](form14.md#왼발에서-오른발로) 체중이 넘어갈 때 골반이 먼저 돌고 어깨가 따라온다. 검을 가려도 어느 쪽으로 돌았는지 읽힌다.

## 13차 · 2026-12-27 EST · v0.88.0 · a6a4ffc

[선돌지기의 문에서 멈추면](form13.md) · 첫 백탄 두 줄 사이에는 바닥이 남지만 가까운 경계 띠가 양쪽 장화에 겹친다. [#265](https://github.com/SaehwanPark/eotbit/issues/265)에서 후퇴 한계와 발밑을 함께 보존하는 범위를 다룬다.

**[0.89.0 반영](https://github.com/SaehwanPark/eotbit/pull/266)** · [정지와 첫 백탄](form13.md#문-안에-선-두-발)에서 두 밑창 아래로 가는 선이 이어진다. 다리 앞에서 옅어진 띠는 양옆에서 다시 보인다.

## 12차 · 2026-12-27 EST · v0.87.0 · 4843416

[백탄을 받은 채 돌격까지 막으면](form12.md) · 바람길 첫 교전에서 해방 48을 지키고 체력은 95가 됐다. [#262](https://github.com/SaehwanPark/eotbit/issues/262)에서 피해가 줄어든 방어와 무피해를 구별할 단서를 검토했다.

**[0.88.0 반영](https://github.com/SaehwanPark/eotbit/pull/263)** · [상단 자원을 가린 첫 교전](form12.md#체력을-내준-방어)에서 ‘흡수’ 다음에 ‘돌격 방어 · 체력 감소’가 뜬다. 일반 참격은 ‘방어 · 무피해’로 구별한다.

## 11차 · 2026-12-27 EST · v0.86.0 · ca5f00f

[내려친 뒤 백탄을 받아도 되는가](form11.md) · 근거리에서 중앙 백탄을 흡수한 순간 양옆 흑탄에 막기가 깨졌다. [#258](https://github.com/SaehwanPark/eotbit/issues/258)은 발사 전에 함께 들어올 두 극성을 구별하는 데 집중한다.

**[0.87.0 반영](https://github.com/SaehwanPark/eotbit/pull/260)** · [장전부터 막기 붕괴까지](form11.md#날개-안쪽의-다섯-발) 흰 구와 검은 팔면체가 구별된다. 중앙의 흡수광이 줄어드는 동안 양옆 흑탄의 자취가 어깨까지 들어온다.

## 10차 · 2026-12-27 EST · v0.83.0 · 367f46f

[다섯 동작과 조형·재질, 9차 접촉 재확인](form10.md) · [10차 반영과 플레이 근거](form10-result.md)

**반영 후** · [검사와 적의 외장](https://github.com/SaehwanPark/eotbit/pull/255), [보폭과 지상 제동](https://github.com/SaehwanPark/eotbit/pull/256), [점프와 내려치기](https://github.com/SaehwanPark/eotbit/pull/257) 순으로 반영했다. 이제 후방에서 어깨 밖을 지난 검을 거두고 착지한 다음 막을 때까지 추적할 수 있다. 가까운 적이 허벅지와 겹치는 순간과 큰 방향 전환의 짧은 예비 동작에는 여전히 개선 여지가 남는다. 엘든링 동등 이상이라는 결론은 보류한다.

## 9차 · 2026-12-27 EST · v0.81.0 · b1a8129

**빔이 등을 지나갔는데도 체력이 줄었다.** 쇠뿔의 백색 빔을 흰칼로 받다가 놓았다. 검 앞에 모이던 빛이 즉시 망토를 덮고 화면 왼쪽 아래까지 뻗었다. 다음에 오른쪽으로 굴러 피해를 벗어날 때도 똑같이 뻗었다. 붉은 화면 가장자리와 체력으로 실패는 알 수 있지만 광선만 보고 안전한 순간을 고를 수 없다.

| 253틱 · 흡수 | 260틱 · 첫 피해 | 265틱 · 지속 피해 |
|---|---|---|
| [검과 막에서 끝나는 빛](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-253.jpg) | [투구를 지나 카메라 쪽까지 이어진 중심광](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-260.jpg) | [검이 내려가도 남은 광선](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-265.jpg) |
| 266틱 · 무적 회피 | 285틱 · 경로 이탈 | 306틱 · 훈련장 역색 막기 |
| [몸이 기울고 회피가 뜬다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-266.jpg) | [검사 왼쪽으로 분리된 빔](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-285.jpg) | [검은칼로 막다가 등을 뚫은 백색 빔](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-306.jpg) |

창 없는 Playwright Chromium 셸 1259, M3 Max, 1280×720 DPR 1 high. [쇠뿔 입력](../../tools/play/scenarios/horn-11.json)으로 시드 2026 필드에서 105틱부터 259틱까지 우클릭을 유지했다. 116틱 돌격 막기 이후 체력 89.2. 253틱 발사와 흡수가 함께 시작하고 259틱까지 해방 0.8 → 5.6, 체력 그대로. 260틱에 놓자 빔 HIT와 함께 88.5, 265틱엔 85였다. 266틱 D와 왼쪽 Ctrl로 EVADE, 285틱까지 85를 유지했다. 이때 빔 축과 가로 거리 약 3.92m는 판정 반경 합 1.25m 밖이다.

[빔 판정](../../src/simulation/beamRegistry.ts)은 매 틱 접촉을 판정하지만 막기 중 동색 흡수에만 blocked를 켠다. [화면](../../src/shell/visuals/beam.ts)은 그때만 검을 종점으로 쓴다. 나머지는 원래 사거리나 지형까지 그린다. [피해 처리](https://github.com/SaehwanPark/eotbit/blob/b1a81297b99bb21b6148ac1fd12d7ac9ecd32db9/src/simulation/fighter.ts#L426)는 지속 피해를 매 틱 정산해도 같은 결과를 매번 알리지 않는다. 260~265틱에 HIT 한 번으로 4.2가 닳았다. 첫 반동만 보고 그 다음 틱에 빔을 다시 잇는 방식도 실패한다.

### 흑탄 한 발과 백색 빔을 반대 색으로 막으면

| 117틱 · 백탄 접근 | 123틱 · 완벽 흡수 | 193틱 · 흑탄 접근 |
|---|---|---|
| [가운데 백탄과 양옆 흑탄](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-117.jpg) | [푸른 막과 별 모양 섬광](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-123.jpg) | [막 한가운데로 들어오는 검은 팔면체](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-193.jpg) |
| 200틱 · 접촉 직전 | 201틱 · 흑탄 관통 | 311틱 · 백색 빔 관통 중 |
| [투구 옆까지 온 흑탄](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-200.jpg) | [가운데 탄이 사라지고 검이 들린다](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-201.jpg) | [붉은 막과 등을 덮는 흰 광선](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-311.jpg) |

훈련장 시드 1에서 [방어 입력](../../tools/play/scenarios/defense.json)대로 Tab 고정 후 118틱부터 우클릭했다. 123틱 백탄에 완벽 흡수, 135틱 후속탄에 오라 흡수로 해방 32 → 48. 201틱 흑탄에 방어 관통으로 체력 100 → 89, 탄 수 9 → 8. 중앙 탄이 사라지고 양옆 백탄은 계속 다가온다. 202틱 우클릭을 놓고 Shift로 검은칼을 뽑아 272틱부터 다시 막았다. 306틱 발사와 함께 관통 피해 0.385, 311틱까지 체력 89 → 86.69, 기력 100 → 93.8. 해방은 48 그대로다. **관통은 막아도 받는 피해다. 광선이 몸 뒤로 계속 나가야 할 이유는 없다.**

- **부피와 움직임** · 백탄의 둥근 면은 밝은 중심에 묻히지만 시안 가장자리와 흑탄의 검은 면·심홍 모서리로 극성이 남는다. [잔광과 바닥빛](../../src/shell/visuals/shotTrails.ts)이 양옆 탄 사이의 빈 바닥을 살린다. 정면 흑탄은 193 → 200틱에 z 2.7 → 4.1m, 속도 12m/s 그대로, 투영 반경 약 36 → 42px이다. 잔상이 본체 뒤에 숨고 크기와 바닥빛으로 접근을 읽는다. 가속이나 묵직한 관성까지 보이진 않는다. 빔은 반경 0.8m 외피와 움직이는 나선, 조밀한 심이 충분히 굵다. 피격 때 그 심이 접점과 몸을 가린다.
- **몸과 소리** · 201틱과 306틱 모두 [상체 반동](../../src/shell/visuals/reaction.ts) 0.29rad에 같은 관통음이 한 번 시작됐다. 빔은 별도 발사음이 있지만 피해가 이어지는 311틱에 반동은 이미 0.129rad로 풀린다. [지속 공명](../../src/shell/audio/soundDirector.ts)은 흡수에만 걸린다. 168틱 흑탄 발사와 201틱 관통 사이에 새로운 효과음 버퍼 시작은 없었다. [발사음의 좌우 위치](../../src/shell/audio/voices.ts)는 발사원을 따르고 날아오는 탄까지의 거리를 추적하지 않는다.
- **근거의 한계** · 두 장면에서 N으로 효과음만 켜고 실행 중인 Web Audio의 버퍼 시작 위치·길이를 [효과음 표](../../src/shell/audio/cues.ts)와 맞췄다. 백탄 305ms, 흑탄 320ms, 빔 490ms, 피격·관통 각 285ms. 원본 resonance.wav의 해당 구간에 180Hz 저역 통과 필터를 걸면 RMS가 백탄에서 약 34dB, 흑탄과 빔에서 약 1~2dB 줄었다. 흑탄과 빔에는 이미 저음이 실려 있다. 고정 틱을 묶어 진행해 실시간 청취 동기, 음악과의 균형, 사람의 위협감·손맛은 미판정이다.

### 앞으로 지킬 접촉 규칙

1. **우선 · [#247](https://github.com/SaehwanPark/eotbit/issues/247)** 발사된 빔마다 이번 틱의 접촉 결과로 그린다. 동색 일반·완벽 흡수는 검과 막에서, 피격·역색 관통은 입사 쪽 체표에서 심과 외피가 함께 끝난다. 몸 뒤로 해로운 경로나 잔광이 남으면 실패다. 무적 회피와 경로 밖에서만 그 사람을 지나 원래 지형 종점까지 잇는다. 재진입·가드 붕괴·십자 빔에도 광선별로 적용하고 지속 피해와 첫 흡수 보너스를 바꾸지 않는다.
2. **후속 · [#248](https://github.com/SaehwanPark/eotbit/issues/248)** 가까워지는 탄의 짧은 잔상과 바닥빛을 입사점에 모으고 한 번의 충격으로 닫는다. 가장 가까운 위협의 거리만 음색으로 짚는다. 지속 빔은 접점에서 버티는 자세와 압력이 이탈 순간 풀리도록 한다. 흡수의 공명, 관통의 균열, 다음 돌격의 금빛과 소리가 구별돼야 한다. 밝기·입자·음량을 일괄 늘리거나 반동을 매 틱 재시작하지 않는다.
3. **보존할 차이** · [방어 규칙](../../src/domain/combat/defense.ts)에서 돌격은 색과 무관하게 쳐내고, 빔은 첫 접촉에만 완벽 흡수 기회가 있다. 기존 7차의 돌격 쳐내기와 발사 전조를 유지한다. [일반 탄](../../src/simulation/barrage.ts)은 접촉 판정 후 제거된다. 유도·귀환탄, 별도 전파하는 지면파, 다중 빔과 가드 붕괴는 코드 범위로만 살폈다. 이번 사진으로 그 장면들의 품질을 판정하지 않는다.

이전 비교군 중 카잔과 Nine Sols에서 살핀 방어 뒤 선택을 여기에도 적용했다. 막기를 풀고 굴러야 할 때 체력 숫자를 다시 읽게 해서는 늦다. [일곱 미감 축](aesthetics.md) 중 극성과 여백, 음악과 동작, 규칙과 안내, 공간과 빛을 이 접점에서 판단했다. 보스의 예비 동작과 배경의 깊이, 한글의 질서는 그대로 두고 새 경고 문구 없이 결과가 보이는지 본다.

### 9차 반영 · 쇠뿔에게 맞다가 구를 때

[0.82.0 · #249](https://github.com/SaehwanPark/eotbit/pull/249)에서 같은 표준 환경과 입력으로 확인했다. 253~259틱 검 앞에서 흡수하며 해방 0.8 → 5.6, 체력 89.2. [수정 전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/contact9-265.jpg)과 달리 [265틱의 빛](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/screenshots/contact9-body-265.jpg)은 망토 앞에서 끝난다. 260틱과 새 피해 알림이 없는 265틱 모두 실제 광선 종점이 판정 중심에서 입사 쪽 0.45m였다. 체력은 88.5 → 85. 회피한 266틱과 경로 밖 285틱에는 조준 때의 종점까지 이어졌고 체력은 85였다.

### 9차 반영 · 한 번 깨지는 탄과 계속 미는 빔

[0.83.0 · #250](https://github.com/SaehwanPark/eotbit/pull/250)에서 훈련장 시드 1로 확인했다. 193~200틱 중앙 흑탄의 두 줄 꼬리가 드러나고 바람 소리가 높아졌다. [201틱 한 발](../screenshots/contact9-shock-201.jpg)은 막에서 한 번 깨지며 체력 100 → 89, 탄 9 → 8. 양옆 백탄이 보이고 212틱에는 파편과 반동이 사라졌다. 272틱부터 검은칼로 막은 [311틱 빔](../screenshots/contact9-pressure-311.jpg)은 체표에서 끝났다. 체력 86.69, 기력 93.8, 해방 48. 상체 기울기는 306틱 0.195 → 311틱 0.233rad였다.

효과음만 켠 별도 기록에서는 241틱부터 다시 막았다. Web Audio 출력에서 흑탄 관통음이 한 번 나고 빔은 낮은 마찰음이 이어졌다. 366틱 돌격 경고 때 마찰음이 줄고 금빛 고리가 보였다. 375틱에 흰칼로 바꾸자 압력이 풀리고 흡수 공명으로 바뀌었다. 고정 틱을 묶어 진행한 AI 관찰이다. 실시간 동기와 음악을 섞은 균형, 사람이 느끼는 위협감은 미판정이다.

## 8차 · 2026-12-27 EST · v0.81.0 · 58c375f

**울림길을 건너 볼 이유는 선명하다. 건넌 뒤 어디까지 더 갈지 판단할 근거는 약하다.** 방금 전까지 탄을 받던 칼로 공중에서 발 디딜 곳을 고른다. 전투와 탐험을 이 한 동작으로 잇는 맛을 찾는 사람에게 먼저 보여 줄 구간이다. 반면 새 기술이나 지름길을 찾아 경로를 다시 짜는 재미가 목적이라면 이 곁길 하나로 상위작만큼의 발견을 약속하기 어렵다.

### 울림 450을 들고 뛰어든 뒤

| [2,354틱 · 추락 후 입구](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/corridor-entry.jpg) | [2,590틱 · 건너편 고정석](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/corridor-claim.jpg) |
|---|---|
| [검은칼 너머 세 발판과 금빛 마름모](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/corridor-entry.jpg) | [흰칼 너머 언덕과 적, 왼쪽 아래 울림 500 획득](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/corridor-claim.jpg) |

**직접 조작 기록** · M3 Max, 창 없는 Playwright Chromium 셸 1259, 1280×720 DPR 1 high. 시드 2026 필드 쉬움에서 [corridor 입력](../../tools/play/expedition/checkpoints.ts)의 첫 추락부터 왕복 후 재통과까지 한 번 관찰했다. 뒤의 새로고침은 생략했다. 검은칼로 첫 백색 발판을 놓친 뒤 체력 86, 울림 450, 회복 충전 0이었다. 공중 Shift로 백·흑·백을 밟자 체력 86 그대로 금빛 마름모가 사라지고 잔액은 950이 됐다. 2,932틱에 돌아와도 950이었다. [판정](../../src/simulation/field/traversal.ts#L304)은 네 번째 지점에 순서대로 닿을 때 한 번만 지급한다. 재시도 비용은 시간이다. 이 구간에서 체력을 걸고 뛰었다고 해석하면 안 된다.

**성장 비용으로 환산** · [기본 능력치와 비용식](../../src/domain/progression/growth.ts#L27)으로 처음 세 번은 200, 244, 296이다. 비석까지 그대로 가져가면 450으로 두 번, 950으로 세 번 올린다. 세 번째를 체력에 쓰면 최대 체력 10이 더 생긴다. 실제 구매나 생존 결과는 아니다. 이미 450으로 두 번 올릴 수 있어 단순히 성장 가능할 때 불을 켜는 방식으로는 이번 차이를 못 보여 준다.

### 같은 위험을 다루는 다섯 작품

2026-12-27 EST 열람. 경쟁작은 직접 플레이하지 않았다. 아래 비평은 [6차 표](#비교-표본과-근거)의 PC Gamer 영문 리뷰 다섯 편을 다시 읽은 결과다. 출시일과 리뷰 표본은 같은 날의 6·7차 기록을 재사용했다. 2D 작품에서는 선택의 대가만 비교한다.

- **탐험과 귀환 · 후속** — [인왕 3 공식 설명서](https://www.gamecity.ne.jp/manual/nioh3/eng/4100.html)의 Gold/Amrita와 Exploration Level 항목은 성장 가능한 잔액을 구분하고, 탐험이 능력과 지도 정보를 함께 늘린다고 설명한다. 평자는 수집물 과밀도 지적했다. 엇빛은 [필드의 잔액](../../src/shell/ui/hud.ts#L592)과 [비석의 비용](../../src/shell/ui/shrine.ts#L197)이 떨어져 있다. 잃을 것이 얼마나 늘었는지 비석을 떠난 뒤에는 기억에 의존한다. 단, Silksong에서 유료 휴식처와 반복 사망의 손실이 겹친다는 평자의 불만과 달리, 여기서는 발판 실패만으로 쌓아 둔 성장 기회를 잃지 않는다. 지금 위험이나 보상을 키울 이유는 약하다.
- **패배와 다음 시도 · 유지** — 카잔은 보스를 쓰러뜨리기 전에도 전투로 성장 자원과 한정된 기술 점수를 얻는다. Another Crab’s Treasure는 보스방 바로 앞에서 되찾기 시작한다. 엇빛의 문 밖 메아리는 후자에 가깝지만 복귀 출발점은 마지막 비석이다. [기존 바람마루 기록](../08-highland-validation.md)은 사망부터 회수까지 330·333틱, [석교 재시도](../09-ascent-validation.md)는 체력 16.5를 잃어도 메아리 250 보존이다. 문 밖 배치와 비석 거리는 별개다. 이 두 사례로 모든 장의 연패 비용을 판단하거나 패배 보상을 일괄 추가하지 않는다.
- **다음 전투를 바꿀 선택 · 조건부 강점** — Nine Sols에서는 받아쳐 번 기를 터뜨리려면 방해받지 않을 틈을 잡아야 한다. 엇빛은 [갈래빛](../../src/shell/ui/shrine.ts#L188)을 고르면 게이지 50에서 25를 남겨 한 번 더 해방할 수 있다. 첫 동색 유도탄 피해는 [기본 60에서 33으로](../01_project-proposal-gdd.md) 줄어든다. 이런 선택은 보스 보상에 있다. 울림길의 500은 기존 성장을 앞당긴다. [일곱 장 네 완주](../13-episode-validation.md)는 빛씨 없이 모두 레벨 70·검 +10에 도달했다. 선택 장비 없이도 끝낼 수 있다는 근거이며 중간의 빌드 가치나 선호는 미판정이다.

### 화면과 소리에서 남은 판단

극성과 여백, 실루엣과 거리 면에서 첫 도약 전 세 색면과 먼 금빛 목표가 한 축에 놓이고 수령 뒤에는 언덕 위 적이 드러난다. 한글 안내에는 마찰이 있다. 안개너울 65m 아래의 곁길 화살표가 왼쪽이었다가 51m에서 오른쪽으로 바뀐다. [위는 방위, 아래는 좌우 부호](../../src/shell/ui/hud.ts#L92)라 같은 목표가 거의 정면이어도 양쪽으로 갈린다. 경로 오류나 실제 오독은 확인되지 않았다. 같은 목표일 때 곁길이라는 정보만 남기는 안은 갈림길을 놓치는 사례가 있을 때 검토한다.

[효과음 분기](../../src/shell/audio/cues.ts)는 검 전환과 메아리 회수를 구별한다. 울림길 수령 전용 분기는 찾지 못했다. N 입력 뒤 Web Audio 기록이 길어져 수령 순간의 출력은 확인하지 못했다. 기존 [비석의 잔향](aesthetics.md#유지할-기준과-관찰-범위)과 구별해 청감은 보류한다. 보스 조형은 #243의 정지 자세 차이와 순서 오판을 함께 유지한다. 연속 동작의 학습 효과는 이번에 판정하지 않았다.

**이번 범위에서는 신규 이슈 없이 수렴한다.** 가장 유용한 반증은 같은 잔액을 본 사람이 다음 성장 기회를 잘못 짚어 원치 않는 전진이나 귀환을 택하는 사례다. 그때만 잔액 옆에 추가로 가능한 성장 횟수를 잠깐 보여 주는 안을 비교한다. 실제 선택 이유, 소리의 만족감, 구매 의향은 미판정이다.

## 7차 · 2026-12-27 EST · v0.80.0 · e73ce33

**흑백 공방을 파고들 사람에게는 시연을 권한다. 첫 시도에서 배운 대로 다음 공격까지 받아치는 경험은 아직 고르지 않다.** 쇠뿔에게 한 틱 늦게 막아 즉시 반격할 틈을 얻었다. 돌격에는 다가오는 몸과 고리가 있다. 이어지는 빔에서는 어디가 위험한지는 보이지만 언제 막기를 새로 시작할지는 경과 시간을 외우는 쪽에 더 의존한다.

### 쇠뿔의 첫 돌격에서 갈린 두 길

창 없는 Playwright Chromium(기존 셸 1259), 1280×720 DPR 1 high, 시드 2026, 필드 개발 장면 `horn`. 3장 보스 앞에서 시작해 표적 고정 없이 왼쪽으로 시점을 돌렸다. 41틱에는 화면 밖 돌격의 금빛 방향 표시, 104틱에는 정면의 뿔과 금빛 고리가 보였다. 두 입력 모두 116틱에 닿는다.

- [106틱 막기](../../tools/play/scenarios/horn-10.json)에서는 피해 없이 해방 15를 얻었다. 몸이 낮아지고 고리가 사라졌다. 117틱에 우클릭을 놓고 좌클릭하자 바로 1격이 시작됐다. 백검으로 백색 몸에 123틱 피해 20(2,314 → 2,294). 125틱에 하얗게 번쩍이고 131틱 Shift로 후딜을 끊자 칼과 발밑이 자홍색으로 바뀌며 기력이 86에서 98로 올랐다. 207틱에도 무방비, 268틱에는 몸이 올라왔다. 이때는 [무방비 중 조준을 건너뛰어](../../src/simulation/bosses/monolith.ts#L274) 빔도 없었다.
- [105틱 막기 유지](../../tools/play/scenarios/horn-11.json)는 피해 10.8, 기력 65, 해방 0. 대신 187틱 백색 빔 조준 뒤 253틱부터 그대로 흡수했다. 273틱 해방 16.8. 방어에 실패해 모든 기회를 잃는 구조가 아니다. 쳐내기만 성공하면 바로 해방할 수 있는 것도 아니다. 시작 잔량이 0이면 쳐내기로 얻는 15는 발동 비용 20에 못 미친다.

### 발사를 기다리는 동안 · 후속 [#243](https://github.com/SaehwanPark/eotbit/issues/243)

| [196틱 · 발사 57틱 전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-aim-196.jpg) | [249틱 · 발사 4틱 전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-aim-249.jpg) |
|---|---|
| [조준 초반](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-aim-196.jpg) | [조준 막바지](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-aim-249.jpg) |

방어막 너머로 백색 선과 발사점은 선명하다. 그런데 두 화면에서 조준선 굵기와 뿔 자세가 거의 같다. [선의 맥동](../../src/shell/visuals/beam.ts#L67)은 전체 시간에 따라 반복하고 발사 때 굵어진다. [첫 접촉에 맞춘 막기](../../src/domain/combat/defense.ts#L36)는 기본 추가 충전 32와 기력 면제 0.5초를 얻는다. 이 보상을 노리려면 막기를 풀었다가 다시 눌러야 한다. 조준 중간에 시선을 돌려도 끝이 다가오는지 읽을 수 있어야 한다. 발사 전 선은 가늘게 유지하고 발사부가 조여드는 움직임부터 검토한다. 돌격과 같은 금빛 고리를 추가하면 두 공격을 오인할 수 있다.

일반 방어 경로에서 N으로 효과음을 켰다. Web Audio에서 돌격 예고 → 돌진 → 일반 방어 → 백색 조준 → 발사 순으로 소스가 시작했고 신호도 검출됐다. [조준음 설정](../../src/shell/audio/cues.ts#L7)은 580ms, 조준은 66틱(1.1초)이다. 마지막 구간에 별도 예고음 시작은 없었다. 수동 진행으로 소스 신호를 확인한 범위다. 실제 혼합음의 청감과 사람의 반응 여유는 판단하지 않는다. 쳐내기 경로는 무음이었다. 두 조건 모두 초견 학습 실험이 아니며 일반 방어 뒤 일부러 유지한 막기를 타이밍 실패로 세지 않는다.

### 쇠뿔이 두 뿔을 세울 때

[#243](https://github.com/SaehwanPark/eotbit/issues/243) · v0.81.0 · [구현 8d1c788](https://github.com/SaehwanPark/eotbit/commit/8d1c788e813047351fa0da13c712b30fd5d4d645). 흰칼로 계속 막아 빔을 받거나, 두 뿔이 거의 곧게 섰을 때 다시 막아 완벽 흡수를 노릴 수 있다. [조준에 남은 틱](../../src/shell/visuals/field/monolith.ts#L235)에 맞춰 뿔을 한 번만 모은다. 끝이 화면 위에 잘려도 밑동이 코어 가까이 내려온다. 두 뿔이 벌어지는 순간부터 굵은 빔이 나온다.

| [196틱 · 57틱 전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-pose-196.jpg) | [230틱 · 23틱 전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-pose-230.jpg) |
|---|---|
| [양옆으로 벌어진 쇠뿔과 가는 백색 조준선](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-pose-196.jpg) | [발사점 쪽으로 내려오는 뿔 밑동](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-pose-230.jpg) |
| [249틱 · 4틱 전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-pose-249.jpg) | [253틱 · 첫 접촉](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-fire-253.jpg) |
| [거의 곧게 선 두 뿔과 여전히 가는 조준선](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-pose-249.jpg) | [두 뿔이 다시 벌어지고 흰칼에 걸린 백색 빔](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/horn-fire-253.jpg) |

시드 2026의 [일반 막기](../../tools/play/scenarios/horn-11.json)를 273틱까지 연장했다. 창 없는 Playwright Chromium에서 1280×720, DPR 1, high로 한 번 진행했다. 무음으로 같은 틱에서 발사점 양옆의 흰 조각이 좁혀지는 안도 봤다. 마지막에 조각이 코어 눈금과 겹쳤다. 두 뿔은 기존 색과 윤곽만으로 자세가 바뀌고 금빛 돌격 고리와도 구분됐다. 순서를 섞은 196·249틱을 본 별도 AI도 뿔의 차이를 가장 분명하게 봤지만, 벌어진 쪽을 직전으로 골랐다. 정지 화면만 보고 시점까지 맞혔다고 볼 수 없다.

187틱에 백색 조준을 시작했다. 249틱 뒤 N으로 효과음을 켰다. 252틱까지 조준선 반경은 0.05m, 해방은 0이었다. 253틱에 반경이 0.8m로 커지고 발사와 일반 흡수가 함께 시작됐다. Web Audio에서 발사음 한 번과 지속 공명을 확인했다. 왼쪽 혼합 출력에서 짧은 타격 뒤 울림이 이어졌다. 해방은 253틱 0.8에서 273틱 16.8로 늘었고 체력은 89.2였다. 조준음은 위 감사 기록을 따랐다. 수동 진행에서 막기를 유지한 결과다. 다시 막는 입력과 사람의 초견 학습, 실시간 청감은 따로 확인하지 않았다.

### 비교 근거와 한계

2026-12-27 EST 조회. 아래 6차 표의 다섯 출시일과 PC Gamer 게재일을 재확인했다. 영어 누적 긍정률(건수) / 최근 30일 긍정률(건수) 순이다. 최근 칸의 언어는 미확정이다. 세 독립작은 6차 표와 최근 수치까지 같았다. 연령 확인이 뜨는 상점은 검색 색인 하나씩을 택했다. [인왕 3](https://store.steampowered.com/app/3681010/Nioh_3/?curator_clanid=34815366&l=english)은 지난주 색인 80%(5,128) / 80%(518), [카잔](https://store.steampowered.com/app/2680010/?cc=us&l=english)은 전날 색인 93%(10,521) / 88%(262). 서로 다른 색인의 차이로 추세를 추정하지 않는다.

- [ELDEN RING NIGHTREIGN](https://store.steampowered.com/app/2622380/ELDEN_RING_NIGHTREIGN/?l=english) · 5일 전 색인 87%(75,899) / 83%(768). [2025-05-30 세계 출시 공지](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-nightreign-now-available-worldwide) 기준 FromSoftware·Bandai Namco의 대형 협동 생존 액션. 실패 후 다음 도전에 남는 것만 비교한다.
- [ENDER MAGNOLIA](https://store.steampowered.com/app/2725260/) · 상점 본문 2025-01-22, 97%(4,823) / 92%(133). Adglobe·Live Wire의 독립 2D 메트로배니아. 탐험 보상이 전투를 바꾸는 방식만 본다.

외부 게임을 직접 조작하거나 공식 영상을 재생·분석하지 않았다. 상점과 공식 문서는 규칙을, 6차 표에 연결한 비평은 해당 필자의 체험을 뒷받침한다. 리뷰 규모와 최근 활동은 표본 선정에만 썼다. 아래 엇빛의 쇠뿔 외 장면은 기존 화면·기록과 설계다.

### 같은 결정을 놓고 보면

**전투 학습과 반응성.** [PlayStation의 인왕 3 시연기](https://blog.playstation.com/2025/09/25/nioh-3-tokyo-game-show-hands-on-report/)(2025-09-25)는 붉은 강공격에 맞춰 자세를 바꾸면 공격을 끊는다고 설명한다. 출시 전 사례다. 카잔의 평자는 공격·방어로 모은 자원으로 기력 소모 없이 연계를 늘렸고, Nine Sols의 평자는 받아쳐 번 기를 폭발이 끝날 때까지 방해받지 않을 틈에 걸었다. 엇빛에서는 117틱 즉시 때릴 수 있어도 백검을 그대로 쓰면 약점 보상이 없다. 먼저 바꿔 강하게 벨지, 약하게 베고 전환해 기력을 돌려받을지가 남는다. 입력과 결과의 연결은 설득력 있다. 다만 돌격과 빔의 예측 단서 차이는 같은 전투에서도 배움의 연속성을 떨어뜨린다.

**탐험과 세계.** Silksong의 평자는 깨끗한 식당 뒤에 방치된 주방과 숨은 방을 차례로 발견하며 장소의 과거를 추론했다. 엇빛에서 가장 가까운 사례는 [해안](return.md)의 반전탄과 [다음 장 갱도](mine.md)의 광부 표식이 요구하는 시선의 변화다. 해안 결투 709틱에는 지나간 탄이 돌아온다. 별도 3장 경로 925틱부터는 [검은칼로 광부 표식](../11-episode-one.md)을 찾는 대신 시야가 흰칼 9m에서 4m로 준다. 해방을 아껴 싸울 때 쓸지, 지금 써서 먼 길까지 볼지도 고른다. 공간이 전투를 바꾸는 힘은 있다. 두 기록에서 한 사람이 습관을 바꿨거나 광부의 사연까지 짐작했다고 볼 수는 없다. 다음 근거는 표식을 따라 발견한 장소가 앞서 본 길의 의미까지 바꾸는 한 쌍의 장면이다.

**보상과 재도전.** ENDER MAGNOLIA는 정화한 동료에게서 기술을 얻는다. 엇빛은 선돌지기에게 연습한 빔 흡수를 [지킴빛씨](../../src/shell/ui/shrine.ts#L43)로 강화한다. 일반 흡수의 기력 부담을 20% 낮추면서 완벽 흡수의 보너스도 20% 늘려 두 방식이 모두 남는다. [NIGHTREIGN 공식 가이드](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-nightreign-the-official-starter-guide)(2025-06-17)는 실패에도 소량의 화폐를 남기고 첫 승리에 전용 유물을 준다. 엇빛은 장비를 지키되 문 밖 메아리를 찾기 전에 또 쓰러지면 이전 울림을 잃는다. [과거 첫밤 사망 여섯 번은 모두 회수](../13-episode-validation.md)했고 이후 네 완주 경로는 사망이 없었다. 회수 가능성은 확인됐지만 연패 비용과 우회 보상의 매력은 그 기록에서 빠져 있다. 실패 보상을 일괄 늘릴 근거는 약하다.

**처음 고를 이유.** Another Crab’s Treasure에서 평자가 소개한 먹을 수 있는 껍데기는 회복과 방어를 한 물건에 걸었다. 엇빛의 [제목 화면](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/a4-title.jpg)은 비석과 먼 문으로 방향을 잡지만 흑백 전환의 대가는 보이지 않는다. 첫 소개라면 쇠뿔이 몸을 낮추는 순간부터 131틱 전환까지, 이어 같은 돌격을 견디고 빔을 받아내는 길을 붙이겠다. 같은 적을 상대하면서 반격 기회와 다음 자원 중 무엇을 얻었는지 비교할 수 있다. 제목의 정적과 한글은 유지한다. 이 차별점만으로 상위작을 제치고 선택받거나 장기 탐험을 지탱한다고 판단할 근거는 부족하다.

## 6차 · 2026-12-27 EST · v0.78.0 · 6998bd4

**전투를 소개할 이유는 강하다. 지금 장르 상위작 대신 고르라고 권할 근거는 부족하다.** 백탄을 받아낸 백검을 그대로 쓸지 바꿀지는 그 탄을 쏜 적에 달렸다. 이 판단에 다음 처치 순서까지 얹을 수 있는 것이 엇빛의 몫이다. 그런데 처음 규칙을 읽는 순간과 막다 죽은 순간에 정작 무엇과 색을 맞춰야 하는지 놓치기 쉽다. 두 곳을 고쳐도 손맛과 장시간의 몰입은 별도 질문으로 남는다.

### 비교 표본과 근거

같은 날 조회한 영문 Steam 상점의 **영어 리뷰 누적 긍정률과 건수**다. 대형 두 작품은 연령 확인 때문에 검색 색인에 잡힌 지난주 상점 표기, 나머지는 당일 조회된 상점 본문이다. 출시일도 해당 Steam 표기를 따른다. 지역·시점이 다른 수치와 합산하지 않았다. 현재 반응이 이어지는지 따로 본 상점의 최근 30일 표시는 아래 순서로 80%(523), 84%(271), 87%(163), 92%(591), 94%(17,402)였다. 이 칸의 언어 범위는 단정하지 않는다. 평가는 각 게임 안에서의 추천 반응이고 특정 기능의 지지도나 작품 간 선호 순위를 뜻하지 않는다.

| 작품과 상점 | 출시 | 영어 누적 | 선정 이유와 체험 출처 |
|---|---|---|---|
| [Nioh 3](https://store.steampowered.com/app/3681010/Nioh_3) | 2026-02-05 | 80% · 5,128 | [Team NINJA](https://www.playstation.com/en-us/games/nioh-3/)·Koei Tecmo의 3D 상용 시리즈. 전환과 탐험을 함께 다룬 [PC Gamer 2026-02-04](https://www.pcgamer.com/games/action/nioh-3-review/) |
| [The First Berserker: Khazan](https://store.steampowered.com/app/2680010/The_First_Berserker_Khazan/Steam) | 2025-03-27 | 93% · 10,499 | Neople 개발·Nexon 배급의 3D 보스전. [PC Gamer 2025-03-24](https://www.pcgamer.com/games/action/the-first-berserker-khazan-review/)와 [Push Square](https://www.pushsquare.com/reviews/ps5/the-first-berserker-khazan)의 방어 평가가 갈린다. |
| [Another Crab’s Treasure](https://store.steampowered.com/app/1887840/) | 2024-04-25 | 94% · 9,873 | Aggro Crab의 3D 독립 소울라이크. 장비와 세계관, 재도전의 직접 비교. [PC Gamer 2024-04-24](https://www.pcgamer.com/games/action/another-crabs-treasure-review/) |
| [Nine Sols](https://store.steampowered.com/app/1809540/) | 2024-05-28 | 95% · 21,213 | Red Candle Games의 2D 메트로배니아. 방어로 벌어 반격에 거는 리듬. [PC Gamer 2025-01-15](https://www.pcgamer.com/games/adventure/nine-sols-review/) |
| [Hollow Knight: Silksong](https://store.steampowered.com/app/1030300/) | 2025-09-04 | 93% · 155,477 | Team Cherry의 2D 메트로배니아. 보스 학습과 반복 구간의 대가. [PC Gamer 2025-09-13](https://www.pcgamer.com/games/action/hollow-knight-silksong-review/) |

앞 둘은 개발·배급 주체를 기준으로 묶은 대형 상용군이다. 제작비나 AAA 등급을 추정하지 않았다. 뒤 셋은 상점 Indie 분류와 다수의 영어 리뷰와 높은 긍정률을 함께 본 독립작이다. 2024년 두 작품은 여전히 최근 리뷰가 쌓이고 각각 3D 장비 교체와 방어 반격을 직접 비교할 수 있어 남겼다. 횡스크롤 두 작품으로 후방 카메라·깊이·화면 밖 판정을 평가하지 않는다.

이번에는 어느 작품도 직접 플레이하지 않았다. 외부 사례는 위 공식 설명과 평자의 플레이 보고를 요약했다. 영상·음원·에셋은 가져오지 않았다. 엇빛은 [제목 캡처](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/a4-title.jpg)를 열어 보고 현 코드, [이전 표준 플레이와 청취 기록](aesthetics.md), [출시 기록](release.md)을 대조했다. 과거 판본 기록과 시나리오의 기대값은 현 버전 실측과 구분한다. 기준은 창 없는 Playwright Chromium 1280×720 DPR 1 high 한 가지다.

### 첫 장면부터 재도전까지

1. **첫인상과 선택 이유 · 후속**
   Another Crab’s Treasure는 버려진 물건을 껍데기로 쓰고 깨지면 바꾼다. 설정을 설명하는 장면 하나가 방어 방식까지 소개한다. 엇빛의 제목은 청록 마름모, 가는 한글, 왼쪽 비석과 먼 문의 축이 분명하다. 정지 화면만으로는 왜 검이 둘인지 알기 어렵다. 소개에는 제목 다음에 [두 탄을 잇는 막기](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/a1-guard.jpg)와 반격을 붙이는 편이 낫다. 새 문구 없이 처음 본 사람이 방어를 공격 자원으로 설명할 수 있는지가 관건이다.

2. **입력과 공격 판정 · 조건부 강점**
   인왕 3에서는 전환 자체가 일부 강공격에 대한 방어이며 이후 회피와 받아치기 선택도 달라진다. 엇빛의 [전환 기록](strokes.md)은 적중 12틱 뒤와 13틱 뒤에 기력 보상이 12와 0으로 갈린다. [약공격](../../src/simulation/worldRuntime.ts#L245)은 활성 구간·부채꼴·높이·장애물·같은 휘두르기의 중복을 가른다. 경계가 명시돼도 화면의 검 끝과 맞는다는 보장은 없다. 특히 거리 끝의 빗나감과 늦은 전환을 구별하는지 미판정이다. 이견이 생기면 해당 한 타의 접촉 자세와 이벤트, 전환 표지만 맞춰 본다. 지금 판정 범위를 넓힐 근거는 없다.

3. **손에 돌아오는 충격 · 보류**
   카잔은 공격과 방어로 얻은 자원을 기력 소모 없는 기술로 연결한다. Push Square는 음향을 높이 평가하면서도 방어 종류별 성공 조건에는 불신을 표했다. 엇빛은 [적중 제동과 재점화](strokes.md), [흡수와 쳐내기의 반대 방향](impact.md), 두 번째 처치의 짧은 음과 완성음으로 결과를 나눈다. [쌍체전](rift.md)에서 회전 중 발사부가 남아도 겹친 몸 전체가 갈라지지는 않는다. 저녁별 피격 직후 발사음도 기존 비교에서 개선 우열이 약했다. 카메라 흔들림이나 음량을 키우기 전에 사람이 다음 공격 방향과 시작을 짚는지 본다. 새 청취나 패드 체감 평가는 없다.

4. **보스의 공정성과 긴장 · 후속**
   카잔의 일부 보스는 긴 연계로 자기 기력을 써 마지막에 무너뜨리기 좋다. Silksong의 대칭으로 움직이는 두 상대는 한쪽을 추적하는 훈련이 된다. 엇빛도 [선돌지기](keeper.md)의 빔을 받으며 돌격을 기다리고 [그늘바람](ruler.md)과 드론 사이에서 표적을 고른다. [첫밤의 문양](../13-episode-validation.md)을 끈 뒤 공급탄을 거두는 30틱은 성공의 보상이다. 준비된 입력의 성공만으로 초견에 반격할 틈을 읽었다고 할 수 없다. 다음에는 첫 실패 직후 무엇을 기다렸다가 언제 막기를 풀 것인지 묻는다. 답이 흔들리는 동작만 전조부터 회복까지 검토한다.

5. **탐험·손실·재도전과 성장 · 후속 [#239](https://github.com/SaehwanPark/eotbit/issues/239)**
   Another Crab’s Treasure는 보스방 바로 앞에서 회수를 시작하고 카잔은 패배한 시도에서도 성장할 수 있다. Silksong의 반복 이동은 평자에게 피로를 남겼다. 엇빛은 [큰길과 곁길의 추락 비용](https://github.com/SaehwanPark/eotbit/blob/6998bd4/index.html#L162)이 다르고 비석 이동과 메아리 회수로 위험을 조절한다. 빔 비용을 줄이는 지킴과 적중 후 전환을 보상하는 [그늘바람 빛씨](../../src/shell/ui/shrine.ts#L43)는 다음 공방을 바꾼다. [두 칼의 예고](../screenshots/a8-preview.png)는 장착 손실까지 보여 준다. 정작 막다 죽으면 [관통 안내](https://github.com/SaehwanPark/eotbit/blob/6998bd4/src/shell/ui/hud.ts#L287)는 사라지고 [패배 화면](https://github.com/SaehwanPark/eotbit/blob/6998bd4/src/shell/ui/hud.ts#L578)에 공격과 검의 색이 남지 않는다. 치명 관통이 확실할 때만 그 두 색을 남기자. 재도전에서 장비보다 막는 색을 먼저 고칠 근거다. [201틱 관통](../../tools/play/scenarios/defense.json)은 **생존** 예시이며 치명 사례의 재현은 후속 이슈에 남겼다.

6. **변주와 다음 장소에 대한 기대 · 조건부 강점**
   인왕 3의 서로 다른 지형은 탐험을 살렸지만 수집물 과밀은 피로를 줬다. 카잔도 풍경을 바꿔도 일반전과 보스전의 반복이 지적됐다. 엇빛은 [해안](return.md)에서 지나간 탄을 다시 보고 [갱도](mine.md)에서 검으로 시야와 표식을 바꾸며 [묘지](sky.md)에서 공중 전환으로 디딜 곳을 고른다. 같은 동사를 길 찾기에 쓰는 변주가 좋다. 다만 장별 기록만으로 두 보스 구조의 반복 피로를 배제할 수 없다. 다음 감사에서는 연속한 두 장에서 직전 장의 습관을 처음 버린 지점을 찾는다. 답이 없을 때만 기존 지형과 적의 만남을 앞당기는 안을 검토한다.

7. **세계·공간·음향 · 시각 강점, 정서 보류**
   Another Crab’s Treasure에서는 껍데기의 파손과 교체가 바다의 쓰레기를 계속 보게 한다. 엇빛은 [왕도의 낮은 처마와 묘지의 낙차](../screenshots/a6-duels.jpg), [두 기사의 다른 준비 자세](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/a5-waves.jpg), [해가 지는 끝](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/g22-sunset.jpg)으로 거리를 나눈다. [악곡 제어](../../src/shell/audio/score.ts)의 침묵은 제목의 저물지 않는 해를 뒤집는 선택이다. 장면 사이의 소리만으로도 그 변화를 예감할 수 있는지는 알 수 없다. 첫 진입과 일몰을 이어 경험한 사람이 어느 순간을 기억하는지 듣기 전에는 악기나 장식을 늘리지 않는다.

8. **도움말과 정보 · 우선 [#238](https://github.com/SaehwanPark/eotbit/issues/238)**
   Nine Sols는 첫 보스가 받아치기를 익혔는지 묻고 성공하면 바로 반격 자원이 생긴다. 엇빛은 [첫 교전](../screenshots/a3-controls.jpg)에 막기와 전환을 남겼지만 [도움말 첫 문장](https://github.com/SaehwanPark/eotbit/blob/6998bd4/index.html#L122)의 ‘반대 색’이 탄 기준인지 적 기준인지 모호하다. [흑색 드론의 백탄](drone.md)을 백검으로 흡수한 뒤 기본 약공격으로 백검을 유지해 그 드론을 베면 [상성 2배, 흑검으로 바꾸면 1배](../../src/domain/combat/polarity.ts). 무조건 바꾸면 오히려 손해다. 안내에서 **막을 때는 탄과 같은 색, 벨 때는 적과 반대 색**으로 비교 대상을 밝힌다. 반대로 백색 적이면 검을 바꾼다는 것까지 한 설명으로 전달되는지 확인한다.

9. **엇빛만의 재미 · 유지**
   Nine Sols는 받아쳐 얻은 기를 폭발까지 방해받지 않을 틈에 건다. 엇빛의 차이는 방어와 공격에 더해 다음 처치의 색까지 따로 고르는 데 있다. [바람길 기록](aesthetics.md#한-수-남았을-때)에서는 1,371·1,458틱에 다른 단수의 약공격으로 두 백색 적을 쓰러뜨리고 1,500틱 유도탄으로 세 번째를 마쳤다. 전환해도 처치 순서가 남아 회복을 노릴 수 있다. 자동으로 따라온 보상과 의도한 선택은 구별해야 한다. 둘째 처치 뒤 다른 색의 가까운 적을 두고 세 번째 표적을 왜 골랐는지 묻는다. 이 의도가 드러나야 단순한 색 맞추기 이상의 선택 이유라고 판단할 수 있다.

### 다음 판정에 필요한 사람의 근거

처음 보는 장르 이용자에게 정답을 먼저 알려 주지 않는다. 소개 장면 뒤 예상한 행동, 첫 흡수 뒤 실제 검 선택, 첫 패배 뒤 바꾼 행동을 차례로 기록한다. 이어서 계속할지와 그 이유, 다른 작품을 고른다면 어떤 순간 때문인지 자유롭게 듣는다. 설명을 들은 뒤의 성공은 분리한다. 손맛·음향 피로·구매 의향은 이번에 측정하지 않았다.

기존 #218–221의 탄·처치음·키·진입축, #226–227의 조형·거리, #232의 혼합음, #234의 장착 예고는 재등록하지 않는다. 두 새 과제는 안내의 비교 대상과 치명 판정의 보존에 한정한다. 감사 당시에는 구현과 버전을 유지했다. 아래에 두 이슈의 반영 결과를 기록한다.

## 흰칼로 백탄을 받은 뒤

[#238](https://github.com/SaehwanPark/eotbit/issues/238) · v0.79.0 · [도움말 첫 화면](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/polarity-guide.png). 흡수는 탄과 같은 색으로, 약공격은 적과 반대 색으로. 반격 항목에서 흑색 적을 그대로 벨 때와 백색 적을 노릴 때를 나란히 읽을 수 있다. 난이도 선택에서도 보통은 탄, 어려움은 적을 짚는다.

창 없는 Playwright Chromium 1280×720, DPR 1, high. 새 게임에서 난이도 설명이 각 한 줄에 들어왔다. 처음 쓴 헤드리스 셸이 시점 잠금을 거부해 Playwright의 Chromium에서 시드 2026 보통 들머리를 이어 열었다. 클릭으로 잠근 뒤 I로 도움말을 열면 잠금이 풀렸다. I로 닫고 클릭해 다시 잠근 뒤 W로 바람길까지 59m에서 58m로 움직였다.

별도로 [훈련장 모의 전투](../../src/tests/simulation/room.ts)에서 기본 장비로 12틱에 백탄을 흡수했다. 체력 100, 해방 16에서 막기를 풀고 보호막 없는 흑색·백색 적을 한 번에 벴다. 약공격 1격의 피해는 흰칼을 유지하면 각각 40·20, 검은칼로 바꾸면 20·40이었다. 판정과 소리는 그대로다. 사람이 설명을 처음 읽고 어느 칼을 고르는지는 확인하지 않았다.

## 막다가 쓰러졌을 때

[#239](https://github.com/SaehwanPark/eotbit/issues/239) · v0.80.0 · [훈련 종료 화면](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/fatal-pierce.png). “흑탄이 흰칼의 방어를 관통했습니다.” [체력이 처음 0이 된 판정](../../src/simulation/fighter.ts)이 `PIERCE`일 때만 공격과 칼의 이름을 도움말과 같은 두 색으로 쓴다. 지면파는 탄과 방어 판정을 공유하지만 화면에는 파동으로 표시한다.

창 없는 Playwright Chromium 1280×720, DPR 1, high. [시드 1 방어 입력](../../tools/play/scenarios/defense.json)의 기존 기록에서는 201틱에 흑탄이 피해 11을 줘 체력 89가 남았다. 개발용 초기 체력만 11로 낮추니 123틱 완벽 흡수부터 201틱 관통까지 기존과 같은 이벤트가 이어지고 그 틱에 쓰러졌다. 274틱에 R로 체력 100을 회복한 뒤 Tab으로 다시 시작해 막지 않았다. 637틱 일반 피격사에는 색 안내가 없었다.

필드와 연습에서는 접촉 조건을 따로 만들었다. 필드에서 흑색 파동에 쓰러진 뒤 메아리 230과 비석 복귀 안내가 남았다. [선돌지기 연습](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/fatal-beam.png)에서 검은칼로 백색 빔을 막으면 첫 접촉에만 관통 이벤트가 났다. 세 번째 접촉에서 체력 1이 모두 닳아도 두 색이 보였다. R로 같은 결투가 다시 시작됐고 Q로 복귀 요청이 들어갔다. 본편 저장값은 같았다. 같은 틱에 방어를 관통한 뒤 일반 피격으로 체력이 0이 되면 그 뒤 관통이 다시 기록돼도 원인을 표시하지 않았다.

효과음 100%에서 관통음과 패배음이 201틱에 함께 시작하고 255틱에 낙검음이 따로 울렸다. 재생 기록과 Web Audio 혼합 출력 한쪽 채널을 확인했다. 수동 진행이므로 실제 스피커의 균형과 사람이 재도전 때 무엇을 바꾸는지는 미판정이다.
