# 바람마루 · 옛 돌담에서 선돌지기의 문으로

> **당시 제작 기록** · 원화를 자세·동작에 적용한 지시는 [현행 규칙](../absolute-rebuild.md#조작과-동작의-우선순위)으로 대체했다.

[#309](https://github.com/SaehwanPark/eotbit/issues/309) · [PR #319](https://github.com/SaehwanPark/eotbit/pull/319) · [원화 검수 기준](../absolute-rebuild.md) · [원화 SHA-256](../r1/originals.sha256) · [도판 SHA-256](../r1/sheets.sha256) · [실제 파일 SHA-256](assets.sha256)

[오른쪽으로 열린 하늘과 젖은 석판에 둘러싸인 선돌지기. 돌 틈 너머로 안개와 아치가 겹친다.](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r6/path-c-bar.png)

## 실제 후방 시점 · 23bb445

**대표 구간의 공간, 재질과 조명은 내부 검수 통과.** [질주](../../concept-art/saber-sprint.jpeg)의 젖은 길이 [선돌지기](../../concept-art/monolith-beam.jpeg)의 돌 원판에서 넓게 열리고, 빛은 오른쪽의 부서진 다리 위에서 내려온다. [혼합 탄막](../../concept-art/mixed-barrage.jpeg)의 양색 탄 사이로 바닥이 보이고 앞의 돌과 먼 능선은 안개 양쪽으로 떨어진다. 원화보다 카메라가 높고 검사와 입석이 작다. 정면에서 수직으로 빔을 받을 때에는 기울어진 왼쪽 돌의 얇은 반사와 균열이 보이지만 그늘 쪽 판은 원화보다 어둡다.

시드 2026, 생성기 6, 보통 새 게임. M3 Max, Playwright의 Chromium 159.0.8154.6 전체 실행 파일, 1280×720, DPR 1, high, 실제 포인터 잠금과 기본 후방 카메라. 제목에서 Enter, 보통 확정, 도입 건너뛰기, 화면 중앙 클릭 후 W+V, z −144 m에서 V를 뗐다. 상태와 판정은 읽기만 했다. [경로 영상 B](path-b.webm)는 중간 조합의 실제 캔버스와 시간 순서다. **최종 경계와 포장 판정은 교정 뒤 HUD까지 함께 본 C**를 따른다. B에는 소리와 별도 HUD가 없다.

| 위치와 입력 | 대조한 결과와 판정 |
| --- | --- |
| 들머리 쪽 이음매 · B 1.86초 | 기존 땅이 새 자갈과 직선으로 갈렸다. 두 격자에서 이음매의 높이와 자갈의 좌표, 확산광을 맞췄다. [C의 z −111.46 m 부근](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r6/path-c-seam.png)에서 발밑과 앞쪽 땅이 이어지고 왼쪽과 오른쪽에서 서로 다른 크기로 식생이 바뀐다. 이음매 통과. |
| 옛 돌담 · B 3.91초 | 비슷한 넓이의 돌이 검은 줄로 나뉘었다. 큰 돌이 길게 이어진 곳과 들린 모서리에 더 작은 박편이 끼는 곳을 갈랐다. 이끼는 젖은 모서리에 남고, 노출된 흙 아래에서 둘째 층이 드러난다. [C의 z −121.11 m 부근](path-c-bank.png) 오른쪽과 뒤쪽에서 반사가 층을 따라 끊어진다. **기존 검병과 드론이 좁은 전경을 가리고 각진 몸이 크게 보인다.** 이 장면의 적 조형은 통과로 세지 않는다. R8 통합에서 다룬다. |
| 좁은 길 · B 6.6–11.93초 | [진입 시트](../r1/field-v2.json) 위쪽처럼 양쪽의 무너진 비석 사이에 보스가 보인다. 오른쪽 뒤쪽의 빛이 잎끝과 석판을 좁게 짚고, 왼쪽 협곡은 어둡다. 처음 보스가 보일 때 화면이 멎었던 A는 반려했다. 처음부터 광원을 등록하고 발사구가 보일 때만 켜도록 해 B에서는 전진이 이어졌다. |
| 전장 · B 13.22–17.58초 | 흰 부채꼴과 발밑 반사를 분리했다. 우클릭으로 흰 탄을 받고 잠깐 풀었다가 z −185.68 m에서 다시 막았다. A에서 멀리 보이던 회색 벽은 안개 아래로 내렸다. B에서는 경계막이 골짜기를 가로지르는 청록색 띠처럼 보였다. 막의 높이와 검사까지의 거리에 따라 농도를 줄이고 절벽 앞까지 이동한 시선의 길이와 높이에 따라 안개를 누적했다. [C의 백색 빔 흡수](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r6/path-c-bar.png)에서 안개가 왼쪽 골에 깊이 차고, 오른쪽 다리 아래에는 절벽이 보인다. 가까운 쪽 경계와 발밑은 보존했다. |
| 돌격과 흑색 전환 · B 17.89–23.15초 | A 키로 빔을 벗어난 뒤 우클릭으로 다시 막아 18.61초에 돌격을 쳐냈다. Shift와 F, 첫 베기, 후퇴 후 우클릭. 돌이 기울 때 그늘진 몸의 부피와 모서리, 가라앉은 코어가 분리된다. 금빛 예고와 흑탄의 어두운 면은 젖은 바닥과 구별된다. C에서는 아치 반대쪽의 하늘빛을 돌과 갑옷의 옆면에 추가로 반영했다. |

[동시대 비교 기록](../r1/comparison.md#장면과-여백)의 ELDEN RING 화면 1과 콜로세움 00:06–00:09에서 어두운 전경 너머 다리와 안개가 갈리고, AI LIMIT 화면 4와 5에서 길의 두 선이 인물에게 모인다. 여기서는 비탈의 석주와 안개 사이로 비어 있는 바닥, 금색 고리 앞의 공간을 같은 관점에서 확인했다. 이카루가의 화면 3과 플레이 00:21–00:24에서 보이는 탄 사이의 여백을 따라 가장 밝은 하늘은 조준축에서 비켰다. 비교 자료의 카메라와 이동 방식은 서로 다르다.

**남은 격차**는 막기 때 둥글게 잘려 손과 떨어진 광선, 납작한 막, 가까이서 뭉치는 흰 탄과 거친 분홍 외곽이다. R7 접촉에서 고친다. 이 단계는 전체 전투와 소리, 다른 장의 미술 인수가 아니다. 사람·전문가 의견과 시장 반응, 비교작과의 종합 우열은 미확인이다.

## 독립 조형과 정적 검수

| 리비전과 대응 각도 | 결함, 수정과 관찰 |
| --- | --- |
| 538e07d · [상공](bank-v1.png) | [구름 시트](../r1/sky-v1.json)의 오른쪽 틈. 첫 밑면은 매끈하고 두 번째는 눈부셨다. 산란 거리와 구름 두께를 달리해 작은 구름 가장자리에만 흰빛이 남는다. 실제 지면에서는 시점 위의 두 번째 틈도 반사에 보인다. 상공 통과. |
| 9bf6d4a, e408732 · [오른쪽 골](escarpment-v1.png) | 세 능선과 가까운 암벽, 끊어진 아치를 개별 입체로 세웠다. 절벽 아래가 하늘로 뚫려 낮은 바위와 바닥을 연장했다. 봉우리 앞의 암벽은 그늘, 다리 뒤쪽은 밝은 안개로 갈린다. 골 깊이 통과. |
| 43e98d3 · [중앙 원판](dial-v1.png)과 [돌 위 빗물](runoff-v1.png) | [석판과 초지](../r1/slate-v1.json)의 원판을 비스듬히 내려다본 각도다. 처음 넓은 한 장으로 보이던 물을 파인 곳에 제한했다. 세 줄의 끼운 돌, 젖은 돌의 겹친 반사와 탁한 흙을 구별했다. 원판과 물의 기준 통과. 바깥 포장은 이때의 초안에서 C까지 추가 교정했다. |
| aeb54b1 · [입석 묶음](cairns-v3.png) | Blender Cycles, AgX, 정사영 전방 오른쪽 약 8°에서 약 15° 아래로, 오른쪽 뒤 따뜻한 빛과 왼쪽 앞 푸른 빛. 첫 입석의 표면이 접히고 돌 끝이 모두 뾰족했다. 풍화를 단면 안에 가두고 두터운 문설주와 낮은 그루터기를 추가했다. 문설주의 급한 모퉁이도 다시 깎았다. 마모된 턱과 갈라짐의 깊이가 측광에서 이어진다. 맨 왼쪽 작은 돌의 일부는 화각 밖이다. 닫힌 12개 원본과 최종 게임 실루엣을 함께 대조해 통과했다. |

구간은 [원화와 지형 대응점](../r1/landmarks.md#바람마루)의 옛 돌담, 문, 갈대 나루를 잇는 z −112…−259 m다. 보행 지형과 충돌, 21.35 m의 입장과 21.4 m의 구속, 기둥과 바위의 중심·반지름은 기존 판정을 쓴다. 추가 입석과 높은 파편은 통행 구역 밖에만 있다. 낮은 조각과 박편은 지면에 묻고, 원판은 새 계단이 되지 않게 했다. 먼 쪽에 있던 기존 지형과 바위는 안개 너머에서 함께 내려간다. 길 위의 마름모는 기존 문의 중심 높이 9.16 m에 남는다. 로드 실패 시 기존 필드로 돌아간다.

## 편집과 게임용 변환

[편집 원본](../../../art/rebuild/windgap/cairns-v3.blend)에서 `Windgap.Stones`의 돌을 선택한다. 미터, Z 위, 각 돌의 밑면이 원점이다. 같은 폴더의 `minerals/`를 함께 보관한다. [자체 제작](../../../CREDITS.md)한 `schist`는 sRGB, `cleavage`는 접선 법선, `rind`의 초록은 거칠기, 파랑은 절벽용 요철이다. [영역별 게임 코드](../../../src/shell/visuals/windgap/)에서 장애물과 조경, 빛, 퇴적과 풀의 배치를 다룬다. [제작 도구](../../../tools/art/rebuild/windgap/)의 `study.html`은 Vite에서 `?piece=flora&where=entry`처럼 부위와 시점을 지정하는 정적 검수 전용이다.

M3 Max, 기존 전역 Blender 5.3.1 (`6dba84d904e6`), Apple clang 21.0.0, cwebp 1.6.0, Node 26.15.1, pnpm 12.30.1, glTF Transform 4.5.1을 썼다. 다음은 루트에서 비어 있는 출력 이름으로 만드는 예다. `cairn.py`는 이미 등록한 세 광물 지도를 읽는다. `draft`로 만든 편집 파일을 다른 곳으로 옮기면 지도 상대 경로도 옮긴다. `deliver.py`는 승인된 원본에서 읽는다.

```sh
b=/Applications/Blender.app/Contents/MacOS/Blender
d=tools/art/rebuild/windgap
r=.playtest/rebuild/r6
mkdir -p "$r"
clang++ -std=c++20 -O3 -ffp-contract=off -Wall -Wextra -Werror "$d/weather.cpp" -o "$r/sky-check"
"$r/sky-check" "$r/check.ppm"
cwebp -quiet -q 96 -m 6 -sharp_yuv "$r/check.ppm" -o "$r/check.webp"
"$b" -b --factory-startup --python-exit-code 1 -P "$d/quarry.py" -- stone-check
"$b" -b --factory-startup --python-exit-code 1 -P "$d/paving.py" -- ground-check
for f in "$r"/{stone-check,ground-check}/*.png
do
  cwebp -quiet -q 96 -m 6 -sharp_yuv "$f" -o "${f%.png}.webp"
done
"$b" -b --factory-startup --python-exit-code 1 -P "$d/cairn.py" -- new-stones draft
"$b" -b --factory-startup --python-exit-code 1 -P "$d/gallery.py" -- new-stones study-check draft
"$b" -b --factory-startup --python-exit-code 1 -P "$d/deliver.py" -- cairns-v3 packet-check
pnpm exec gltf-transform tangents "$r/packet-check.glb" "$r/tangent-check.glb"
node tools/art/rebuild/bundle.mjs "$r/tangent-check.glb" "$r/stone-check.glb"
pnpm exec gltf-transform validate "$r/stone-check.glb"
```

[게임 모델](../../../public/assets/windgap/cairns.glb)은 +Y 위, 밑면을 기준으로 열두 노드를 나눴다. 원본의 방향과 부피, 닫힌 변, 자체 교차를 검사하고 전달 후 Blender의 빈 장면에서 다시 열어 UV, 정점 색, 노드 이름, 높이와 최대 반지름, 세 1792² 지도와 재질을 확인했다. 검증기 오류·경고 없음. 하늘은 6144×1664 방향 지도에서 빛의 세기를 복원해 흐린 반사와 배경에 함께 쓴다. 지면 지도는 `flags/scale/pores`와 `grit/scree/ochre`이다. [지형·배치·뿌리·박편 계약](../../../src/tests/shell/windgap.test.ts) 네 건과 해당 범위 린트, 타입 검사를 확인했다. 이 검사는 형상과 전송 확인용이다.
