# R8 · 선돌지기로 가는 길

[총괄 #303](https://github.com/SaehwanPark/eotbit/issues/303) · [통합 #311](https://github.com/SaehwanPark/eotbit/issues/311) · [절대 인수 기준](../absolute-rebuild.md) · [원화](../../05_visual-guide.md) · 시작 리비전 `fc60d79`.

## 옛 돌담에서 시선을 가린 것

[보통 새 게임 시드 2026의 진입로](../r6/path-c-bank.png)에서 뒤따라온 검병이 검사의 다리를 가렸다. 검병과 공명수는 갑주, 팔, 턱이 같은 각진 덩어리로 보이며 드론의 날개 앞에 구가 따로 떠 보인다. [질주](../../concept-art/saber-sprint.jpeg)의 등과 앞길 사이, [혼합 탄막](../../concept-art/mixed-barrage.jpeg)의 부유체와 [기사와 드론](../../concept-art/knight-and-drones.jpeg)의 연한 갑주에 못 미친다. **진입 전투의 조형·가림 미달.** 이 구간에 한해 제작 시트로 돌아왔다. 검사와 선돌지기의 조형 및 원화 여섯 장은 그대로다.

## 옛 돌담 보조 도판

[원본 해시](../r1/originals.sha256)와 [새 시트 해시](sheets.sha256)를 구분했다. 2026-12-28 EST에 소유자 제공 원화와 그로부터 만든 도판을 내장 OpenAI ImageGen에 입력했다. M3 Max 작업본의 `art/rebuild/sheets/`에 같은 이름의 PNG를 보관하고 아래 JSON에 입력 순서와 요청을 기록한다. [R1 보관 방식](../r1/README.md#원본과-검수-이력)을 따른다. `shasum -a 256 -c docs/graphics/r8/sheets.sha256`으로 대조한다. 보조 도판은 개발 참고용이다.

| 도판 | 원화 또는 상위 시트와 대조한 결과 | 제작 입력 판정 |
| --- | --- | --- |
| [길목의 세 실루엣](watch-v1.json) | 혼합 탄막의 흰 네 날개와 가운데 푸른 점, 기사 원화의 날렵한 흰 갑주를 살폈다. 검사는 두 손과 긴 검은 천, 이 검병은 짧은 흰 목천과 한손검으로 갈린다. 공명수는 원화에 없다. 옆으로 접근해 발로 땅을 치는 기존 역할에서 뒤로 휘는 뿔과 갈라진 굽을 가진 산양형을 설계했다. | 통과 |
| [부유체와 네 역할](watch-drone-v1.json) | 위 세 방향에서 중앙 고리와 십자 틈은 전면에, 흡기구는 뒷면에 놓인다. 하단의 뿔, 가로 날개, 끊긴 원호는 역할만 나타낸다. 작은 뿔이 위쪽 날개와 겹치기 쉬워 입체에서 간격을 확보해야 한다. 백·흑은 원과 마름모, 다음 탄은 중앙 발사구로 구별한다. | 통과 |
| [검병과 한손검](watch-blade-v1.json) | 정면·옆·뒤에서 세 겹의 어깨와 허리 버클, 퀼팅과 트인 짧은 앞치마, 무릎 뒤의 띠가 이어진다. 투구 옆의 낮은 마루가 검사의 투구와 갈린다. 인물과 검은 별도 화면 비율로 제시됐다. 실제 검 길이와 맞잡은 손은 조립에서 본다. | 통과 |
| [공명수](watch-beast-v1.json) | 앞뒤·옆에서 목의 겹판, 어깨 아래 빈 아치, 허벅지와 뒤로 꺾이는 뒷발목을 확인했다. 달릴 때 이마가 어깨 아래로 내려온다. 옆에서 겹치는 두 뿔은 머리 정면의 양쪽 밑동을 기준으로 한다. | 통과 |
| [흑색과 하중](watch-turn-v1.json) | 검은 표면에서도 뒤로 넘어가는 뿔과 안쪽의 좁은 적색 눈이 분리된다. 오른쪽 공명수는 두 뒷발에 무게를 싣고 두 앞굽을 접었다. 가운데 검병이 한 팔을 뻗은 모습은 찌르기로도 보인다. | 흑색 재질·공명수의 하중 통과, 횡베기 미달 |
| [횡베기 정면](watch-cut-v1.json) | 오른손의 칼이 화면 왼쪽에서 허리 앞을 가로지르고, 빈손이 뒤로 빠지면서 펴진 오른 다리에서 굽힌 왼 무릎 위로 중심이 옮겨 간다. 단축 때문에 칼이 짧아 보이는 첫 컷은 실제 검 길이의 기준으로 삼지 않는다. | 횡베기 방향 통과 |

시트는 형태와 자세의 자료다. 실제 적 조형과 발사 위치, 검의 움직임, 화면과 소리를 함께 본 인수는 각 단계에서 따로 기록한다.

## 부유체

[편집 원본](../../../art/rebuild/watch/iris-v4.blend) · [모델과 재질의 해시](watch.sha256) · [정면·뒤·옆·사선](iris-v4.png) · [역할과 색을 나눈 모습](iris-options.png).

[비행체 도구](../../../tools/art/rebuild/watch/iris.py)는 빈 Blender 장면에 발사구, 회전축, 위아래 날개와 각 역할별 외장을 나눠 만든다. m 단위에 +Z가 위, −Y가 전면이다. 원점은 발사축의 중심이다. `Orb`와 `Optic`은 몸체와 광원, `Vane`과 `Fin`은 위와 아래의 좌우 날개다. `role`과 `aperture`로 구분한 선택 부품은 기본형을 열었을 때 숨겨져 있다.

- **기체 정적 통과**. 원화의 혼합 탄막과 드론 시트 정면, 측면을 대조했다. v1은 측면이 납작하고 하단 관절이 외장을 뚫었다. v2의 휘어진 날개에는 평행한 등 두 개가 따로 떠 보였다. v3에서 어두운 사선 홈에 하나만 끼웠다. 평가 메시에서 날개 끝에 중복 가공이 생겨 v4에서 좁은 절단면을 직접 이었다. 렌즈와 등 쪽 통풍구의 깊이가 다르고, 원화의 네 날개 사이로 어두운 연결부가 비친다. 정측면에서는 바깥쪽 작은 등이 거의 가려진다.
- **역할별 실루엣 정적 통과**. v3의 왼쪽 위는 돌격형, 오른쪽 위는 감시형, 왼쪽 아래는 사수, 오른쪽 아래는 엘리트다. 위쪽 뿔을 시트보다 더 내밀어 날개와 분리했다. 흑색 발사구에서 코어 뒤의 얇은 적색 테두리와 마름모가 갈린다. v4는 같은 외장과 광원을 유지했다.
- 전역 Blender 5.3.1 Darwin `6dba84d904e6`, Cycles·AgX, 정사영, 왼쪽 위의 넓은 광원과 오른쪽 좁은 반사, 뒤쪽 청백 윤곽광. [재질 지도](../../../tools/art/rebuild/watch/patina.py)는 금속과 누비천, 가죽의 색·미세 요철·거칠기를 각각 새로 계산한다. [검수 도구](../../../tools/art/rebuild/watch/check.py)에서 저장 원본을 다시 열고 상대 경로, UV와 법선, 닫힌 면과 부품 자체 교차를 검사한다. 부품 간 접촉과 실루엣은 렌더를 따로 본다.

## 검병

[검병 시트](watch-blade-v1.json)의 앞·옆·뒤와 [길목](watch-v1.json)의 사선을 대조했다. 빈 장면 여섯 개에 따로 저장한 뒤 [조립](../../../tools/art/rebuild/watch/steward.py)에서 원본을 그대로 읽었다. [입력과 출력 해시](watch.sha256)는 편집 원본과 공용 지도 기준이다. 전신 파일에는 불러온 부품별 원본 해시도 들어 있다.

| 승인 원본 | 관찰과 수정 · 정적 판정 |
| --- | --- |
| [투구](../../../art/rebuild/watch/mask-v2.blend) | [네 방향](mask-v2.png)에서 귀축 위로 뻗은 얕은 마루, V자 틈과 두 턱판이 분리된다. v1의 넓은 관자와 뒤쪽 덩어리를 줄였다. 통과. |
| [흉갑](../../../art/rebuild/watch/chest-v5.blend) | [정면부터 사선까지](chest-v5.png). 첫 갈비판 위로 가죽이 나오고 조립 때 높은 목천이 턱을 가렸다. 천을 낮추고, 마지막에는 등 위와 아래의 안감이 판을 뚫던 곳을 고쳤다. 목천의 앞쪽이 시트보다 접혀 있다. 통과. |
| [팔과 손](../../../art/rebuild/watch/hand-v11.blend) · [한손검](../../../art/rebuild/watch/edge-v1.blend) | [가운데 견갑](fittings-v3.png)의 소매 관통을 고치고 세 장의 폭을 맞췄다. [검](edge-v1.png)의 좁은 양날과 감은 자루를 [실제 손](grasp-v4.png)에 끼웠다. 손 v6은 엄지와 세 손가락이 떠 있었다. v7의 손부터 손바닥, 엄지와 네 손가락이 모두 가죽 또는 끈과 닿는다. [실제 면의 접촉 검사](../../../tools/art/rebuild/watch/touch.py)도 최종 v11에서 확인했다. 근접 그림은 같은 손의 v7을 양쪽에서 보도록 팔뚝을 제외했다. 통과. |
| [허리와 겉옷](../../../art/rebuild/watch/belt-v3.blend) | [오른쪽](fittings-v3.png)의 트인 두 폭에 [아마포 결](../../../tools/art/rebuild/watch/linen.py)을 따로 주고 앞트임 안쪽 수평 단면을 천으로 이었다. 왼쪽은 등판 수정 직전의 흉갑 v4라 최종 등판은 위의 v5로 본다. 통과. |
| [다리와 장화](../../../art/rebuild/watch/leg-v4.blend) | [측면과 앞뒤](leg-v4.png)에서 무릎판 아래로 길게 뜨던 틈을 좁혔다. 뒤쪽 띠와 장딴지를 따라 휘는 정강이판, 둥근 앞코와 별개의 굽이 보인다. 통과. |
| [정적 전신](../../../art/rebuild/watch/steward-v3.blend) | [정면·후면·측면](steward-v3.png). v1의 높고 두꺼운 목천과 넓은 어깨, v2의 안감에 묻힌 등판은 각각 위의 원본으로 돌아가 수정했다. 높이 1.862 m, 378개 편집 부품. 턱과 목천, 가슴과 허리의 V, 검을 내린 손과 열린 왼손, 장화 접지를 대조했다. 시트보다 접힌 어깨 안쪽이 깊고 검은 한손 파지로 기울어져 있다. 정적 통과. 움직일 때의 천과 다리, 칼길은 별도 확인한다. |

## 공명수

[공명수 시트](watch-beast-v1.json)의 정면·후면·정측면과 [길목](watch-v1.json)의 낮은 사선을 기준으로 삼았다. 달리는 사선과 [두 발로 버티는 순간](watch-turn-v1.json)은 모션에서 따로 본다. [분리한 원본](sections-v2.png)과 [뒷다리 네 방향](hindleg-v8.png), [전신 네 방향](ibex-v2.png)을 구분한다.

| 승인 원본 | 대조와 수정 · 정적 판정 |
| --- | --- |
| [머리](../../../art/rebuild/watch/crown-v3.blend) · [뿔](../../../art/rebuild/watch/antler-v2.blend) | v1의 눈빛이 긴 띠로 보이고 눈썹이 위로 솟았다. 조립 뒤에는 긴 주둥이를 줄이고 눈 위를 덮던 뿔 뿌리를 뒤로 옮겼다. 정면에서 벌어지고 옆에서 겹치는 두 뿔과 이마의 능선이 분리된다. 통과. |
| [흉곽과 꼬리](../../../art/rebuild/watch/frame-v3.blend) | 고리처럼 보이던 첫 단면에 옆 능선을 잡았다. 등판이 서로 떨어진 틈을 좁히고 갈비판의 여밈을 등 방향으로 감았다. 통과. |
| [앞다리](../../../art/rebuild/watch/foreleg-v8.blend) · [뒷다리](../../../art/rebuild/watch/hindleg-v8.blend) | 어깨 아치와 그 안쪽의 어두운 회전부, 솟은 뒷발목과 앞쪽으로 기운 두 갈래 굽을 본다. 앞무릎 축과 뒷다리 덮개가 서로 뚫고 나온 곳을 줄이고 뒷발목의 열린 끝을 덮었다. 통과. |
| [조립](../../../art/rebuild/watch/ibex-v2.blend) | 285개 편집 부품. 양쪽 뿔이 목 위의 판과 떨어지고 가슴 아래부터 허리까지 가늘어지는 옆 윤곽이 보인다. 정면에서 어깨판 아랫선이 도판보다 곧고 정측면에서 맞은편 다리가 겹친다. 정적 통과. |

## 관절과 전달

[검병·공명수·드론의 새 관절 원본](../../../art/rebuild/watch/watch-v1.blend)과 [배포 파일](../../../public/assets/watch.glb)은 [해시](watch.sha256)로 구분한다. 각각 18, 22, 11개 관절을 미터 단위로 뒀다. 게임 속 매 틱의 실제 이동량과 발사·충격 시각을 따라야 하므로 이 파일에는 별도의 베이크 클립을 넣지 않았다. [관절 계산](../../../src/shell/visuals/watch/joints.ts)은 쇠판의 길이를 보존하고 [고정한 발](../../../src/shell/visuals/watch/steps.ts)을 기준으로 골반과 관절을 푼다. 천의 윗단에는 허리 웨이트를, 아래에는 넓적다리 중심으로 열리는 웨이트를 줬다.

[배포본을 다시 열어 본 자세](sweep-d.png)에서 위는 [검병](../../../src/shell/visuals/watch/warden.ts)의 정면 21·32·39틱, 아래는 [공명수](../../../src/shell/visuals/watch/ibex.ts)의 사선 23·32틱과 초속 4.8 m 추격이다. [베기](watch-cut-v1.json)와 [발돋움](watch-turn-v1.json), [달리기](watch-beast-v1.json)의 각도를 따랐다. 첫 검병은 허벅지가 옷을 뚫었고 두 발이 좁았다. 옷의 회전축을 내리고 골반과 지지발을 벌렸다. 검이 정면으로 오는 32틱에는 원근에 따라 길이가 짧아 보인다. 공명수는 뿔과 앞굽을 벌려 들었다가 충격파가 나는 순간에 두 앞굽을 내린다. 달릴 때 시트보다 뒷발을 깊이 접는다. **자세·접지 통과.** 실제 전투의 연속성은 아래 통합 검수 대상으로 남긴다.

[두 접지 계약](../../../src/tests/shell/watch.test.ts)은 반동 후 첫 추격 스텝에서 검병의 두 발이 함께 밀리던 결함과 공명수 앞굽이 땅을 치고도 끌리던 결함을 수정하고 확인했다. [배포 스트림](../../../tools/art/rebuild/watch/streams.mjs)에서 45개 표면의 방향 있는 삼각형, 위치·법선·UV·색·웨이트와 관절 순서를 비교했다. 전후 값이 같고 새 접선은 직교한다. [Blender 왕복](../../../tools/art/rebuild/watch/roundtrip.py)에서는 같은 뼈의 부모·축점과 재구성된 모서리 법선 차이도 확인했다. 가장 큰 차이는 단위 벡터 사이 길이 0.003812, 약 0.219°다. 전송 중 UV나 법선 스트림 변화는 없다.

저장소 루트에서 Blender 5.3.1과 설치된 프로젝트 도구로 재현한다. 작업 파일은 새 이름으로 기록한다. 편집 원본과 승인한 배포본은 덮어쓰지 않는다.

```sh
b=/Applications/Blender.app/Contents/MacOS/Blender
d=tools/art/rebuild/watch
r=.playtest/rebuild/r8
mkdir -p "$r"
"$b" -b --factory-startup --python-exit-code 1 -P "$d/ship.py" -- watch-v1 review-raw
pnpm exec gltf-transform webp "$r/review-raw.glb" "$r/review-web.glb" --quality 94
pnpm exec gltf-transform tangents "$r/review-web.glb" "$r/review-tangent.glb"
node tools/art/rebuild/bundle.mjs "$r/review-tangent.glb" "$r/review.glb"
node "$d/streams.mjs" "$r/review-raw.glb" "$r/review.glb"
"$b" -b --factory-startup --python-exit-code 1 -P "$d/roundtrip.py" -- review-raw review
pnpm exec tsx "$d/motion.ts" "$r/review.json"
"$b" -b --factory-startup --python-exit-code 1 -P "$d/poses.py" -- review
```
