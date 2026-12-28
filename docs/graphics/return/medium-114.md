# 바람마루 v0.114.0 독립 비교 감사

**R8 종합 보류.** 선돌지기의 갈라진 몸과 공명수의 겹판은 공격 전에도 남는다. 가장 큰 미확인 구간은 검사가 발을 바꾸는 동안의 힘 전달이다. [#341 전신 동작](https://github.com/SaehwanPark/eotbit/issues/341)을 먼저, [#342 옆에서 오는 뿔과 막](https://github.com/SaehwanPark/eotbit/issues/342)을 다음으로 본다. 다른 장으로 확대하지 않는다.

## 관찰 범위

M3 Max의 깨끗한 `d4bfaaa3c95908933547e75a8d6dac5093389cdd`에서 [원본 여섯 장](../r1/originals.sha256)의 해시를 확인했다. 아래는 full Chromium 159, 1280×720 DPR 1 high의 **기존 기록**이다. 원본 시각 순서로 표본을 추출하고 빠른 전환은 인접 프레임까지 대조했다. 혼합음 일부는 모노로 따로 들었다. 연속 정속 시청, 동시 시청각 동기, 좌우 정위, 직접 조작감과 사용자 선호는 미검증이다. 새 실행은 하지 않았다.

- [road](road.webm) 초반부터 붉은 빔까지와 [passage](passage.webm) 19초 이후가 이전 동선이다. [제목](passage-title.png) → [새 게임 보통](passage-normal.png) → 도입 건너뛰기 → 포인터 잠금. [입력](passage.json)과 [이전 감사](medium-112.md)를 참조한다.
- 같은 일반 진입의 [선돌지기](cleft.webm)와 [돌담](ibex-path.webm)은 각각 [6bf8916](cleft.json), [ed975a0](ibex-path.json)이다. 후자는 감사 기준과 src·public 차이가 없다. 전자 이후 watch 모델과 공명수 관련 코드가 바뀌었다. 영상은 캔버스만 담는다.
- [흰 공명수 돌격](ibex-rush.webm)은 [별도 입력 재생](ibex-rush.json)이다. 일반 진행 중 옆을 지나가는 짐승과 구별한다. 13.104초 다음 영상 표본은 13.212초다. 사건과 영상 프레임이 일대일로 대응하지 않는다.
