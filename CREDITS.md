# 엇빛 애셋 출처와 크레딧

## 개발 참고 자료

[바람의 고원 컨셉아트 3장](docs/05_visual-guide.md)은 프로젝트 소유자가 제공한 시각 참고 자료다. 게임 배포용 애셋과 구분하며 CC0·CC BY로 간주하지 않는다.

## 직접 제작한 리소스

훈련장 석판·석주·절벽, 검사와 검, 훈련용 드론은 Three.js 도형으로 구성했다. 흑백 탄막과 빔, 돌격 링, 검 궤적과 처치 파편은 코드와 셰이더로 제작했다. 게임 문양은 `public/crest.svg`에 직접 그렸다.

모노리스 파수꾼, 에클립스와 공명 드론, 비석과 고원의 유적은 코드로 조형했다. [합성 도구](tools/sound-bank.ts)로 차임·저음 신스·금속 충돌음을 포함한 효과음 38개를 제작했다. 발소리, 갑옷과 석재의 충격, 피격 신음도 직접 합성했다. 빔의 [지속 공명](src/shell/audio/resonance.ts)은 Web Audio로 실시간 합성한다. 외부 샘플은 사용하지 않았다. `npm run audio`로 `public/highland/resonance.wav`를 다시 만든다.

## 게임에 사용한 외부 애셋

아래 자료는 2026-12-22에 확인한 [Poly Haven의 CC0 자료](https://polyhaven.com/license)다. [CC0 1.0 원문](https://creativecommons.org/publicdomain/zero/1.0/legalcode)에 따라 원본을 `public/highland/`에 넣었다. 다운로드한 파일은 그대로 두고 게임의 조명과 셰이더에서 색과 혼합 비율을 조정한다.

| 작품과 제작자 | 사용 위치 | 파일 |
|---|---|---|
| [Overcast Soil (Pure Sky)](https://polyhaven.com/a/overcast_soil_puresky) · Sergej Majboroda 원본, Jarod Guest 하늘 편집 | 고원 하늘 | `overcast_soil_puresky_1k.hdr` |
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
