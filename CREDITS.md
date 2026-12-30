# 엇빛 애셋 출처와 크레딧

## 개발 참고 자료

[바람마루 컨셉아트 3장](docs/05_visual-guide.md)은 프로젝트 소유자가 제공한 시각 참고 자료다. 게임 배포용 애셋과 구분하며 CC0·CC BY로 간주하지 않는다.

[빛칼 연구](docs/17-saber.md)의 질주·연결 자세·방출 비교 그림(`docs/concept-art/saber-*.jpeg`)은 위 자료 중 혼합 탄막과 흑색 참격을 참조해 OpenAI ImageGen으로 생성하고 JPEG로 변환했다. [효과음 12개](docs/saber-sfx/)는 OpenAI Sound에서 개별 생성한 소리를 잘라 음량과 시작·끝을 다듬었다. 두 험은 구간을 겹쳐 반복하도록 편집했다. 외부 샘플은 섞지 않았다. 컨셉아트와 스테레오 원음은 개발용으로만 보관한다.

[R1 바람마루 제작 도판](docs/graphics/r1/README.md)은 위 여섯 장과 그로부터 만든 시트를 내장 OpenAI ImageGen에 입력해 제작했다. 소유자 제공 참고 자료에서 파생된 개발용 PNG는 작업본에만 보존한다. 입력 순서·프롬프트와 SHA-256, 원화에 없는 보완 디자인 및 검수 결과를 함께 기록했다.

## 빛칼 효과음

[OpenAI Sound로 제작한 원음](docs/saber-sfx/) 중 `white-hum.wav`, `black-hum.wav`, `brake.wav`, `snap.wav`, `rebound.wav`, `sear.wav`, `rise.wav`, `slam.wav`, `burst.wav`, `cool.wav`, `switch.wav`, `rhythm.wav`를 게임에서 사용한다. [변환 도구](tools/prepare-saber.ts)가 FFmpeg로 메타데이터를 빼고 48kHz 16비트 모노 PCM으로 묶어 같은 이름으로 `public/saber/`에 쓴다. 동색 반발음(`rebound.wav`)은 작은 스피커를 고려해 600Hz 기준 고역 셸프 필터로 중고역을 최대 10dB 높였다. 길이와 두 험의 반복 경계는 그대로다. `pnpm run audio:saber`로 배포 파일만 다시 만들 수 있다. 기존 뱅크를 갱신하는 `pnpm run audio`와 독립적이다.

## 장 도입 효과음

첫 장의 저녁 종(`public/highland/bell.ogg`)은 OpenAI Sound로 생성하고 Opus로 변환했다.

## 직접 제작한 리소스

[바람마루 능선 B안](docs/graphics/windgap-ridge.md)의 [네 암벽](src/shell/visuals/windgap/ridge.ts)은 직접 그린 단면에서 만들었다. [지면 무늬](src/shell/visuals/windgap/moor.ts)는 같은 장면에서 발생한 돌과 풀의 실제 위치를 읽는다. 현행 협곡의 석재와 빛을 사용하며 추가한 외부 파일은 없다.

훈련장 중앙의 1m 석판(`public/assets/slab.glb`)과 내장 색 맵은 [Blender 스크립트](tools/art/slab.py)로 직접 제작했다. 나머지 훈련장 바닥·석주·절벽, 검사의 몸체·망토와 검은 Three.js 도형으로 구성했다. 흑백 탄막과 빔, 돌격 링, 검 궤적과 처치 파편은 코드와 셰이더로 제작했다. 게임 문양은 `public/crest.svg`에 직접 그렸다.

바람마루의 이전 선돌지기 문 부조는 [Blender 제작 도구](tools/art/gateway.py)로 직접 조형하고 면마다 정점 색을 입혔다. [문의 기둥과 두 겹 처마, 가운데 마름모와 바닥](src/shell/visuals/field/bossCourt.ts)은 Three.js 도형으로 만들었다.

훈련장과 바람마루 공명 드론의 두 외장 부품(`public/assets/drone.glb`)은 [Blender 스크립트](tools/art/drone.py)로 직접 만들었다. 드론의 코어와 발사구, 역할 표식, 다른 장의 드론은 Three.js로 구성했다.

훈련장과 2~7장 검사의 투구, 양쪽 견갑과 가죽 목깃(`public/assets/windward.glb`)은 [Blender 5.3.1 스크립트](tools/art/windward.py)로 직접 조형했다. 이전 [외장 원본](tools/art/armor.py)은 제작 기록으로 보존한다. [표면의 연마흔과 얼룩](src/shell/visuals/grain.ts)은 코드로 생성하고 갓길 바위에 기존 바위 지면 재질을 함께 투영한다.

선돌지기, 그늘바람, 비석과 바람마루의 유적은 코드로 조형했다. [합성 도구](tools/sound-bank.ts)로 차임·저음 신스·금속 충돌음·두 번째 동색 처치의 울림을 포함한 효과음 41개를 제작했다. 공중에서 검을 들고 거둘 때의 바람 두 소리는 잡음의 주파수 대역을 열고 닫아 만들었다. 발소리, 갑옷과 석재의 충격, 피격 신음도 직접 합성했다. 빔 흡수의 [지속 공명](src/shell/audio/resonance.ts)과 [탄의 접근음·빔에 맞을 때의 마찰음](src/shell/audio/incoming.ts)은 Web Audio로 실시간 합성한다. 외부 샘플은 사용하지 않았다. `pnpm run audio`로 `public/highland/resonance.wav`를 다시 만든다.

## 바람마루 음악과 바람 소리

엇빛 프로젝트 · OpenAI Sound로 생성한 기악곡 세 곡과 환경음 한 개를 편집했다. 외부 후보곡의 녹음이나 샘플은 사용하지 않았다. 2026-12-23에 [생성물 약관](https://openai.com/policies/terms-of-use/)을 확인했다. 프로젝트가 보유하는 권리 범위에서 다음 네 파일을 각각 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)으로 배포한다. 원본의 권리와 무관한 타사 자료에는 적용되지 않는다.

| 파일 | 장면 | 원본에서 편집한 내용 |
|---|---|---|
| ridge.ogg | 바람길 · 탐색과 일반 교전 | 95초, 2.5초 교차 페이드 |
| duel.ogg | 구름 위의 결투 · 두 보스 | 53.333초, 1.667초 교차 페이드 |
| victory.ogg | 볕이 들다 · 보스 격파 | 6.5초, 끝음 페이드아웃, 한 번 재생 |
| wind.ogg | 클리어 화면의 환경음 | 16초, 1.5초 교차 페이드 |

[파일 출처](https://github.com/SaehwanPark/eotbit/tree/main/public/highland) · 반복곡의 연결부와 각 파일의 음량을 조정하고 48kHz 스테레오 Ogg Opus로 변환했다. 재배포와 편집, 저장소 및 웹 게임 수록 시 파일명, 엇빛 프로젝트, 출처와 라이선스 링크, 변경 사항을 표시한다.

## 게임에 사용한 외부 애셋

아래 자료는 2026-12-22에 확인한 [Poly Haven의 CC0 자료](https://polyhaven.com/license)다. [CC0 1.0 원문](https://creativecommons.org/publicdomain/zero/1.0/legalcode)에 따라 원본을 `public/highland/`에 넣었다. 다운로드한 파일은 그대로 두고 게임의 조명과 셰이더에서 색과 혼합 비율을 조정한다.

| 작품과 제작자 | 사용 위치 | 파일 |
|---|---|---|
| [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky) · Sergej Majboroda 원본, Jarod Guest 하늘 편집 | 바람마루 하늘 | `overcast_soil_puresky_1k.hdr` |
| [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) · Amal Kumar | 가장자리의 풀과 암석 | `rocky_terrain_02_diff_1k.jpg` |
| [Stone Tiles 02](https://polyhaven.com/a/stone_tiles_02) · Charlotte Baglioni | 전투 구역과 길의 석판 | `stone_tiles_02_diff_1k.jpg`, `stone_tiles_02_nor_gl_1k.jpg` |

## 런타임 라이브러리

게임에 포함되는 [Three.js](public/licenses/three.txt), [simplex-noise](public/licenses/simplex-noise.txt), [Zod](public/licenses/zod.txt), [Howler.js](public/licenses/howler.txt)의 MIT 고지와 Raoul van Rüschen의 [postprocessing 6.39.6](public/licenses/postprocessing.txt) 라이선스를 배포 파일에 함께 둔다.

<!-- 첫 도입 시 위 문장을 교체한다. 같은 출처와 조건의 파일은 묶어도 된다.
### 작품명 — 제작자 및 지정된 표시 대상
- 사용 장면과 저장소 파일 경로
- 원본 배포 페이지 링크와 확인일
- 라이선스 이름·버전과 원문 링크, 제공된 저작권·면책 고지
- 변경 여부와 내역, 기존 변경 표시, 다른 원본과 합성한 경우 각 출처
-->

## 검은돌가

묶인 배, 수면, 선착장과 폐광 궤도, [잔물결의 견갑과 흉갑](src/shell/visuals/field/eclipse.ts)은 Three.js 도형으로 제작했다. OpenAI Sound에서 생성한 타악기와 현악기 중심의 원곡을 진행곡, 전투곡과 승리곡으로 나눠 Opus로 변환했다. 배포 경로는 `public/episode/2/{ridge,duel,victory}.ogg`다.

## 붉은 협곡

적갈색 절벽과 광맥, 갱목과 등불, 뿔과 용광로 갑주는 Three.js 도형으로 제작했다. OpenAI Sound로 생성한 원곡에서 폐광 진행곡과 전투곡, 승리곡을 잘라 페이드를 주고 Opus로 변환했다. 배포 경로는 `public/episode/3/{ridge,duel,victory}.ogg`다.

## 눈먼 설원

눈 쌓인 침엽수와 종루, 거울과 비석, 부유 교량과 부조는 Three.js 도형으로 만들었다. OpenAI Sound에서 생성한 원곡의 현악기, 타악기와 합주 구간을 각각 진행·전투·승리용으로 잘라 페이드 후 Opus로 변환했다. 배포 경로는 `public/episode/4/{ridge,duel,victory}.ogg`다.

## 잠긴 왕도

[물에 잠긴 처마와 먼 탑](src/shell/visuals/field/capital.ts), 종루와 회전 톱니, 시계판·바늘과 왕관을 Three.js 도형으로 만들었다. 바람마루 도입에 쓴 종을 박자 신호에 재사용했다. OpenAI Sound로 생성한 원곡의 도입부와 빠른 현악 합주, 마지막 합주 구간을 각각 진행곡·전투곡·승리곡으로 나눠 페이드 후 Opus로 변환했다. 배포 경로는 `public/episode/5/{ridge,duel,victory}.ogg`다.

## 하늘의 묘지

[구름과 부유석, 칼 무덤과 높은 결투장](src/shell/visuals/field/sky.ts), 날개와 별 장식, [저녁별의 흉갑과 팔](src/shell/visuals/field/eclipse.ts)은 Three.js 도형으로 만들었다. OpenAI Sound에서 생성한 원곡의 관악 선율, 현악 합주와 마지막 팡파르를 진행·전투·승리용으로 나눠 페이드 후 Opus로 변환했다. 배포 경로는 `public/episode/6/{ridge,duel,victory}.ogg`다.

## 엇빛의 틈

무채색 파편과 거울, 결투장과 첫밤, 아침 풀밭과 종루는 Three.js 도형으로 만들었다. OpenAI Sound로 생성한 원곡에서 느린 현악 도입부와 타악기가 더해지는 전투 구간, 마지막 화음을 나눠 페이드 후 Opus로 변환했다. 배포 경로는 `public/episode/7/{ridge,duel,victory}.ogg`다.

## 바람마루 신규 조형

[1장 정상의 그늘바람과 소환체, 석단과 절벽](docs/graphics/eclipse-summit.md)은 [자체 Blender 5.3.1 제작 절차](tools/art/rebuild/eclipse/make.py)로 조형해 `public/assets/windgap/eclipse.glb`로 내보냈다. 소유자가 제공한 `knight-and-drones.jpeg`는 디자인과 분위기만 참고했다. 정점 색과 재질 위에 바람마루의 기존 하늘·석재·노면 지도를 입힌다. 조형에 새 동작이나 외부 모델·음원을 넣지 않았다.

[R2 파츠](docs/graphics/r2/README.md)의 메시, 재질 지도, 렌더는 프로젝트의 [Blender 조형 도구](tools/art/rebuild/)에서 직접 제작했다. 손으로 지정한 단면과 표면 규칙, Blender 및 내장 NumPy로 만든 마모와 요철을 쓴다. 원화와 생성 도판은 형태·색 참고용이며 파일과 픽셀을 배포 모델이나 재질에 포함하지 않는다. 다른 게임의 모델·텍스처·애니메이션과 음악을 가져오지 않았다.

[바람마루 검사](docs/graphics/r4/README.md)의 골격, 자세, 웨이트와 움직임은 엇빛에서 새로 만들었다. [망토와 견갑, 체중 이동](docs/graphics/return/fighter.md)은 같은 원화에서 다시 재단하고 리깅했다. [세 베기와 도약](docs/graphics/return/transfer.md)의 디딤과 팔 동작은 이 골격으로 새로 짜서 [Blender 동작](art/rebuild/fighter/windrise-v6.blend)에 구웠다. 당시 검사 파일에는 이 골격과 동작 아홉 개, 직접 제작한 표면과 재질을 담았다. glTF Transform의 WebP 변환과 MikkTSpace 접선 생성, meshoptimizer 압축을 거쳐 Three.js의 MeshoptDecoder로 읽는다. [meshoptimizer 라이선스](public/licenses/meshoptimizer.txt)를 배포본에 포함한다.

[바람마루 검사의 후면 보완 시트](docs/graphics/r1/rear-v3.json)는 기존 재질·디자인 참고 자료를 바탕으로 SVG로 직접 그렸고 개발용으로 보관한다. [등판](tools/art/rebuild/dorsal.py)·[견갑](tools/art/rebuild/wings.py)·[허리 장구](tools/art/rebuild/fauld.py)는 Blender 5.3.1로 새로 조형했다. [편집 원본](art/rebuild/fighter/windrise-armour-v2.blend)에서 만든 `public/assets/windrise-armour.glb`가 바람마루에 쓰인다. 기존 망토 원본은 제작 폴더에, 당시 GLB는 Git 이력에 보존한다. [제작과 후방 기록](docs/graphics/return/armour.md)에는 직접 플레이한 게임 화면과 무음 캔버스 영상이 있다.

[선돌지기](docs/graphics/r5/README.md)의 석판, 코어, 마개, 부유석과 글자 모양은 엇빛에서 새로 만들었다. [편집 원본](art/rebuild/keeper/)과 배포용 `public/assets/keeper.glb`에 쓰인 돌의 균열과 색·거칠기·법선 지도는 [Blender 제작 도구](tools/art/rebuild/keeper/)에서 직접 생성했다. [첫 백탄열과 쓰러지는 돌](docs/graphics/return/diverge.md)의 도판은 원화 두 장과 엇빛의 보스 터를 OpenAI ImageGen에 입력해 참고용으로 만들었다. [갈라진 선돌의 보완 도판](docs/graphics/return/cleft-v1.json)도 선돌 원화와 R1 시트 세 장으로 같은 도구에서 만들었다. 게임에는 시트나 원화의 픽셀을 포함하지 않는다. 검사와 같은 glTF 도구와 디코더를 사용한다.

[들머리의 첫 저장 비석](docs/graphics/return/ridge.md)은 [별도 Blender 원본](art/rebuild/windgap/marker-v1.blend)에서 [두 재질의 모델](public/assets/windgap/marker.glb)로 만들었다. 편암, 표면 요철, 거칠기는 아래 입석의 직접 제작한 지도를 공유한다. 물보라와 안개, 갈림길 아래 층리는 코드로 만들었다. OpenAI ImageGen으로 제작한 [들머리](docs/graphics/r1/entrance-v1.json)와 [첫 비석](docs/graphics/r1/marker-v1.json)의 보완 도판은 개발 참고용이다.

[바람마루 골짜기](docs/graphics/r6/README.md)의 입석과 파편은 [편집 원본](art/rebuild/windgap/)에서 `public/assets/windgap/cairns.glb`로 변환했다. [제작 도구](tools/art/rebuild/windgap/)로 구름의 산란과 석재·토양의 색, 요철, 거칠기를 직접 계산해 WebP로 담았다. 석판, 풀, 아치, 마름모, 절벽과 골짜기 안개는 [게임 코드](src/shell/visuals/windgap/)로 조형했다. [돌담 출구와 원형 단의 구도](docs/graphics/return/dais.md)는 원화 세 장을 OpenAI ImageGen에 입력해 참고 도판을 만든 뒤 코드로 조형했다. 원화와 도판은 제작 참고용이다. 기존의 문과 바닥은 구간을 읽을 수 없을 때에도 동선을 보여 준다.

[바람마루의 광선과 검](docs/graphics/r7/README.md)은 [엇빛 전용 셰이더와 입자](src/shell/visuals/lumen/)로 제작했다. 검사와 선돌지기, 젖은 돌에 비치는 빛은 같은 장면의 형상과 재질을 사용한다.

[옛 돌담의 검병·공명수·드론](docs/graphics/r8/README.md)은 [새 편집 원본과 재질](art/rebuild/watch/)에서 만든 `public/assets/watch.glb`를 사용한다. [자체 제작 도구](tools/art/rebuild/watch/)와 [게임의 관절 동작](src/shell/visuals/watch/)을 사용했다. 참고 시트 여섯 장과 [목천 보완 도판](docs/graphics/r8/watch-scarf-v1.json)은 프로젝트의 원화와 제작 도판을 바탕으로 OpenAI ImageGen에서 생성했다. 게임과 배포 모델에는 시트 이미지를 포함하지 않는다. [검병의 천, 드론 날개와 공명수 뿔의 수정 내역](docs/graphics/return/contact.md)과 [0.109.0의 원본](art/rebuild/watch/watch-v4.blend)을 함께 보관한다. [백검병 장비와 디딤](docs/graphics/return/footing.md)의 여섯 추가 도판도 같은 방식으로 생성해 참고했다. [공용 리그 v5](art/rebuild/watch/watch-v5.blend)에 새로 만든 흰 판과 기존 검은 판을 구분했다. [공명수의 하중 도판](docs/graphics/return/ibex-load-v1.json)도 기존 산양형 도판과 기사·드론 원화를 OpenAI ImageGen에 입력해 보완했다. [공용 리그 v7](art/rebuild/watch/watch-v7.blend)에서는 뿔과 머리를 유지하고 [목 아래 일곱 부품](docs/graphics/return/ibex.md)을 새로 만들었다. [R8 플레이](docs/graphics/r8/crossing-b.webm)와 [표석부터 선돌지기까지](docs/graphics/return/road.webm), [옛 돌담의 교전](docs/graphics/return/check.webm), [백검병의 막힌 칼](docs/graphics/return/rim.webm), [돌담 출구와 선돌지기 첫 주기](docs/graphics/return/passage.webm), [공명수 옆을 지나는 일반 진행](docs/graphics/return/ibex-path.webm)과 [돌격을 막는 별도 재생](docs/graphics/return/ibex-rush.webm), [검사의 디딤](docs/graphics/return/transfer.webm)과 [뿔과 막의 접점](docs/graphics/return/antler.webm)은 엇빛 프로젝트의 [ridge.ogg와 duel.ogg](https://github.com/SaehwanPark/eotbit/tree/main/public/highland) 및 기존 효과음이 섞인 게임 출력을 스테레오 Opus로 기록했다. 음악은 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)이며 위의 바람마루 음악 출처와 편집 내역을 따른다.
