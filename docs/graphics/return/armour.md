# 망토를 벗은 바람마루 검사

[v0.129.0 · #379](https://github.com/SaehwanPark/eotbit/pull/379) · [#373](https://github.com/SaehwanPark/eotbit/issues/373) · [한 차례의 망토 시안과 중단 근거](mantle-review.md#한-시안의-결과--천-작업-종료) · [시트](../r1/README.md#망토-없는-후면-보완-디자인--373) → [세 파츠](../r2/README.md#373--연결판과-등판-v2--개별-통과) → [정적 전신과 후면 조립](../r3/README.md#373--망토를-벗은-뒤의-조합) → [편집 원본](../../../art/rebuild/fighter/windrise-armour-v2.blend) → [배포 모델](../../../public/assets/windrise-armour.glb).

![바람길 들머리에서 백검을 내린 검사. 목 아래 V를 받치는 어두운 등판이 허리로 좁아진다.](armour.png)

접어 올린 목깃 아래로 세 겹의 등판을 내리고 그 양옆에 팔을 따라 열리는 겹견갑을 댔다. 허리에는 왼쪽 가죽 고리와 오른쪽 두 주머니를 남기고 엇갈린 골반판을 달았다. 앞의 투구와 흉갑, 장갑과 검, 검 색에 맞춰 바뀌는 V 한 줄을 유지했다. [흑검일 때의 등과 허리](armour-black.png). 원화와 시트는 디자인·색·재질에만 사용했다. 자세·하중과 검 방향은 플레이에서 판단했다.

## 기본 후방에서 확인한 구간

M3 Max · 설치된 Chrome 159.0.8154.113 · Playwright · 1280×720 DPR 1 high · 시드 2026. 새 게임 → 보통 → 도입 건너뛰기 → 클릭으로 시점 잠금. 키와 마우스로 진행했다. 영상은 무음 캔버스이고 별도 화면에 HUD가 있다. Web Audio 실행 상태와 발소리·전환·돌격 등의 호출을 확인했다. 녹음이나 새 음향 판정은 포함하지 않는다.

[15.72초 연속 플레이](armour.webm)는 [견갑의 목깃 여유를 고치기 전](https://github.com/SaehwanPark/eotbit/commit/f418b3a6051aa9e7a315fe79c3a49c6d158164bf) 기록이다. 그 뒤 달라진 부위는 아래의 짧은 플레이를 따른다.

| 입력과 틱 | 관찰 |
| --- | --- |
| 정지 96 → W 121 → V 173 → 질주 200 | 조깅 중 134틱 오른발과 152틱 왼발에 이어 질주 211틱 오른발과 227틱 왼발이 번갈아 닿는다. 이때 어깨의 짧은 반사가 비껴가고 무릎을 올린 쪽 골반판이 열린다. W는 조깅이다. 일반 걷기는 확인하지 않았다. |
| A 252 → D 271 → 정지 298 | 260틱 왼발과 277틱 오른발이 각각 몸을 받친다. 등 아래와 두 발 사이가 열려 있다. 검끝은 오른쪽 아래다. |
| 흑검 305 → 마우스로 0.48rad 회전 후 복귀 → 백검 373 | 뒤판 한 줄과 날이 함께 바뀐다. 흰색과 검은색 모두 어두운 목깃 아래 좁은 V가 보인다. 회전 중 판이 등에서 떨어져 보이지 않는다. |
| A+V 405–431 → D+V 453–479 | Z −10.47m에서 X 1.07 → −3.13 → 1.07m. 양쪽으로 4.2m씩 이동한다. 정면을 유지한 채 먼저 딛는 발이 바뀌고 양쪽 견갑이 따로 움직인다. |
| 전진 540 → 열린 길에서 해제 605 → 제동 611–621 | 무릎과 허리가 낮아지고 두 발이 멈춘다. 허리 주머니 아래의 두 판은 다시 가까워진다. 지상 일반 이동에서 밑창 굴림을 뺀 연속 지지점이 0.01mm 이상 밀린 사례는 없었다. |
| 좌클릭 642 → 막기 699–719 | 첫 칼이 648틱에 활성화되고 669틱에 이동할 수 있다. 회수 뒤 689틱에 날이 다시 낮아진다. 막을 때 양쪽 견갑의 윗판이 열리고 방어막이 내려가며 검끝이 돌아온다. |
| 다시 전진 747 → 첫 백탄 906 → 돌진 예고 931 | [934틱 HUD](armour-tell.png)에서 흰 탄, 세 발사구와 검선이 나뉜다. 자락 가림은 없어졌다. 금빛 원의 아래 호 일부가 투구·어깨와 지면에 가린다. 이후 [#371의 드론 위 두 원](low-stride.md#첫-백탄-뒤의-돌격-예고)에서 이 구간을 보완했다. |

## 허리와 견갑의 이음

[허리](../../../src/shell/visuals/windrise/joints.ts)의 Waist는 골반과 같은 변환을 쓴다. 위판은 Rib, 그 아래 두 판은 Spine을 따른다. [골반판 아래 두 장](../../../src/shell/visuals/windrise/legs.ts)은 허리 고정핀에서 허벅지를 따라 따로 열린다. 금속을 늘이거나 줄이지 않는다.

- 96–934틱의 839개 자세를 배포 모델의 스킨에 적용했다. 등판 아래와 허리 윗전의 중앙 간격은 허리축을 따라 20.6–41.1mm였다. 오른발·왼발 지지 때 38.6·37.1mm, 첫 칼 658틱 41.1mm, 막기 708틱 30.8mm다. 중앙과 양옆 약 55mm의 세 단면에서 간격의 ¼·½·¾ 지점을 안쪽으로 쏜 7,551개 광선이 모두 안감에 닿았다. 같은 화면에서 허리로 배경이 새거나 금속이 늘어나는 모습은 보이지 않았다.
- 정지·디딤·제동·베기·막기 등 40개 자세에서 견갑과 투구·전완 보호대·손의 금속·검, 골반판과 바지·장화·팔 보호대·검, 몸통 금속과 전완 보호대·검 사이에 삼각형 교차가 검출되지 않았다. 다만 **기존 윗견갑의 가장자리와 목깃**이 11개 자세에서 겹쳤다. 첫 칼 655틱에 왼쪽 앞 모서리가 목깃 표면보다 몸 안쪽으로 약 23mm 들어갔다.
- [수정 뒤 3.24초](armour-rim.webm) · `43f10e4`. [윗견갑](../../../src/shell/visuals/windrise/arms.ts)의 경첩 회전 뒤 안쪽 테두리 네 곳과 둥근 목깃의 거리를 보고 덮개만 바깥으로 민다. W+V 뒤 A 121–140틱, D 141–167틱과 첫 칼·회수 200–247틱의 95개 자세에서 새 GLB의 견갑 금속과 목깃·투구·전완 보호대·손의 금속·자루·날이 교차하지 않았다. 첫 베기에서 팔이 뒤로 열릴 때도 목깃과 견갑이 따로 읽힌다. 아홉 동작의 이전 키와 비교하면 양쪽 Clavicle의 위치만 달라졌다.

이 관찰은 표시한 자세와 부위에 한정한다. 모든 지형·전투의 무관통, 사람의 선호, [#303·#311 종합 인수](../absolute-rebuild.md#r8-종합-인수-보류)는 미판정이다.

## 원본과 배포

[파일별 SHA-256](armour.sha256). 망토가 달린 [v6 편집 원본](../../../art/rebuild/fighter/windrise-v6.blend)과 [당시 GLB](https://github.com/SaehwanPark/eotbit/blob/fe74f3abafe154c1fa73d25a7d5f3e88cc87734d/public/assets/windrise.glb)를 그대로 보존한다. 새 리그는 WindRoot 포함 38관절, 동작 9개, 재질 17개, 768×768 지도 27개, 삼각형 274,555개다. 런타임의 [모델 연결](../../../src/shell/visuals/windrise/skin.ts)과 [실시간 자세](../../../src/shell/visuals/windrise/motion.ts)가 이를 사용한다.

Blender 5.3.1에서 R3과 위상이 같은 정점의 바인딩 변위는 최대 0.005mm였다. 편집 원본을 다시 열어 사건과 끝 키를 대조한 행렬 성분 차이는 최대 0.000014다. 압축 전 GLB를 Blender로 다시 읽은 관절 위치 차이는 최대 0.0065mm다. 최종 GLB 검증에서 오류·경고가 없었다. 검증기가 지원하지 않는 Meshopt 확장은 디코더로 스킨을 풀고 실제 Chrome에서 확인했다.

재생성은 새 이름과 별도 작업 폴더를 사용한다. 보관본을 열어 볼 때는 Blender의 Windrise에서 Action Editor를 선택한다.

```sh
b=/Applications/Blender.app/Contents/MacOS/Blender
d=tools/art/rebuild
export WINDRISE_WORK=.playtest/rebuild/rear-preview
r="$WINDRISE_WORK"
n=staging-rear-preview
pnpm exec tsx "$d/clips.ts"
"$b" -b --factory-startup --python-exit-code 1 -P "$d/actions.py" -- "$n" preview
"$b" -b --factory-startup --python-exit-code 1 -P "$d/deliver.py" -- "$n" raw
"$b" -b --factory-startup --python-exit-code 1 -P "$d/roundtrip.py" -- "$n" raw
pnpm exec gltf-transform webp "$r/raw.glb" "$r/web.glb" --quality 95
pnpm exec gltf-transform tangents "$r/web.glb" "$r/surface.glb"
node "$d/bundle.mjs" "$r/surface.glb" "$r/final.glb"
pnpm exec gltf-transform validate "$r/final.glb"
```
