# 첫 교전의 셰이더 준비

[상위 #383](https://github.com/SaehwanPark/eotbit/issues/383) · [첫 사용 대기 #389](https://github.com/SaehwanPark/eotbit/issues/389) · [P0](performance-p0.md) · [지형 배치 이후](performance-p1.md) · [애셋 검증](contributing/current-assets.md)

## 확인할 원인

실제 보통 1장에서 첫 탄과 드론의 경고, 검광과 그림자가 나타날 때 새 프로그램의 링크 결과를 동기로 조회하는지 조사한다. 링크를 준비하지 않은 상태와 일괄 비동기 준비, 진입 전 여러 프레임에 나눈 준비를 비교한다. 첫 사용 비용을 줄이면서 초기 준비 시간과 준비 중 응답성, 프로그램 수가 어떻게 달라지는지 함께 본다. 컴파일 오류를 숨기거나 게임 입력을 받기 시작한 뒤에 대기를 옮기지 않는다.

## 고정 조건

기준은 [v0.129.3 병합본](https://github.com/SaehwanPark/eotbit/tree/719c627d6287d374b55076329bd4f44cbd86fc08)이다. 초기 비교는 [공통 실전 재생](contributing/current-assets.md)의 외부 입력 구간을 쓴다. 시드 2026 보통, 실제 1920×1080 DPR 1 High, M3 Max 전경 Chrome Metal을 유지한다. 첫 교전 450–750, 다수 적 1620–2220과 월식 11400–12000을 나눠 모든 연속 프레임과 50ms 이상 지연을 기록한다. 별도 표시 추적과 검수용 캡처의 비용을 기본 성적에 합치지 않는다.
