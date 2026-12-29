# 바람마루 v0.112.0 독립 비교 감사

**판정 보류.** 세 장면에서 무엇을 막았고 언제 반격했는지는 설명할 수 있다. 그러나 막을 거둔 뒤에도 기억에 남을 형태가 가장 약하다. 우선 [#336 선돌지기의 두께와 하중](https://github.com/SaehwanPark/eotbit/issues/336), 다음은 [#337 공명수의 돌격을 받치는 몸](https://github.com/SaehwanPark/eotbit/issues/337)이다. 바람마루만 다룬다.

## 두 기록의 경계

M3 Max의 깨끗한 `5233337525223f2c891a62a98f3a18f2e5f5881b`에서 [디딤](footing.md)·[터](dais.md)·[첫 주기](diverge.md)를 다시 대조했다. 1280×720 DPR 1 high. 두 WebM 전 구간에서 프레임을 추출해 순서대로 보고 대응 PNG와 장부를 확인했다. 스테레오 혼합음은 재표본화해 밀집전과 일반 진행 마지막 약 8초를 들었다. 세 SHA-256 목록이 일치했다.

- [일반 진행 41.23초](passage.webm) · [입력](passage.json) · [첫 주기](cycle.json). 92e0b3f의 / → [새 게임](passage-title.png) → [보통](passage-normal.png) → 도입 건너뛰기 → 포인터 잠금. 1306틱 백검병 17 처치, 1955틱 보스 진입. 현재와 src·public 차이는 watch의 post·steps·warden과 테스트다. 영상은 캔버스만 담고 별도 passage PNG는 HUD를 포함한다.
- [밀집전 3.06초](rim.webm) · [기록](rim.json). 89760ff의 별도 입력에 오른쪽 회전 7틱을 더했다. 1296틱 돌격 막음과 탄 피격, 1322틱 검 막음이다. [1315](rim-1315.png) → [1319](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/rim-1319.png) → [1322](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/rim-1322.png) → [1331](rim-1331.png)에서 오른발과 검을 이어 볼 수 있다. 일반 진행에서 같은 베기를 봤다고 할 수 없다. 새 플레이나 병합본 전체 재현은 하지 않았다.

## 여섯 도판을 실제 후방에서 읽기

| 원화 | 남은 것과 부족한 것 |
| --- | --- |
| [질주](../../concept-art/saber-sprint.jpeg) | [아치](passage-arch.png)에서 [틈](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/passage-gap.png)까지 안개와 둑은 갈라진다. 발밑은 초반부터 넓은 회색 판과 반사 띠가 반복된다. 원화처럼 물웅덩이와 잔돌이 번갈아 지나가며 속도를 알려 주는 정도는 약하다. #324·331과 겹쳐 보류한다. |
| [검사와 드론](../../concept-art/knight-and-drones.jpeg) | 원화는 검병 뒤로 기체가 뜬다. 실제로는 좌우를 둘러싸도 흰 기체의 검은 틈과 붉은 기체의 외곽이 남는다. 강한 근접 발광 중 일부는 지나가는 탄이다. 더 오래 눈에 걸리는 것은 오른쪽 공명수의 어깨 고리와 거의 같은 굵기로 이어지는 등·배다. 공명수 전용 원화는 없다. |
| [혼합 탄막](../../concept-art/mixed-barrage.jpeg) | 밀집전의 붉은 각과 흰 구체는 구분된다. [보스 백탄](cycle-34887.png)은 두 줄의 간격이 보이지만 원화의 사선 꼬리보다 구체의 가로 띠가 강하다. 혼합탄과 단색 공격의 역할 차이를 감안했다. |
| [선돌](../../concept-art/monolith-beam.jpeg) | [입구](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/passage-gate.png)에서 검이 본체와 겹치다가 [빔](passage-ray.png)에서는 위아래 쐐기와 원이 또렷하다. [제동](cycle-39926.png) → [기울기](cycle-40273.png)에서 조각은 늦게 돌지만 길쭉한 파편의 끝이 비슷하게 둥글고 본체는 넓은 정면을 계속 보인다. 원화의 깊게 갈라진 위쪽 돌과 가는 하단이 만드는 불안한 균형이 약해진다. |
| [검 키포즈](../../concept-art/saber-keys.jpeg) | [반격](cycle-40512.png)에서 벌린 두 발과 망토 반대편의 날은 남는다. 등 뒤에서 두 손의 높이 변화까지 원화만큼 읽히지는 않는다. |
| [방전](../../concept-art/saber-discharge.jpeg) | [무방비](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/passage-down.png)에서 붉은 날과 핵은 이어진다. 원화의 낮은 칼끝에서 양색이 바닥을 훑는 동작은 이 반격과 달라 판정에서 뺐다. |

## 이카루가의 일곱 축

[공식 화면](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/253750/ss_e7c98893ad0a17250ad50075fba6efa12fcc5f7a.600x338.jpg?t=1759736295)과 [대형 기체](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/253750/ss_37c570ce989f59730ee98fa78ad3bdcb8a24c364.600x338.jpg?t=1759736295)는 구도 근거다. [이우치 인터뷰 번역](https://shmuplations.com/ikaruga/)의 장별 완급과 의지라는 주제는 설계 의도로만 읽었다.

| 축 | 엇빛에서 확인한 범위 |
| --- | --- |
| 절제 | 흑백 기체 사이로 탄이 지나가는 빈 곳에 비해 돌담 근접전은 뿔과 막 사이가 좁다. 그래도 검을 회수하면 공격 주체가 갈린다. |
| 기하 | 굽은 탄열이 서로 감기는 화면과 달리 [백탄 두 열](cycle-35184.png)은 수평 간격, [조준](cycle-36466.png)은 한 줄로 다음 선택을 알린다. |
| 시간적 연출 | 긴 진입 후 흡수 세 번, 긴 빔, [금색 원](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/passage-circle.png), 짧은 제동으로 길이가 달라진다. 제동 직후 단면을 볼 시간은 짧아 정지한 앞모습부터 하중이 필요하다. |
| 음향 | 33–37초 높은 첫 울림과 뒤의 짧은 두 소리, 37초 이후 긴 소리 위 두 번의 경고와 제동의 쇳소리, 휘두름과 둔탁한 끝은 구별된다. 40.428초 세 요청은 귀로 따로 셀 수 없다. 반격 자체는 들려 음원 변경 근거가 약하다. 요청 시각과 발음은 다를 수 있다. |
| 철학 | 동색을 받아 반대색으로 되돌리는 선택이 흰 막에서 흑색 반격으로 나타난다. 저물지 않는 해와 그 선택의 관계까지 이 짧은 구간이 전달하는지는 미확인이다. |
| 보스 | 대형 기체의 좌우 돌출부와 탄 방향처럼 핵과 빔은 연결된다. 빔이 꺼지면 주된 돌과 주변 돌의 역할 차이가 급히 줄어든다. |
| 공간 | 세로 화면의 탄 사이 통로에 해당하는 것은 후방 시점의 바닥과 지평선 사이다. 골짜기는 깊어졌지만 돌단과 길의 재질 차이가 약해 입구에서 본체 크기를 짐작하기 어렵다. |

## 동시대 작품의 공식 정지 화면과 대조

- [ELDEN RING](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/ss_dcdac9e4b26ac0ee5248bfd2967d764fd00cdb42.600x338.jpg?t=1790290043)은 뛰어넘는 말 아래 절벽의 단면과 멀리 이어지는 교각이 낙차를 보여준다. 바람마루는 같은 거리 단서가 주로 길 양쪽 안개 너머에 있다.
- [Lies of P](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1627720/ss_26772232e759f37d0841d054cf30604fe4bba434.600x338.jpg?t=1794963244)는 낮은 다리와 긴 무기, 상대의 굽은 팔 사이로 불빛이 남는다. 공명수는 뿔 방향에 비해 어깨에서 굽까지 이어지는 꺾임이 약하다.
- [AI LIMIT](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2407270/da65005f698d917178c337079c16e215cd9dc97b/ss_da65005f698d917178c337079c16e215cd9dc97b.600x338.jpg?t=1795143596)은 앞 인물 위로 솟은 기계의 긴 목과 겹친 관절이 크기와 회전 방향을 함께 보인다. 선돌의 기울기에서도 앞판 뒤쪽 깊이가 그만큼 남는지가 #336의 기준이다.
- [Nine Sols](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1809540/ss_514e766f27fcfccf375c85a842099d53e9542258.600x338.jpg?t=1782464830)의 평면 구도에서도 작은 인물과 큰 형상 사이에 붉은 수관과 기단이 스케일을 준다. 세부 묘사량보다 큰 덩어리 사이의 차이를 먼저 본 이유다.

공식 홍보 구도와 실제 후방 플레이의 조건은 다르다. 비교작 음향·동작의 연속성·조작감, 동급 도달 여부, 시장과 전문가 및 이용자의 선호는 미판정이다. 기존 규칙과 HUD 의미, 원 음원과 정체성을 유지한다.
