# 첫 백탄이 나오기 전에 선돌은 얼마나 높이 떠 있는가

> **당시 제작 기록** · 초기 원화에서 자세·검 방향·동작을 따르거나 평가한 부분은 [현행 규칙](../absolute-rebuild.md#조작과-동작의-우선순위)으로 대체했다.

v0.120.0 · main `a35e2db1a66875ae095cf0a11f7618706cac1de5` · **R8 종합 보류** · [R6 한 장면만 후속 검토 #356](https://github.com/SaehwanPark/eotbit/issues/356)

[선돌지기 원화](../../concept-art/monolith-beam.jpeg)에는 아래 끝을 지나서도 동심 석판의 안쪽 면이 보인다. 양쪽 비석 아래에서 끊긴 땅과 먼 골짜기도 이 단이 얼마나 넓은지 알려 준다. 빔과 금색 원이 함께 있는 근경 그림이므로 문 앞에서 같은 크기나 빛을 요구할 근거는 없다. 비교할 것은 **빛을 내기 전에도 몸과 그 아래 공간이 한 쌍으로 보이는가**다.

## 같은 진입에서 바뀌는 주역

[무음 영상](threshold.webm) · [입력과 사건](threshold.json) · 아래 시간은 영상 기준 근삿값이다.

- **1.85–2.35초** · [문 앞](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-approach.jpg)에서 검이 핵을 지나고 흰 경계가 길 전체를 가른다. 좌우의 짧은 돌은 남지만 본체와 왼쪽 입석의 높이가 비슷해 보인다. 경계가 화면 아래로 넘어갈 때 보스 체력줄도 나타난다. 초반 붉은 가장자리는 기록상 0.675초 피격이다. 첫 보스 탄으로 세지 않았다.
- **2.35–2.9초** · [경계](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-gate.jpg)에서 [들림](threshold-lift.jpg)까지 윗돌 사이로 열린 하늘이 넓어진다. 검이 오른쪽으로 비켜 핵도 보인다. 이때도 아래 끝은 풀과 포장 경계에 겹치고 단은 오른쪽의 흰 호만 주로 남는다. 길의 젖은 반사와 먼 단의 반사가 같은 방향으로 납작하게 이어져 그늘이 어디까지 옮겨 갔는지 따라가기 어렵다. 검 가림만으로 설명할 수 없는 부분이다.
- **2.9–3.22초** · 아래 흰 점이 나타나고 윗판이 모이면서 [가로줄](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-fan.jpg)이 벌어진다. 기록은 보스 시작 2.267초, 첫 일제사격 3.032초다. 화면과 사건 시계의 차이를 판정 오류로 해석하지 않았다. 몸의 개폐는 분명하다. 다만 무게를 가늠할 지면이 분리되기 전에 밝은 줄이 시선을 가져간다는 것이 이번 관찰자의 판단이다.
- **3.45–4.65초** · 발을 번갈아 들던 검사가 오른팔과 날을 세우고 왼쪽 위로 돌린다. [막](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-guard.jpg) 안에서 두 발의 간격이 벌어지고 망토는 왼쪽으로 남는다. 두 번째 줄이 투구를 가로지를 때도 옆 탄 사이로 길이 보인다. 투구 앞 막과 뒤따르는 탄이 같은 청백색이라 깊이 순서는 한 컷에서 모호하다. 접근 전후의 크기 변화와 양옆으로 빠지는 탄이 이를 보완한다.
- **5.8–8.5초** · [조준](threshold-aim.jpg)에서 [빔](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-beam.jpg)으로 이어지는 사선 양옆에 단의 타원과 그 위의 아래 끝이 함께 남는다. [금색 두 원](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/threshold-gold.jpg)은 그보다 넓다. 이때 위쪽 판은 이미 화면 상단에 가깝다. 보스를 일괄 확대하거나 단 주위에 또 하나의 밝은 원을 더할 이유가 없다.

[그늘 계산](../../../src/shell/visuals/windgap/penumbra.ts)은 실제 좌우 판의 위아래 위치를 투영해 돌과 물의 간접광을 줄인다. 연동 구현은 확인했다. 화면에서 그늘을 독립적으로 추적하기 어렵다는 관찰과 양립한다. #356에서는 판의 개폐를 보존하고 먼저 아래 끝 뒤의 중경과 단 양옆의 젖은 면을 분리한다. 문턱에서 첫 탄 전에 양옆 하늘빛이 가려졌다 돌아오는 흐름이 보이는지, 그늘이 위험 범위로 읽히지 않는지 같은 HUD 구도로 확인한다.

## 일곱 축과 비교의 한계

- **극성과 여백, 규칙과 안내** · [이카루가 3](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/253750/ss_e7c98893ad0a17250ad50075fba6efa12fcc5f7a.600x338.jpg?t=1759736295)에서 꼬리가 휘어도 검은 중심이 백색 무리와 갈리고 [5](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/253750/ss_8e8d14bebb20770bb1d2190e6caa43dfceada351.600x338.jpg?t=1759736295)에서는 위의 폭발과 아래 기체 주변 빈칸이 분리된다. 엇빛의 흰 줄과 바닥 여백은 살릴 부분이다. [혼합 탄막](../../concept-art/mixed-barrage.jpeg)의 양극 선택과 [드론](../../concept-art/knight-and-drones.jpeg)의 측면 압박은 이 진입으로 판정하지 않았다.
- **공간과 한글, 보스 조형, 배경 색** · 문 이름과 아래 체력줄은 중앙을 비워 둔다. 원·쐐기·두 판의 대칭과 절제된 청회색도 유지된다. [인왕 3의 원경](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/3681010/c65877619b70c51d6be030c20b5c37bcfaf2e248/ss_c65877619b70c51d6be030c20b5c37bcfaf2e248.600x338.jpg?t=1798172696)은 어두운 전경 사이 밝은 안개가 먼 건물의 밑선을 나눈다. [AI LIMIT 5](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2407270/6c54c0fb13369aae7fc5d4be4639d94100c37633/ss_6c54c0fb13369aae7fc5d4be4639d94100c37633.600x338.jpg?t=1795143596)는 작은 인물도 발아래 밝은 단과 검은 내부가 위치를 잡아 준다. 바람마루는 오른쪽 안개 속 교각과 왼쪽 암벽에서 깊이가 나지만 정작 중앙의 돌과 뜰 사이에서 그 단계가 약하다. 이 차이가 첫 대면의 장엄함을 제한한다고 판단했다.
- **인체·재질과 동작** · [엘든 링 3](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/ss_3c41384a24d86dddd58a8f61db77f9dc0bfda8b5.600x338.jpg?t=1790290043)의 굽힌 앞무릎과 길게 뻗은 뒷다리, 금속 모서리의 끊긴 반사를 기준으로 봤다. [질주](../../concept-art/saber-sprint.jpeg)보다 후방 검사가 작고 상체가 서 있다. 견갑의 짧은 반사와 넓은 천은 나뉘지만 허리 아래에서 망토와 뒷허벅지가 합쳐지고 막기 때 골반이 어느 발로 눌리는지 약하다. 달리기에서 막기로 넘어가는 목적은 보인다. 지지발 미끄러짐이나 입력 혼동을 확정할 근거는 부족해 검사 이슈는 열지 않았다. [세 자세](../../concept-art/saber-keys.jpeg)와 [방전](../../concept-art/saber-discharge.jpeg)의 옆면 하중은 이 표본에 없다. 동급 완성도 판정은 유보한다.
- **음악·소리와 동작** · 무음 자료로 소리와 동작의 호흡은 미판정이다.

## 근거 범위

[여섯 원본](../r1/originals.sha256)과 [영상·모델 등](threshold.sha256)의 해시를 대조했다. 녹화는 M3 Max의 일반 새 게임, 보통, HUD 포함 1280×720 DPR 1 high이며 입력 기록을 일반 처리기로 전달한 기존 자료다. 촬영 기반은 `4e5f170e`와 `827351af`의 로컬 병합이다. `4e5f170e`에서 감사 대상까지 src와 public을 대조해 보스·검사·지형·카메라·전투 소스 및 모델 차이가 없고 렌더러 변경은 준비 단계 통지임을 확인했다. 이번에 main을 새로 플레이하지 않았다.

영상 전체를 시간순으로 표본 추출하고 문턱과 발사 전후는 더 촘촘하게, 아래 끝과 디딤은 부분 확대해 교차 확인했다. 실시간 연속 시청이나 사람이 직접 조작한 평가가 아니다. 외부작은 제작사 Steam 정지 화면만 직접 대조했다. 손맛, 초견의 시선 이동과 거리 오판, 실제 위압감, 선호와 시장성은 미확인이다. [현행 인수 기준](../absolute-rebuild.md)에 따라 다른 장으로 확대하지 않는다.
