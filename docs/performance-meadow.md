# 바람마루의 풀과 시야 경계

[풀 배치 #394](https://github.com/SaehwanPark/eotbit/issues/394) · [성능 총괄 #381](https://github.com/SaehwanPark/eotbit/issues/381) · [직전 측정](performance-first-use.md) · [고정 입력과 구간](performance-p0.md)

## 기준과 가설

[0.129.4](https://github.com/SaehwanPark/eotbit/tree/2d85ecdcbdb28b4a04630b9e4d42edc27f637acd)의 [풀](../src/shell/visuals/windgap/meadow.ts)은 종류마다 한 번에 그린다. [잎과 이삭](../src/shell/visuals/windgap/tuft.ts)의 모양과 배치 코드는 v0.129.1부터 같다. 첫 교전과 다수 적에서 저장한 17개 시점 모두 본 화면에 34,383 × 184, 30,648 × 232, 3,842 × 84로 매번 **13,759,536개**의 삼각형을 제출했다. P0에서 앞 두 종류만 잰 GPU 질의 합의 중앙값은 545틱 5.80ms, 1687틱 8.30ms였다. 각각 다섯 표본이며 시점을 바꾸거나 그리기 양을 줄였을 때 회수할 수 있는 시간은 따로 측정한다.

비교 기준은 0.129.4와 코드·애셋·도구가 동일한 [22b20c3](https://github.com/SaehwanPark/eotbit/commit/22b20c3db2e1f179a7b1f76935b1e8ddea17894b)의 무추적 실전과 별도 추적 원본이다. 8m와 4m 격자별로 최대 바람 변형을 포함하는 경계를 만든다. 실제 시야에 걸칠 가능성이 있는 격자만 원래 순서로 묶는다. 밀도, 시야 거리, 바람과 색, 햇빛과 반사를 유지한다.

[같은 환경과 장면](performance.md)에서 두 후보의 앱 렌더 반환, 제출, 표시 피드백과 드롭, GPU 비용, 갱신량과 초기화를 분리한다. 고정 입력과 사건, 시야 경계와 급회전, 빔 차단, 실제 화면과 음향을 대조한다. 오류나 손실이 있거나 비용 대비 실익이 부족하면 해당 안을 기각한다.
