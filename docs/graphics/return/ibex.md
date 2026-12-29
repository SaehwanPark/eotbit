# 옛 돌담에서 뿔의 방향을 받치는 앞굽

[#337](https://github.com/SaehwanPark/eotbit/issues/337) · [독립 대조](medium-112.md) · [R8의 공명수](../r8/README.md#공명수) · [백검병의 디딤](footing.md) · [원화 여섯 장](../r1/originals.sha256)

시작은 v0.113.0, `c4b6abf023827fc9ea2da9fbf0b7a73a5436aeb0`이다. 공명수 전용 원화는 없다. [기사와 드론](../../concept-art/knight-and-drones.jpeg)에서 각진 갑주의 겹과 그늘을, [혼합 탄막](../../concept-art/mixed-barrage.jpeg)에서는 양쪽 탄과 적의 분리를 본다. 뒤로 휜 뿔 두 개, 네 갈래 다리와 갈라진 굽은 [기존 산양형 보완 디자인](../r8/watch-beast-v1.json)에서 이어 간다.

## 같은 자리에서 공격한 적 구별하기

| [검이 막에 닿는 1322틱](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/rim-1322.png) | [오른손을 거두는 1331틱](rim-1331.png) |
| --- | --- |
| [검병과 옆에서 선 공명수](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/rim-1322.png) | ![칼을 회수하는 검병과 공명수](rim-1331.png) |

- [92e0b3f의 일반 진행](passage.webm) 20–23초에는 오른쪽 검은 공명수의 뿔과 둥근 견갑이 검사 쪽을 향한다. [실제 쳐낸 상대](passage.json)는 1273틱의 돌격형 드론 26이다. 1306틱에 백검병 17이 쓰러진다.
- [89760ff의 별도 재생](rim.webm)에는 오른쪽의 흰 공명수와 왼쪽 검병이 같이 남는다. [기록](rim.json)의 1296틱은 드론 20과 뒤에서 날아온 탄, 1322틱의 막음은 검병 17의 베기다. 이때 움직이는 칼과 달리 공명수의 어깨는 굵은 테처럼 남고, 허리까지 통으로 이어져 앞다리가 어디서 접히는지 묻힌다.

[현행 공격 순서](../../../src/simulation/field/fieldEnemy.ts)에서 공명수는 첫 동작에 두 앞굽을 올려 파동을 내고 다음 차례에 돌격한다. 몸이 접근하는 장면, 검병과 드론이 치는 장면, 공명수 자신이 돌격하는 장면을 나눠 본다. 날아오는 탄과 검사에게 겹친 뿔만으로 공격한 적을 추정하지 않는다.

## 보완 도판에서 정한 굽과 겹판

2026-12-28 UTC, [생성 기록](ibex-load-v1.json) · [개발용 도판 해시](ibex-sheet.sha256). OpenAI ImageGen에 `watch-beast-v1`, `watch-turn-v1`, 기사와 드론 원화를 이 순서로 넣었다. 이 작업본의 `art/rebuild/sheets/ibex-load-v1.png`는 개발용으로 보관한다. 원화에는 없는 부분을 설계한 그림이며 픽셀은 모델이나 표면에 쓰지 않는다.

- 왼쪽 위 측면과 오른쪽 위 앞 사선에서 목 뒤의 세 판은 어깨 쪽으로 눕는다. 긴 견갑판의 위쪽은 뒤로 물러나고 끝은 가슴 앞쪽을 가리킨다. 그 아래 어두운 삼각 사이에서 앞다리가 굽혀진다.
- 가장 낮은 앞가슴부터 세 갈비판이 뒤로 올라가면서 배 아래로 여백이 생긴다. 작아진 허리 뒤로 골반과 넓적다리, 뒤로 솟은 발목과 가는 정강이가 차례로 꺾인다.
- 왼쪽 아래의 긴 돌입, 오른쪽 아래의 앞으로 디딘 두 굽과 낮아진 어깨를 동작 기준으로 삼는다. 아래 두 컷은 요청한 흑백 차이가 약해 재질 기준에서 제외했다. 정측면에서 겹친 굽의 실제 너비와 뿔 위치는 [기존 축](../../../tools/art/rebuild/watch/ibex_axes.py)과 정면을 우선한다. **형태 보완 입력 통과.**

## 접힌 면과 안쪽 관절

[제작 스크립트](../../../tools/art/rebuild/watch/bestiary.py)는 도판의 해시를 확인하고 한 번에 한 파츠를 만든다. Blender 5.3.1의 미터 단위에서 앞은 −Y, 위는 +Z다. `check.py`로 각 솔리드의 면과 법선, UV, 자기 교차를 확인한 뒤 다시 열어 측면·앞 사선·정면·뒤 사선으로 봤다. 좌우 대칭인 다리는 한쪽만 꺼냈다. 이 검사는 서로 다른 부품의 간섭을 잡지 못한다. 조합과 접힌 자세도 따로 봐야 한다.

| [목덜미 v4](nape-v4.png) | [가슴 v3](keel-v3.png) |
| --- | --- |
| ![목의 세 겹과 턱 아래 굽힘판](nape-v4.png) | ![목을 받아 양쪽으로 올라가는 가슴](keel-v3.png) |
| [배와 등 v4](flank-v4.png) | [견갑 v3](scapula-v3.png) |
| ![뒤로 갈수록 드러나는 허리와 꼬리](flank-v4.png) | ![가슴에 붙은 견갑 아래 관절판이 따로 접힌다](scapula-v3.png) |

- `nape-v1`에서 짧은 옆판 끝이 등 밖으로 나왔다. 세 겹의 목덜미 아래로 숨겼다. `keel-v1`의 V자 안쪽 마감은 면이 교차했다. [접힌 단면](../../../tools/art/rebuild/watch/fold.py)을 한 장씩 막고 안쪽 심을 좁혔다.
- [두 번째 옆구리의 앞 갈비 사이](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/flank-v2.png)로 네모난 흰 끝이 나온다. 등판 끝을 안으로 들여 옆에서 앞뒤로 가늘어지는 세 갈비를 남겼다. [가슴과 복부](../../../tools/art/rebuild/watch/thorax.py)의 안쪽 반폭은 가슴 249 mm에서 허리 129 mm까지 줄고 밑면은 약 26 cm 올라간다.
- [견갑](../../../tools/art/rebuild/watch/limbs.py)의 위쪽 끝은 뒤로, 아래쪽 끝은 앞굽 쪽으로 향한다. 흰 능선은 광원이 비칠 때만 드러난다. 큰 판은 가슴에 고정하고 아래로 나온 어두운 쪽만 팔꿈치와 함께 접히게 했다. 네 파츠 모두 조합에 사용한다.

| [앞다리 v2](forearm-v2.png) | [뒷다리 v3](stifle-v3.png) | [갈라진 굽 v2](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/cleats-v2.png) |
| --- | --- | --- |
| ![앞으로 나온 무릎과 가는 하단](forearm-v2.png) | ![허벅지판과 발목 뒤의 힘줄](stifle-v3.png) | [앞에서 갈라지고 뒤로 붙는 굽](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/cleats-v2.png) |

- 앞팔 첫 판은 팔꿈치 아래에서 윗변이 끊겼다. 윗변을 손보고 앞무릎의 솟은 면을 좁혔다. [첫 넓적다리](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/stifle-v1.png)는 검은 심이 바깥판을 뚫었다. 심을 줄이고 앞·아래 모서리를 바깥으로 냈다. 뒷무릎에서 뒤로 꺾이는 발목 사이에 힘줄과 정강이를 따로 뒀다.
- 다리 끝의 벌어진 쇠판 아래 한 뒤꿈치에 두 발끝이 물린다. 앞굽에서 갈라진 사이가 위 12 mm에서 아래 28 mm까지 넓어진다. 뒤는 같은 형상에 앞굽의 92.5% 너비와 길이를 썼다. 양쪽 발목 축 높이 145 mm는 그대로다. 네 굽은 정지 상태에서 바닥 높이 0에 이른다.

## 일곱 부품과 기존 뿔·머리를 결합한 정적 원본

[전신 네 방향](ibex-v6.png) · [조립한 Blender 파일](../../../art/rebuild/watch/ibex-v6.blend) · [기존 축](../../../tools/art/rebuild/watch/ibex_axes.py)

[눈 발광을 끈 흰 측면과 검은 앞 사선](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-v6-pair.png)

`crown-v3`, `antler-v3`와 위 일곱 부품을 저장한 원본에서 읽어 묶었다. [조합](../../../tools/art/rebuild/watch/bestiary.py)의 217개 물체는 모두 기존 22개 축에 대응한다. 눈의 발광 강도만 0으로 만든 스튜디오 대조다. 흰색의 목 뒤 세 판, 낮은 가슴, 배의 오름과 다리 사이 틈, 검은색에서 뿔과 같은 쪽으로 향한 긴 견갑과 무릎의 짧은 판이 갈린다. 검은 쪽은 배 아래와 안쪽 다리가 그늘에 섞인다. 정면에서 좌우 대칭인 앞굽과 뒷굽도 겹친다. 접힘과 회수는 움직일 때 따로 확인한다. **조합 통과.**

## 내보내면서 바꾼 밑창과 동작

[배포 조합 v7](ibex-v7-pair.png) · [공명수 원본](../../../art/rebuild/watch/ibex-v7.blend) · [공용 리그](../../../art/rebuild/watch/watch-v7.blend) · [배포 파일](../../../public/assets/watch.glb)

첫 조합 v6을 리깅해 내보냈을 때 61개여야 하는 표면이 60개였다. 굽 v2에서 밑창도 금속 `Smalt`로 만들어 원래의 `Seal` 표면이 빠졌다. [굽 v3](cleats-v3.png)에서 밑창을 복원했다. 다른 파츠와 높이는 같다. `yoke.py`에서 이 조합만 바꿔 검병 `steward-v8`, 드론 `iris-v6`과 묶었다.

- [기존 배포 순서](../r8/README.md)에서 `watch-v7`을 사용했다. [표면 검사](../../../tools/art/rebuild/watch/streams.mjs)는 원시 파일과 압축본의 61개 표면, 재질, 관절과 방향 있는 삼각형의 속성이 일치했다. [Blender 왕복](../../../tools/art/rebuild/watch/roundtrip.py)에서 뼈 부모와 기준점은 유지됐다. 재구성한 모서리 법선의 최대 차이는 드론 `Iris_ram_Burnish`에서 단위 벡터 사이 거리 0.00662036이다.
- v0.113.0의 `watch.glb` SHA-256은 `d7ca6792ffae1c6862cca9d1e00b5751092be295430f3df7ce389c812cef6574`였다. 이전과 이번 파일을 디코딩해서 검병·드론 54개 표면의 인덱스·위치·법선·관절과 웨이트를 대조했다. 동일하다. 재출력한 UV와 접선 성분에는 최대 0.000000239, 0.000537 차이가 있었다. 공명수의 `Face`와 `Jaw`에 붙는 모서리 123,552개의 표면 이름·위치·법선·관절과 웨이트도 정렬해서 대조했고 같았다.

![준비와 돌입, 멈춤과 회수](braking-v2.png)

시트와 대조한 제작용 평지 자세다. [동작 추출](../../../tools/art/rebuild/watch/motion.ts)에서 `--rush`를 주고 [배포본을 다시 열어](../../../tools/art/rebuild/watch/poses.py) 그렸다. 위는 준비 35, 돌입 43·49, 아래는 멈춘 뒤 +4·+11·+25틱이다. 위아래 위치는 비교용이다.

- [첫 조립 동작](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/braking-v1.png)은 달릴 때 뒷굽이 몸 뒤로 너무 오래 남았다. 40→41틱에 골반 높이가 약 93→65 cm로 꺼졌다. 위 오른쪽 뒷굽은 도판 밖으로도 잘렸다. [보행 계산](../../../src/shell/visuals/watch/steps.ts)에서 돌격이 시작될 때 실제 보폭으로 진입하고 한 걸음 중 지지하는 시간 비율을 0.17로 줄였다. [공명수](../../../src/shell/visuals/watch/ibex.ts)는 뒷굽을 몸 아래로 모으고 양쪽의 내딛는 순서를 갈랐다.
- [화면 쪽 관찰](../../../src/shell/visuals/watch/post.ts)은 공명수 자신의 예고·돌격이 추격으로 바뀔 때 제동을 시작한다. 거리가 짧아 첫 틱에 막혀도 적용된다. 앞굽은 지형 위에 고정하고 반대 굽을 따라붙인다. 어깨가 내려간 뒤 허리가 따라오고, 앞굽을 한쪽씩 들며 되돌아선다. 이동이 재개되면 다리가 닿는 범위를 벗어나기 전에 고정을 푼다.
- `pnpm exec vitest run src/tests/shell/watch.test.ts -t 공명수`의 세 계약을 확인했다. 공용 리그 무릎의 원래 이름·부모, 충격파 때의 뒷굽과 앞굽, 4.2 m 돌입 후의 제동과 회수다. 이 평지 예는 제동 +17틱까지 앞선 굽의 축을 유지한다. **실제 적의 판정과 화면은 아래에서 따로 확인한다.**

## 같은 길에서 나온 서로 다른 두 교전

[실행 리비전 ed975a0](https://github.com/SaehwanPark/eotbit/tree/ed975a077b214e463be39abd36321b1c8d2a729d) · [모델·동작·출력 해시](ibex.sha256) · [시트와 부품부터 조합한 내역](https://github.com/SaehwanPark/eotbit/pull/340/commits)

M3 Max에서 창 없는 Playwright 전체 Chromium 159.0.8154.6, 1280×720, DPR 1, high, 시드 2026, 보통을 썼다. 영상에는 게임 캔버스와 Howler 최종 출력의 스테레오가 들어 있다. 음악 65, 효과 100, 음소거 해제 상태다. 관찰용 코드로 입력·사건·관절·기존 막의 접점·카메라와 단발음 요청을 읽었다. 기록의 ms는 녹화 요청 시각을 기준으로 한다. 영상과 소리의 시작은 일반 진행에서 23ms, 별도 재생에서 20ms 어긋난다. 한 화면에 여러 틱이 진행될 수 있어 접촉 순서는 틱으로 대조했다.

### 일반 진행에서 뿔과 겹친 드론

[새 게임 5.183초](ibex-path.webm) · [입력과 사건](ibex-path.json) · [HUD를 포함한 출구 쪽 화면](ibex-path-out.png)

`/`에서 새 게임 → 보통 → 도입 건너뛰기 → 화면 클릭과 포인터 잠금으로 시작했다. W로 전진하며 점프하고 베고 V로 달렸다. 1112–1409틱만 녹화했다. 첫 Enter를 뗀 뒤 약 20–23초는 이 영상 1.25–4.25초다. HUD 캡처 전후는 1387–1401틱이다.

[오른쪽 검은 공명수 뒤에서 드론의 금색 원이 닫히는 장면](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-path-side.png)

- **형태 통과.** 영상 2.54초, 오른쪽 검은 목판 아래서 앞가슴이 내려오고 세 갈비가 뒤로 올라간다. 허리 아래 밝은 돌길과 뒤로 꺾이는 발목이 갈린다. 목 안쪽과 앞무릎 뒤의 검은 심은 그늘에서 합쳐지고, 가까운 쪽 다리가 먼 쪽 다리를 가린다.
- **공격 주체 구분 통과.** 1241틱에 백탄을 흡수했다. 검은 공명수 24는 검사와 뿔이 겹쳐도 추격 중이다. 1273틱에 쳐낸 것은 금색 원을 두른 드론 26이다. 같은 틱 드론 22가 흑탄을 쏜다. 1288틱 흑검 전환, 1294틱 베기 뒤 1307틱 검병 17, 1309틱 흰 공명수 18과 드론 26이 쓰러진다. [기존 일반 진행](passage.json)보다 처치가 한 틱 늦다. 여기서는 흰 공명수의 돌격을 볼 수 없다.
- 1309틱 흑검으로 벨 때 흑탄에 맞았다. 1367틱에는 백검으로 막는 중에도 뒤에서 온 백탄에 맞았다. 색이 같아도 동작과 방향이 맞아야 한다.

### 같은 입력을 이은 별도 재생

[밀집전에서 제동까지 14.337초](ibex-rush.webm) · [입력·사건·발사구·관절·화면 투영](ibex-rush.json)

`?playtest&field&scene=rated&seed=2026`에서 [기존 재생](rim.json)의 입력 35행을 그대로 썼다. 1203틱까지 진행하고 M·N으로 음소거를 풀었다. 1203–1910틱을 게임의 고정 시간 루프 및 피격 정지와 함께 한 틱씩 진행했다. 이 모드에서는 포인터를 잠그지 않는다. 1558틱부터 검 전환, 막기, 뒤로 회피와 왼쪽 뒷걸음을 더했다. 적 배치, 체력, 공격 시각이나 카메라를 설정하지 않았다.

| [1296틱 드론](ibex-rush-1296.png) | [1322틱 백검병](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1322.png) | [1331틱 회수](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1331.png) |
| --- | --- | --- |
| ![돌격을 막으며 뒤에서 흑탄에 맞는다](ibex-rush-1296.png) | [왼쪽 검병의 오른손과 칼, 오른쪽 흰 공명수](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1322.png) | [막힌 검을 거둔다](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1331.png) |

- **구분 통과.** 1296틱에는 드론 20의 돌격을 막고 뒤에서 온 흑탄에 맞았다. 1322틱의 푸른 접점은 검병 17의 오른손에서 뻗은 날의 시작부터 58.5% 지점에 있다. [앞선 화면](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/rim-1322.png)과 같은 자리에서 오른쪽 공명수의 둥근 어깨 테가 사라지고 앞굽 두 개와 기울어진 앞판 사이에 굽힌 팔꿈치가 보인다. 뿔과 검사의 팔은 여기서도 겹친다. 1331틱에 거두는 쪽은 검병이다.
- 흰 공명수 18은 그 뒤에 [두 앞굽을 들고](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1404.png) [1412틱에 내려친다](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1412.png). 가슴이 솟을 때 목 밑판과 허리의 검은 틈이 벌어지고 배 아래로 먼 쪽 돌길이 드러난다. 뒷굽은 남는다. 1416틱의 흰 파동은 흡수했다. 검은 공명수 24의 1547틱 파동에는 뒤에서 맞았다. 1589·1623·1671틱에는 검을 바꿔 흑·백·흑탄을 각각 흡수했다. 1733틱에 쳐낸 돌격은 검병 17이다.

## 뿔과 가슴이 먼저 멎고 뒷다리가 따라붙는 순간

[위 영상](ibex-rush.webm) 12.2초부터 끝까지 한 번의 돌격이다. 금색 원이 오른쪽 흰 공명수 18을 감싼다. 1830틱 예고 후 1866틱에 출발해 앞의 검은 공명수 24 옆을 지나온다. 낮춘 뿔 두 개가 막 오른쪽 아래로 모일 때 긴 견갑판 아래 팔이 안으로 접힌다. 흰 등판의 앞끝이 내려갔다가 뒤가 낮아지는 동안 머리를 든다. 검사는 왼쪽 뒤로 밀리고 흰 공명수는 가까운 앞굽을 딛고 몸을 틀어 다시 검사 쪽을 본다. **이 경로의 방향·하중·회복 통과.**

| [예고 끝 1865](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1865.png) | [돌입 1877](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1877.png) | [막음 1880](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1880.png) |
| --- | --- | --- |
| [몸을 낮춘 두 공명수 중 오른쪽에 금색 원](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1865.png) | [가슴 앞으로 손목이 나온다](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1877.png) | [막에 겹친 뿔과 아직 떠 있는 뒷굽](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1880.png) |
| [앞굽에 실림 1884](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1884.png) | [골반 회수 1891](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1891.png) | [몸을 돌림 1905](ibex-rush-1905.png) |
| [낮아진 목과 굽혀진 무릎](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1884.png) | [머리가 오를 때 골반과 뒷굽이 따라붙는다](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/ibex-rush-1891.png) | ![다시 선 목과 열린 앞뒤 다리](ibex-rush-1905.png) |

이 표는 [게임에서 찍은 관절](ibex-rush.json)의 높이다. 단위는 mm이며 공명수 원점의 높이는 이 구간에서 0이다. 굽은 발목 축으로 재었다.

| 틱 | 왼쪽 견갑 | 등 중앙 | 왼쪽 골반 | 왼쪽 앞굽 | 왼쪽·오른쪽 뒷굽 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1879 | 910 | 958 | 976 | 144 | 346 · 385 |
| 1880 | 871 | 921 | 941 | 144 | 346 · 385 |
| 1884 | 731 | 852 | 912 | 144 | 163 · 166 |
| 1890 | 859 | 882 | 879 | 144 | 170 · 194 |
| 1897 | 963 | 930 | 913 | 144 | 198 · 145 |
| 1905 | 994 | 988 | 980 | 145 | 160 · 145 |

- 1880틱부터 견갑이 14cm 더 내려갈 때 왼쪽 골반은 약 3cm만 내려간다. +4틱에 견갑과 등이 가장 낮고 +10틱에 골반이 가장 낮다. 뒤로 찬 뒷굽은 +6틱에 두 축 모두 145mm에 이른다. 두 앞굽이 자리를 잡은 뒤 반대 앞굽은 +11틱부터, 가까운 앞굽은 +18틱부터 들린다.
- **반례.** 평지 자세와 달리 막힌 직후에도 몸이 이동한다. 왼쪽 앞굽 축은 1882틱에 1880틱 위치에서 58.1mm 벗어난다. 같은 카메라에 두 위치를 투영한 차이는 2.9px다. 1884–1897틱은 그 축이 처음 자리에서 1mm 이내에 남는다. 풀에 묻힌 밑창의 모든 점이 땅에 붙는지, 양쪽 굽이 동시에 미끄러지지 않는지는 이 화면에서 확인할 수 없다.
- **접점.** [돌격](../../../src/simulation/field/fieldEnemy.ts) 동안 14틱에 걸쳐 틱당 0.3m씩 총 4.2m를 이동했다. 1880틱 검사와 공명수 중심의 수평 거리는 1.328m다. 다음 위치까지의 선분이 [반경 합](../../../src/domain/combat/constants.ts) 1.23m 안으로 들어간다. 예정 끝점까지 가면 1.029m이므로 끝점으로 더 이동하지 않고 막힌다. 이때 밀림 요청은 0.7m다. 돌격 방향과 화면 속 몸의 방향은 Y축 회전으로 모두 약 −1.017라디안이다. 1830틱 이후 시야각 49°, 시선 좌우·상하 0.28·0.168라디안이 유지된다.
- [뿔의 축](../../../tools/art/rebuild/watch/antler.py)을 얼굴 관절로 옮겼다. 뿔 뿌리의 수평 거리는 검사 중심까지 0.26·0.32m, 뒤로 돌아간 끝은 1.04·1.11m다. 화면 왼쪽 위를 원점으로 뿌리는 (590, 392)와 (602, 395), 끝은 (632, 321)과 (685, 327)에 놓인다. [기존 방어막 효과](../../../src/shell/visuals/lumen/impulse.ts)는 들어온 방향으로 막 위에 접점을 잡는다. 금빛 점 (659, 370)은 목 뒤에 보이며 실제 뿔끝과 떨어져 있다. 1875틱에 드론 19가 쏜 흰 탄도 막 왼쪽에 겹친다. 정지 화면의 빛만으로는 공격한 적을 특정하기 어렵다.

## 소리와 형태의 판정 범위

일반 진행에서는 백탄의 높은 응답 뒤에 짧게 울리는 쳐내기와 넓게 긋는 소리가 들린다. 별도 재생 1.3–4.7초에는 돌입음 뒤 짧고 둔한 소리가 섞이고 뒤이어 검이 막힐 때 맑게 한 번 더 울린다. 11.7초부터는 배경음 위로 두 번의 경고와 짧은 돌입음, 막음이 이어진다. 오른쪽에서 온 공명수의 경고·막음 요청은 팬 값 +0.54·+0.56이다. **공격과 회수의 순서 구별 통과.** 드론 탄과 막기가 가까워 끝에서 두 음원을 따로 세기 어렵다. 녹음의 발음 시각과 소리 요청 시각은 다를 수 있다.

[원화와 비교 기준](medium-112.md)을 따라 공명수에서는 기계 짐승의 긴 선이 끊기는 자리와 움직이는 순서를 보았다. Lies of P의 굽은 팔과 낮은 무릎, ELDEN RING의 말 아래 남는 공간에 대응하는 곳은 앞가슴과 팔꿈치 사이, 가늘어진 배와 돌길 사이다. 안쪽에는 둥근 축이 남고 흰 견갑의 큰 면이 특히 밝다. 옆구리의 긴 통이나 어깨 고리가 몸 전체를 가르던 인상은 줄었다. 눈에 띄는 가장 큰 차이는 앞굽을 땅에 둔 채 판 아래 무릎이 접히고 등이 기울 수 있게 된 점이다.

이카루가의 절제와 기하는 두 탄색과 한 개체를 두른 원, 완급과 음향은 준비와 짧은 제동, 선택은 검을 바꾸며 받는 탄으로 대조했다. 보스와 공간의 크기 단서는 [선돌지기](cleft.md)에서 따로 확인했다. 바람마루 옛 돌담의 이 교전만 다뤘다. 다른 장, 조작 규칙, 충돌과 공격 시계, HUD, 카메라 및 원 음원은 그대로다. 작품의 주제 전달과 종합 완성도, 시장·이용자·전문가 선호는 미판정이다.
