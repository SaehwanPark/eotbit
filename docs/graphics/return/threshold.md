# 문을 넘고 첫 백탄을 받기까지

> **당시 제작 기록** · 초기 원화에서 자세·검 방향·동작을 따르거나 평가한 부분은 [현행 규칙](../absolute-rebuild.md#조작과-동작의-우선순위)으로 대체했다.

[#351](https://github.com/SaehwanPark/eotbit/issues/351) · [v0.118.0 독립 감사](medium-118.md) · [선돌지기 원화](../../concept-art/monolith-beam.jpeg) · [기존 보통 진입](summit.json)

[문 앞](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/summit-gate.jpg)에서 검이 가리는 곳은 몸의 한가운데다. 검 밖에 남는 윗돌의 긴 모서리와 두 쌍의 짧은 빗돌로 첫 발사를 준비하는 주체를 보인다. 원화처럼 아래 끝과 돌단 사이에 공기가 남고, 그늘이 지나간 젖은 판석에 하늘이 비쳐야 한다.

![문 밖, 판이 들리는 경계, 아래에서 백탄이 나오는 순간과 세 자세의 실루엣](threshold.svg)

[구도 시트](threshold.svg)는 원화와 문 앞의 후방 시점에서 직접 그린 SVG다. 위는 전투의 시선과 여백, 아래는 빛을 뺀 같은 축척의 정면이다. 원화에 없는 첫 발사 전 동작을 보완했다. 셋째 컷은 발사 방향을 보이려고 퍼지기 시작한 첫 줄을 함께 그렸다.

| 구도 | 움직이는 부분 | 남겨 두는 부분 |
| --- | --- | --- |
| 문 밖 | 가까워지며 바깥돌 사이로 산이 보인다. | 낮게 모인 두 판과 하얀 경계, 검사의 어깨 |
| 경계 통과 | 양판이 양옆으로 들리고 짧은 돌이 뒤따른다. 어깨가 넓어지고 가운데로 먼 산이 보인다. | 핵과 돌단의 중심, 아래 두 끝과 바닥 사이의 틈 |
| 첫 발사 | 윗판이 내려와 맞물리고 열린 아랫판 사이에서 첫 줄이 나간다. | 낮은 발사점과 탄 사이로 보이는 빈 돌길 |

첫 부채꼴의 시점은 [기존 패턴](../../../src/domain/bosses/monolith.ts)의 전투 시작 후 45틱이다. 힘이 풀린 뒤의 세로축과 [빔 집속](summit-aim.jpg)을 발광 없이도 준비 자세와 구별한다. 그림자는 판의 위치를 따르고 새 고리나 빛을 더하지 않는다. [금색 돌격 예고](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/summit-gold.jpg)와 혼동되거나 첫 줄 아래 여백이 닫히면 해당 구도를 다시 그린다.

## 같은 축에서 빛을 끈 네 자세

![문 앞, 준비가 끝난 양판, 첫 백탄, 빔 집속 순서의 발광 없는 각도 비교](threshold-dark.png)

Blender 5.3.1 Cycles에서 [원래 조합](../../../art/rebuild/keeper/keystone-v2.blend)을 읽기 전용으로 열었다. [배포 파일](../../../public/assets/keeper.glb)의 축과 [게임 자세](../../../src/shell/visuals/keeper/pose.ts)를 [제작 도구](../../../tools/art/rebuild/keeper/trial.py)의 방식으로 옮겼다. 정면 위 5°, 동일 축척, 궤도와 발광을 끄고 평면을 놓은 제작용 비교다. 첫 열은 본체에서 24 m 떨어진 문 밖, 둘째부터는 시드 2026의 1단계 시작 후 31틱, 45틱, 첫 빔 발사 시각이다. 이 비교에서만 전투 진입 위치와 시각을 지정했다.

- **준비.** 고정된 핵 위로 양판의 안쪽 턱이 뜨며 두 갈래 사이에 하늘이 보인다. 긴 두 쌍의 바깥돌은 5틱 뒤에 따라 올라간다. 정면에서 검이 가운데를 가려도 관찰할 부분은 양쪽 윗끝과 짧은 돌 사이다.
- **첫 발사.** 34틱까지 열린 판이 마지막 11틱 동안 가속해 내려온다. 닫힌 윗판 아래에만 넓은 틈이 남고, 양옆의 돌은 뒤늦게 멈춘다. 아래 발사구는 지면 위 1.1 m에 고정했다.
- **빔 집속.** 몸 안쪽으로 기운 짧은 돌이 가까워진다. 위로 크게 갈라지지 않는다. [앞 단계의 집속과 금빛 고리](summit.md)는 유지한다.

문 밖과 진입 후 0–58틱, 빔 집속의 제작 자세에서 [바깥돌을 포함한 39쌍](../../../tools/art/rebuild/keeper/arrest.py)의 면 교차가 없었다. 가장 낮은 끝은 문 밖의 평면 위 약 8 cm였다. 판석별 요철과 내부 장부의 물림은 이 검사 범위 밖이다.

## 보통 진입 한 번에서 본 결과

[HUD를 켠 무음 영상 8.60초](threshold.webm) · [입력, 사건과 투영 좌표](threshold.json) · [파일 지문](threshold.sha256) · [PR #353](https://github.com/SaehwanPark/eotbit/pull/353)

M3 Max, Playwright Chromium 159.0.8154.6, 1280×720, DPR 1, high, 보통, 시드 2026. [판과 돌단](https://github.com/SaehwanPark/eotbit/commit/4e5f170e5d22cfa604e08b0a93f07cf14d64b678)과 [시작 화면](https://github.com/SaehwanPark/eotbit/commit/827351afcc32d108a6eaeaffec9abcc751ec8653)을 로컬에서 합쳐 함께 관찰했다. 빈 저장에서 새 게임을 선택하고 도입부를 건너뛴 뒤 클릭으로 시점을 잠갔다. 기존 [일반 진입](summit.json)의 키와 마우스 입력을 게임 시계에 맞춰 DOM에 전달했다. 위치·공격·시점은 게임에 맡겼다.

| 영상에서 본 순간 | 판과 바닥에서 보이는 것 |
| --- | --- |
| [1.50초 문 밖](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-approach.jpg) → [2.35초 경계](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-gate.jpg) | 흰 띠와 검이 먼저 눈에 들어온다. 검에 가린 핵 양쪽으로 닫힌 두 윗끝과 바깥돌이 남는다. |
| [2.80초 준비](threshold-lift.jpg) | 두 판의 턱이 핵 위에서 떨어지고 사이로 능선이 보인다. 바깥돌의 간격이 넓어지며 단 가운데의 그늘과 오른쪽의 밝은 돌이 갈린다. |
| [3.22초 첫 줄](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-fan.jpg) → [4.07초 막기](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-guard.jpg) | 좁아진 윗판 아래에서 흰 탄이 부채꼴로 벌어진다. 검이 오른쪽 탄 일부에 겹친다. 양옆 탄 사이와 장화 앞에 판석의 이음매가 보인다. |
| [6.02초 조준](threshold-aim.jpg) → [7.03초 빔](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-beam.jpg) → [8.50초 돌격 예고](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-gold.jpg) | 짧은 돌이 핵을 향하고 얇은 조준선이 굵은 빔으로 바뀐다. 판 끝까지 화면 안에 남고 실제 금색 두 원이 단 밖을 지난다. |

![검 위로 벌어진 양판과 돌단, 비어 있는 진입로](threshold-lift.jpg)
[맞물린 양판 아래에서 퍼지는 첫 백탄](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-fan.jpg)

기존 햇빛 그림자에 더해 [윗판과 아랫판 안쪽 두 점](../../../src/shell/visuals/windgap/penumbra.ts)을 양쪽에서 돌단으로 투영했다. 같은 좌표로 판석과 고인 물이 받는 간접광과 반사만 낮춘다. 판이 멀어지는 쪽에서 하늘빛이 다시 보인다. 그늘은 첫 발사 후 20틱에 걷힌다. 멀리서는 검과 경계의 대비가 여전히 크고, 그늘만으로 높이를 가늠하기는 어렵다. 단의 흰 테는 기존 석재다. 새로 번지는 피해 고리나 빔 집속과 같은 방향으로 모이는 빛은 보이지 않았다.

게임 기록에서 경계는 1660틱, 첫 백탄 11발은 1705틱, 다음 두 줄은 1752·1799틱이었다. 첫 완벽 흡수 1762틱, 빔 예고 1846틱, 발사와 완벽 흡수 1912틱, 돌격 예고 2014틱도 [이전 기록](summit.json)과 일치했다. 발사 원점은 x 0, z −192다. 정지 화면 시각은 브라우저가 합성한 영상 기준으로 게임 틱과 약간 어긋날 수 있다. 좌표 표본의 그늘 값은 직전 화면에 전달한 값이다.

첫 기록 도구가 이동 입력 전에 중단돼 관찰 코드만 고치고 위 진입을 담았다. 영상은 브라우저가 제공한 화면을 순서와 시간 간격 그대로 묶은 VP9이며 소리는 담지 않았다. 사람의 직접 플레이 체감과 청취, 원화 및 비교작과의 동등성은 판단하지 않았다. R8 종합 인수와 다른 장 적용은 보류한다.
