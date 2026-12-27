# 빛칼 개편 검증 기록

Chrome 159, 1280×720, 시드 2026. 별도 표기가 없으면 훈련장에서 시작한다. 입력을 고정 틱으로 두 번 재생해 초기화 전후 상태와 이벤트를 비교한다. 개편 전 기준은 [ea157be](https://github.com/SaehwanPark/eotbit/commit/ea157bee3c4ba712bc2ce867d1e5f5f7b123fc77)다. [목표 자세와 타격 시간](17-saber.md)

## 질주와 급정거

| 혼합 탄막 108틱 · 기존 | 같은 입력 · 오른쪽 어깨 밖으로 들기 |
|---|---|
| [낮게 든 검](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-stride-before.jpg) | ![탄 사이로 읽히는 검 끝](screenshots/saber-stride.jpg) |

- [제동과 막기](../tools/play/scenarios/saber-stride.json)에서 42틱까지 전진하고 43틱에 멈춘다. 방어막이 없다. 52틱 재시작 뒤 [고정 시점 흑검](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-lock.jpg)으로 달려 84틱에 막으면 그 틱에 바로 `GUARD_START`와 경과 0을 확인한다. 처음에는 드론에 부딪혀 키를 놓기 전에 멈춰서 접근 거리를 줄이고 실제 이동도 검사했다.
- [혼합 탄막](../tools/play/scenarios/saber-barrage.json)에서 108·221틱의 여섯 발을 확인한다. 원래 길이로 검을 세우면 오른쪽 백탄에 닿아 질주 중 칼날을 86%까지 줄였다. 109틱 제동과 222틱 막기를 대조했다. 두 입력표 모두 전후 관측값이 일치했다.
- `npm run test:saber-audio`는 별도 Chrome 세션에서 Web Audio의 시작·종료를 센다. 2초 경계에서 험이 다시 시작하지 않았다. 빔 흡수 중 검 험 한 겹과 공명용 발진기 세 개가 함께 유지되고 막기를 풀면 검 험만 남았다. 제동음은 한 번, 전환과 재시작 뒤에는 험 한 겹, 음소거·일시 정지·포커스 상실 뒤에는 0개였다. 재생 속도 표본은 0.985배였다. 브라우저가 보고한 기본 지연과 출력 지연의 합은 약 37ms였다. 기기별 실제 청취 지연은 측정하지 않았다.

## 질주 직후 1격

| 반대 색 절단 · 44틱 | 동색 반발 · 102틱 |
|---|---|
| [백검과 절단선](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-snap.jpg) | [흑검과 반발 불꽃](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-rebound.jpg) |

[첫 베기](../tools/play/scenarios/saber-first.json)의 35→36틱에서 손잡이를 그대로 이어 받는다. 기존에는 질주에서 공격으로 넘어가며 검이 낮아지고 접촉하는 순간 표적으로 꺾였다. 지금은 왼발과 골반으로 먼저 받으며 양손으로 그린 궤적과 적의 실제 접촉점을 분리한다. 이동을 더하지 않고 42~46틱에 판정, 47~62틱에 회복한다. 두 번의 재생 모두 0.43.0과 상태·이벤트가 같았다.

`npm run test:saber-audio`에서 스냅 뒤 42틱은 절단음, 102틱은 반발음이 한 번씩 났다. 115틱 허공은 스냅만, 128틱 공중은 종전 스윙만 재생했다. 배포 음원의 10ms 평균 제곱 음량 정점은 100ms다. [두 표적](../tools/play/scenarios/saber-pair.json)을 함께 베면 71틱에 흑색과 백색이 각각 40·20 피해를 받지만 첫 접촉인 절단음만 난다. 히트스톱은 단위 검사에서 동색 35ms, 반대 색 45ms, 추가 표적 0ms였다.

## 2격의 올려베기

![왼쪽 아래에서 오른쪽 쇄골로 향하는 2격](screenshots/saber-rise.jpg)

[연계 경계](../tools/play/scenarios/saber-rise.json)의 58틱에 1격이 끝나고 59틱에 왼쪽 아래에서 바로 2격을 시작한다. 65~69틱은 판정, 70~84틱은 회복이다. 위 화면은 67틱이다. 표적을 고정한 31~84틱 표본에서 카메라의 좌우각은 0, 상하각은 0.49라디안이었다. 131틱에는 유예 끝에서 2격이 나갔고 한 틱 더 기다린 185틱에는 1격으로 돌아왔다. 0.44.0의 입력 기록을 다시 재생해 두 회차 모두 188틱까지 22개 관측값과 이벤트가 일치했다.

제자리 연계에서 검 끝의 가로 이동 폭은 1격 3.90m, 2격 4.10m다. 처음에는 유예 끝에 낮은 검을 왼쪽으로 옮길 때 한 틱에 약 3m 튀었다. 검이 정면을 거치도록 회전시켜 최대 약 1.7m로 줄였다. 즉시·9틱·18틱을 기다린 경우 모두 첫 준비 틱에 손잡이와 칼끝 위치가 직전 자세와 같다. 200ms 상승음의 정점은 100ms다. Chrome에서 상성별 첫 접촉음, 두 표적의 절단음 한 번, 허공의 상승음만 확인했다. 두 표적에 접근하는 동안 별도로 피격음과 백탄 발사음도 난다.

## 3격의 제동과 방전

| 백검 · 오른쪽 62.9°의 표적 | 흑검 · 백탄 사이의 동색 적중 |
|---|---|
| ![낮은 곡선과 옆 표적 절단](screenshots/saber-burst.jpg) | [붉은 테두리가 있는 파편](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-shards.jpg) |
| 오르막에서 식는 검 끝 | 절벽 밖에서 멈춘 검 끝 |
| [오르막 279틱](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-slope.jpg) | ![벼랑 177틱](screenshots/saber-cliff.jpg) |

- [3연타](../tools/play/scenarios/saber-slam.json)에서 54틱에 시작하고 63~68틱에 판정, 69~92틱에 회복한다. 제자리에서 머리 위로 검을 모으고 무릎으로 받는다. 이전에는 옆 표적 쪽으로 검이 꺾였다. 지금은 정면의 좁은 궤적 아래에서 방전하고 실제 접촉점에 절단선이 열린다. 221틱 오른쪽 반대 색 피해 68, 350틱 정면 동색 피해 34는 그대로다. 방전은 새 판정을 만들지 않는다.
- 생성기 5 바람마루 들머리 비석 0에서 [오르막](../tools/play/scenarios/saber-slope.json)은 W로 210틱, [절벽](../tools/play/scenarios/saber-cliff.json)은 D로 108틱 이동한다. 3격을 시작하고 시점을 돌려 옆에서 확인했다. 발 위치는 고정했다. 기존에는 오르막에 칼이 묻혔다. 판금과 양손 보정 뒤 끝점과 지면의 차이를 재니 평지는 7.5cm, 오르막은 약 7.4cm였다. 회복 후반에 잠깐 다시 묻히는 구간까지 보정했다. 절벽 밖에서는 식지 않는다. 세 기록의 관측 64개와 이벤트 모두 0.45.0과 일치했다.
- 하강음 정점은 150ms다. Chrome에서 첫 적중에만 절단음 또는 반발음에 방전음을 한 번 겹쳤다. 허공은 회복 첫 틱의 냉각음만 추가됐다. 두 적을 동시에 때리는 검사에서 동색 정지 75ms, 반대 색 90ms, 둘째 표적은 0ms였다. [공중 공격](../tools/play/scenarios/saber-first.json)과 [근접 해방](../tools/play/scenarios/slash.json)은 종전 스윙과 해방음을 유지한다.

## 전환 가능 표시와 실제 전환

| 3격 적중 뒤 239틱 | 240틱 · 전환 성공 | 243틱 · 흑검 완성 |
|---|---|---|
| [낮은 백색 방전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-before-switch.jpg) | ![방전 종료와 검 재점화](screenshots/saber-ignite.jpg) | [처치 색을 유지한 채 펼친 새 검](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-lit.jpg) |

[1격 전환](../tools/play/scenarios/saber-ignite.json)에서 첫 접촉은 공격 시작 6틱 뒤다. 10틱에 누른 입력은 46틱에 검·소리를 바꾸지 않고 다음 틱에 한 번만 처리됐다. 11틱과 18틱에 직접 누른 경우도 각각 96·152틱에 후딜을 끊고 기력 12를 회복했다. 19틱에 누른 227틱은 일반 전환으로 회복 동작과 기력을 유지했다. 233틱 전환 직후 바로 누른 입력은 쿨타임 중 만료됐다.

| 171틱 · 일반 전환에 앞선 보상이 남았던 화면 | 같은 입력 · 새 색과 실제 보상에 맞춘 화면 |
|---|---|
| [일반 전환에 남아 있던 성공 문구](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-old-prompt.jpg) | [일반 전환에는 성공 문구 없음](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-normal.jpg) |

[2·3격 연계](../tools/play/scenarios/saber-cancel.json)의 103·240틱에는 검을 흑색으로 바꿔도 백색 처치 1콤보가 이어진다. 350틱에는 백검으로 전환한다. 다음 막기·회피에 이전 회복 자세가 남지 않는다. 두 입력표 모두 0.46.0과 상태·이벤트가 두 회차 일치했다. Chrome에서 재생한 파형과 배포 파일의 표본을 대조해 전환 열 번의 실제 색·험·HUD와 성공음 여섯 번, 일반음 네 번을 확인했다. 전환이 성립하지 않은 입력에는 두 소리 모두 없었다.

[경계 검사](../src/tests/simulation/rhythm.test.ts)에서 각 단수 마지막 판정에 처음 맞힌 경우에도 12틱 뒤까지 성공, 13틱 뒤부터 일반 전환이다. 뒤늦게 두 번째 표적을 맞혀도 첫 접촉 기준을 유지한다. 흡수력 13과 그늘바람의 빛씨를 새 검에 적용하면 기본 12에 3과 6을 더한다. 기력이 부족할 땐 21, 1격 비용 14만 비었을 때는 실제로 회복한 14가 기록됐다.

## 두 보스의 돌격과 반격

0.42.0과 0.48.0에서 같은 입력표를 각각 두 번 재생했다. 바람마루, 보통, 생성기 6, 생명력 22·지구력 15, 나머지 10, 검 강화 0이다. 저장과 조작만 사용했다. 두 버전의 Chrome 기록에서 카메라·플레이어·적·탄막을 비롯한 전체 관측값과 이벤트를 대조했다. 표의 그림을 열면 원래 크기로 볼 수 있다.

### 선돌지기

[들머리부터 걸어가는 입력](../tools/play/expedition/saber.ts)으로 3468틱에 진입했다. 3720틱에 백색 빔을 완벽 흡수한다. 3822틱에 빔 위로 금빛 고리가 나타나고 3852틱에 돌진한다. 빔을 놓으면 화면 아래의 ‘빔 흡수’가 사라진다. 3876틱에 다시 막아 3881틱에 쳐냈다. 3889·3916·3945틱의 피해는 20·24·34, 3951틱에 흑검으로 바꾸며 기력 12를 받는다. 3954틱까지 두 버전의 관측 147개와 이벤트 486개가 모두 일치했다.

| 틱과 상황 | 0.42.0 | 0.48.0 |
|---|---|---|
| 3822 · 선돌지기 · 빔 흡수 중 돌격 경고 | [개편 전 선돌지기 · 빔 흡수 중 돌격 경고](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-mono-warning-before.jpg) | ![개편 뒤 선돌지기 · 빔 흡수 중 돌격 경고](screenshots/saber-mono-warning.jpg) |
| 3875 · 쳐내기 직전 | [개편 전 쳐내기 직전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-mono-parry-before.jpg) | [개편 뒤 쳐내기 직전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-mono-parry.jpg) |
| 3881 · 쳐내기 판정 | [개편 전 쳐내기 판정](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-mono-hit-before.jpg) | [개편 뒤 쳐내기 판정](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-mono-hit.jpg) |
| 3882 · 쳐낸 다음 틱 | [개편 전 쳐낸 다음 틱](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-mono-stunned-before.jpg) | [개편 뒤 쳐낸 다음 틱](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-mono-stunned.jpg) |

### 그늘바람

[문 앞 비석부터 재생](../tools/play/scenarios/saber-eclipse.json)해 476틱에 진입했다. 1071틱에 드론 세 대가 등장한다. 1560·1587틱에 그늘바람을 두 번 베고 12틱 걸어 드론 쪽으로 옮겼다. 1628틱에 드론 1102가 3격 피해 34를 받는 순간 돌격 경고가 시작된다. 1634틱에 백검으로 바꾸고 1637틱에 검이 다 펴진다. 1670틱에 돌격이 시작된다. 1676틱에 막아 1677틱에 쳐냈다. 1688틱까지 관측 36개와 이벤트 119개가 일치했다. 후방 흑탄이 ‘전환 성공’과 기력 회복량을 덮던 문제도 같은 화면에서 확인했다.

| 틱과 상황 | 0.42.0 | 0.48.0 |
|---|---|---|
| 1628 · 그늘바람 · 드론 3격과 돌격 경고 | [개편 전 그늘바람 · 드론 3격과 돌격 경고](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-warning-before.jpg) | [개편 뒤 그늘바람 · 드론 3격과 돌격 경고](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-warning.jpg) |
| 1630 · 적중 뒤 흑검 방전 | [개편 전 적중 뒤 흑검 방전](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-shards-before.jpg) | ![개편 뒤 적중 뒤 흑검 방전](screenshots/saber-knight-shards.jpg) |
| 1634 · 기력 12 회복과 검 전환 | [개편 전 기력 12 회복과 검 전환](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-ignite-before.jpg) | [개편 뒤 기력 12 회복과 검 전환](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-ignite.jpg) |
| 1670 · 돌진과 후방 흑탄 | [개편 전 돌진과 후방 흑탄](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-rush-before.jpg) | ![개편 뒤 돌진과 후방 흑탄](screenshots/saber-knight-rush.jpg) |
| 1677 · 쳐내기 판정 | [개편 전 쳐내기 판정](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-hit-before.jpg) | [개편 뒤 쳐내기 판정](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-hit.jpg) |
| 1680 · 쳐낸 뒤 무방비 | [개편 전 쳐낸 뒤 무방비](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-stunned-before.jpg) | [개편 뒤 쳐낸 뒤 무방비](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-knight-stunned.jpg) |

[640×360에서 겹치지 않는 체력과 쳐내기, 후방 표식과 기력 회복량](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-compact.jpg)

[화면 크기 검사](../tools/play/saberHud.ts)에서 640×360으로 줄였을 때 체력 수치와 쳐내기 안내가 겹쳤다. 작은 화면의 상태 막대와 적 체력 막대를 좁히고 전환 안내 위에 표식 공간을 남겼다. 1670틱을 1280×720, 960×540, 800×450, 640×360, 568×320으로 재생해 두 쌍의 표시 사이에 각각 여백이 있는지 검사한다. 마우스 시작 위치는 각 창의 중앙이다. 처음에는 640×360 창의 바깥 경계에 포인터가 있어 우클릭이 빠졌고 801틱에 돌격 피해 28을 받았다.

### 자유 시점과 근접 고정

| 등 뒤 백탄 · 96틱 | 흑탄 · 173틱 | 돌격과 3격 · 369틱 |
|---|---|---|
| [둥근 백탄 표식](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-rear-white.jpg) | [마름모 흑탄 표식](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-rear-black.jpg) | [화면 밖 돌격과 빔 옆의 수직 베기](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/saber-rear-charge.jpg) |

[자유 시점](../tools/play/scenarios/saber-compass.json)에서 오른쪽으로 78틱 돌아 적을 등졌다. 306틱에 빔 옆에 서서 3연타한다. 같은 방향의 빔 표식이 366틱부터 돌격 표식으로 바뀐다. 좌우각 3.12, 상하각 0.49라디안을 유지했다. 396틱까지 관측 19개와 이벤트 19개가 두 버전에서 일치했다.

[카메라 검사](../src/tests/shell/saberCamera.test.ts)는 자유·근접 고정 시점에서 같은 위치의 대기 화면과 공격 화면을 92틱 동안 매 틱 비교한다. 2.5m 거리에서는 매 적중에 짧은 위치 진동이 있었고 3.05m에서 빗나간 세 번에는 없었다. 관측한 네 경우 모두 카메라 회전이 같았다.

## 음성 우선순위와 저역을 줄인 검사

[채널 포화 검사](../tools/play/saberMix.ts)는 로컬 테스트 서버에서만 8개의 효과음으로 재생 채널을 먼저 채운다. 빔 조준 2종, 착지, 3콤보, 참격 4종을 같은 틱에 시작하고 다음 틱에 아래 네 신호를 요청했다. [Web Audio 관측](../tools/play/audioProbe.ts)은 실제로 시작한 버퍼와 재생 위치를 센다. 같은 길이의 동색 반발음과 일반 전환음은 PCM 표본으로 구분했다.

| 버전 | 돌격 경고 | 쳐내기 | 완벽 흡수 | 전환 성공 |
|---|---|---|---|---|
| 0.42.0 | 재생 | 재생 | 누락 | 누락 |
| 0.47.0 | 재생 | 재생 | 누락 | 재생 |
| 0.48.0 | 재생 | 재생 | 재생 | 재생 |

- 네 신호가 들어온 뒤에도 효과음은 8개다. 백검의 별도 험 게인은 포화 직전 0.229에서 100ms 뒤 0.042로 내려갔다. 다른 조합에서는 방전 시작 6틱 뒤 냉각까지 겹쳤을 때 그 둘의 여음을 45ms 동안 줄였다. 나머지 6개는 계속 재생됐다. 시뮬레이션을 멈춰 둬도 실제 종료 시점에 채널을 회수해 8개를 다시 재생할 수 있었다.
- [배포용 반발음](../public/saber/rebound.wav)의 350Hz 고역 통과 후 파일 전체 평균 레벨은 −36.4에서 −30.8dBFS로 변했다. 원음의 길이는 340ms 그대로이고 보정 뒤 필터를 거치기 전 파일의 최고 레벨은 −4.4dBFS다. FFmpeg의 `highpass=f=350:p=2,volumedetect`로 확인했다.
- [저역 검사](../src/tests/shell/saberAudio.test.ts)에서는 실제 재생 배율로 스윙과 접촉음을 겹쳐 수치를 계산했다. 350Hz 아래를 줄여도 동색은 접촉 40~90ms, 반대 색은 130~180ms의 평균 제곱 레벨이 세 단수 모두 같은 구간의 허공보다 4dB 이상 컸다. 3격의 방전과 빗나간 뒤 냉각도 포함했다. Chrome이 보고한 기본 지연과 출력 지연의 합은 약 37ms다. 물리적인 스피커 청취나 입력에서 귀까지의 지연은 측정하지 않았다.

## 반복 전투의 프레임 시간과 남은 소리

Chrome 159.0.8154.113 창, ANGLE Metal, Apple M3 Max, 1280×720, 기기 배율 1에서 측정했다. 당시 [전투 측정](../tools/play/saberProfile.ts)은 두 보스의 마지막 360틱과 [2·3격 전환](../tools/play/scenarios/saber-cancel.json)의 354틱에 재시작 한 틱을 더한 355틱씩 네 회를 재생했다. 현재는 [표준 플레이](contributing/engineering.md#표준-플레이)에서 선택한 장면의 효과음만 한 번 확인한다. 아래 프레임 수치는 과거 진단 기록이다. 배경음악은 0이고 판정 정지가 포함된다. 같은 입력 파일과 측정 도구로 각 버전을 따로 실행했다. 아래 값은 프레임 간격의 95·99백분위와 최댓값이며 단위는 ms다.

| 구간 | 0.42.0 · p95 / p99 / 최대 | 0.48.0 · p95 / p99 / 최대 | 0.48.0 FPS |
|---|---:|---:|---:|
| 선돌지기 3595~3954틱 | 10.1 / 10.3 / 10.4 | 10.1 / 10.3 / 10.4 | 119.97 |
| 그늘바람 1329~1688틱 | 10.1 / 10.3 / 10.4 | 9.9 / 10.3 / 10.4 | 120.00 |
| 훈련장 1회 | 9.9 / 10.3 / 10.4 | 10.1 / 10.3 / 10.4 | 120.00 |
| 훈련장 2회 | 10.1 / 10.3 / 10.4 | 9.9 / 10.3 / 10.4 | 120.00 |
| 훈련장 3회 | 10.1 / 10.3 / 10.4 | 10.2 / 10.4 / 10.4 | 120.00 |
| 훈련장 4회 | 10.0 / 10.3 / 10.4 | 10.2 / 10.3 / 10.4 | 120.00 |
| 별도 연속 교전 35초 | 9.2 / 9.3 / 9.4 | 10.0 / 10.3 / 10.4 | 120.00 |

- 두 버전 모두 25ms 초과 프레임은 0개였다. 별도 연속 교전은 각각 4,201프레임이며 새 버전의 p95는 0.8ms 늘었다. 훈련장 네 회의 지오메트리 수는 개편 전 32, 적용 후 34로 각 실행 안에서 일정했다. 텍스처는 19개로 같았다. 기본 경로를 한 번 더 측정했을 때 가장 긴 간격은 선돌지기에서 15.1ms였다. 이 수치는 측정한 기기와 구간에만 해당한다.
- 선돌지기에서 돌격·완벽 흡수·쳐내기·전환 성공·방전은 각 1회, 그늘바람에서 돌격·쳐내기·전환 성공·방전은 각 1회였다. 훈련장 네 회의 전환 성공 12회, 일반 전환 4회, 방전 8회를 확인했다.
- 틱 정지 1초 뒤에는 세 경로 모두 개편 전후 일회성 효과 0개, 빔 공명 0개다. 개편 뒤 검 험은 선돌지기에서 흑색, 그늘바람과 훈련장에서 백색이 한 겹씩 남았다. M으로 끄면 모두 0개다.
- 바람마루 두 곁길과 강화를 포함한 완주 입력도 0.42.0과 0.48.0에서 두 번씩 대조했다. 26,207틱의 관측 706개와 이벤트 2,453개가 일치했다. 11,267틱과 26,172틱에 보스를 격파했다. 사망 0회, 쳐내기 15회다. 구름 명암이 다른 23쌍의 판정과 이벤트도 같았다.
- [빔 안내 검사](../src/tests/shell/beam.test.ts)에서는 접촉을 끝낸 뒤 일반 흡수 문구가 비석 안내를 가리지 않으며 완벽 흡수의 24틱 표시는 유지된다. 시드 2026의 일곱 장 본선을 두 번 재생해 새 회차 들머리 비석까지 같은 상태로 복귀했다.

### 로컬 재현

```sh
npm run play -- saber-monolith
npm run play -- tools/play/scenarios/saber-eclipse.json
npm run play -- tools/play/scenarios/saber-compass.json
npm run play -- tools/play/scenarios/saber-cancel.json
npm run play -- journey
npm run play -- new-run-2026
npm run test:focus
npm run test:visibility
npm run test:saber-audio
npm run profile:saber
npm run profile -- 35 duel
```

`npm run play`가 남긴 `.playtest/run-…/record.json`을 다시 입력하면 같은 저장·시드·조작을 쓸 수 있다. 예전 버전을 별도 경로에 준비한 경우 그 루트에서 새 버전의 `tools/play/saberProfile.ts`를 `node_modules/.bin/tsx`로 실행하고 선돌지기·그늘바람·전환 기록의 절대 경로를 차례로 전달한다. 0.42.0의 채널 포화 비교는 같은 방식으로 `tools/play/saberMix.ts --before`를 실행한다.
