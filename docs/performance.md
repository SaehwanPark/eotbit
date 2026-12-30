# 보류된 성능 이력 · 장면별 P1 FPS ≥ 60

> [현행 로드맵](03_roadmap-and-implementation-notes.md#현행-작업과-미해결-항목)에 미해결 조건과 판정 근거를 기록한다. GitHub 이슈·PR은 새로 열지 않는다. 런타임은 로컬 후보의 정확한 SHA와 증거를 Dot이 독립 검수하고 승인한 뒤에만 main에 직접 fast-forward한다. 검토 중 main은 직전 플레이 가능본을 유지한다. 첫 교전 미달과 P3 두 안의 기각 기록을 유지한다. 사용자 재개 지시 전까지 P0–P3 및 Windows 작업은 중지한다.

> **2026-12-29 보류 · 미완료** · 다음 작업은 [검사 모션](graphics/kimodo.md)이다. 아래는 재개 지시 전까지 이력이다. Windows 추가 요청·실험과 P2·P3를 진행하지 않는다.
>
> [#381](https://github.com/SaehwanPark/eotbit/issues/381) v0.129.5 M3 Max 전경 Chrome FHD DPR 1 High의 P1 FPS는 다수 적 / 월식 순으로 무추적 앱 68.9655… / 88.4955…, 별도 경량 추적 제출 73.9644… / 96.7398…, 표시 피드백 60.0024… / 59.9988…였다. 월식 표시 16.667 ms는 원값 기준 미달이며 물리 표시 합격은 유보다. 별도 첫 교전 앱 P99 24.9000… ms, P1 40.1606… FPS는 미해결이다.
>
> [Windows #397](https://github.com/SaehwanPark/eotbit/issues/397#issuecomment-8196520231) v3.1 Before는 trace의 `dataLossOccurred=true`로 INVALID, 결론 INCONCLUSIVE. A 미실행, 제품 변경 없음. 원인이나 개선을 추정하지 않는다.

> [현행 애셋 공유와 검증 #391](contributing/current-assets.md) · `pnpm run play`와 `?playtest` 기본은 새 1장이다. `pnpm run profile`과 `?stress`는 같은 장면의 P0 입력을 재생한다. 파일·로더를 바꾸면 `pnpm run test:models`로 응답 해시·장면 ID·실제 화면을 확인한다. 합성 부하, 장별 일부 구간과 헤드리스 결과는 실전 합격 판정에서 제외한다.

[총괄 #381](https://github.com/SaehwanPark/eotbit/issues/381) · 품질 기준은 [v0.129.1](https://github.com/SaehwanPark/eotbit/tree/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355). [P0 재생 구간과 입력](performance-p0.md)을 고정했다. [전경 실측과 병목](performance-p0.md#전경-실측)에서 다수 적 구간이 미달했다. [바위 배치](performance-p1.md)와 [첫 사용 준비](performance-first-use.md)에 이어 [풀 배치](performance-meadow.md)를 적용했다. 두 장면 모두 앱 렌더 반환과 제출이 기준을 넘었고 다수 적의 경량 추적 드롭은 240회에서 64회로 줄었다. 같은 추적의 월식 표시 피드백은 16.667ms로 반올림 전 60 미만이다. 첫 교전의 긴 간격은 별도 과제로 남는다. 엇빛 P0–P3에만 이 문서가 일반 미술 작업의 720p·헤드리스·성능 비차단 규칙과 과거 예산보다 우선한다. 다른 프로젝트와 일반 미술 검증은 그대로 둔다.

## 한 환경과 두 종류의 실전

- 실제 Apple M3 Max에서 설치된 Chrome을 전경으로 유지하고 하드웨어 가속 WebGL 렌더러, 실제 drawing buffer **1920×1080**, DPR 1, High를 확인한다. CSS 크기만 믿지 않는다. 전원 모드·주사율·OS·Chrome 버전·GPU·빌드 명령과 SHA를 남긴다. 테스트 출력은 스피커로 나가지 않도록 음소거하고 게임 내 음향 처리와 사용자 설정을 유지한다. 사용자 작업을 방해하거나 포커스를 강탈하지 않는다. 비활성·소프트웨어 렌더링·설정 불일치는 무효다.
- 정상 진입으로 **다수 적과 혼합 탄막이 겹치는 구간**, **보스전 고부하 구간**을 각각 최소 하나 고른다. 시드·난이도·입력·카메라·저장/시작 상태·적 수와 등장 시점·시작/끝 틱을 고정하고 재생 경로와 사건을 남긴다. 전후 전투량이나 진행이 달라지면 비교를 보류한다. 합성 300발은 원인 분리용으로만 쓴다.
- [pnpm run profile](../tools/play/profile.ts)과 [장별 재생](../tools/play/episode-profile.ts)의 설정·시계·제출 여부를 먼저 읽는다. 재사용할 수 있는 부분과 부족한 계측을 명시한다. 자동화는 Playwright만 쓴다. 구동이나 계측이 막히면 한계와 필요한 최소 변경을 기록한다.

## 판정과 진단

각 정상 플레이 구간에서 실제 연속 프레임 간격(ms)을 오름차순으로 정렬하고 N개 중 ceil(0.99N)번째를 P99로 쓴다. **P1 FPS = 1000 / P99 ≥ 60** (P99 ≤ 1000/60 ms, 약 16.67 ms). 반올림 전 판정한다. 평균이나 합산으로 미달을 가리지 않는다. 59.94Hz 등 표시 한계는 별도 명시하고 임의로 합격 처리하지 않는다.

작업 단계 P1은 무손실 개선을 뜻한다. 성능 지표 P1 FPS는 위 nearest-rank P99의 역수다. 가장 느린 1%의 평균(1% low)과 구분한다. P1–P3 모두 두 장면 각각 같은 기준을 적용한다. 평균 FPS와 P5는 보조 지표다. 60Hz VSync와 실제 표시 한계는 별도 보고한다. M3 Max에서 여유를 확보해도 Radeon 8060S 등 다른 GPU의 60 FPS를 보장하지 않는다. P95는 ceil(0.95N)번째, P5 FPS는 1000/P95로 계속 병기한다. 하위 1% 밖의 큰 끊김도 별도 보고한다.

장면마다 길이·N·P95·P5 FPS·P99·P1 FPS·50ms 이상 및 100ms 이상 횟수를 남긴다. 콜백 빈도, 실제 프레임 제출·표시와 드롭, 벽시계 대비 60Hz 시뮬레이션 틱 진행을 구분한다. 관측 불가 항목은 미확인으로 둔다. 콜드 시작과 첫 전투 끊김은 별도 구간에 기록하고 정상 구간의 지연을 버리지 않는다. 같은 조건의 전후 비교 한 번부터 시작해 노이즈나 불확실성이 있을 때만 반복한다.

느린 프레임을 정상 프레임과 대조한다. [Chrome DevTools Performance](https://developer.chrome.com/docs/devtools/performance/reference)에서 JS·AI·충돌·할당과 GC·셰이더 컴파일·로딩을 사건과 연결한다. GPU 패스·드로콜·스키닝·반사·그림자·투명 탄막은 가능하면 WebGL timer query(무효 disjoint 표본 제외)와 통제 비교로 분리한다. 추적을 켠 진단과 끈 최종 성적을 분리한다. 후보와 확인된 원인, 남은 불확실성을 구분한다.

## 의존성과 종료

1. [P0 #382](https://github.com/SaehwanPark/eotbit/issues/382) · 별도 medium 진단에서 고정 재생, 기준표, 원인 근거와 우선순위를 인계한다. 세부 로드맵 항목은 이 결과로만 나눈다.
2. [P1 #383](https://github.com/SaehwanPark/eotbit/issues/383) · 미달이면 후속 구현 세션에서 실측 원인에 맞춰 중복 갱신 제거, 배치, 재사용, 컬링 등 무손실 수정을 먼저 시도한다.
3. [P2 #384](https://github.com/SaehwanPark/eotbit/issues/384) · P1의 한계와 잔차를 밝힌 뒤에만 LOD, 비중요 그림자·반사·파티클 등 작은 차이를 실제 움직임에서 확인한다.
4. [P3 #385](https://github.com/SaehwanPark/eotbit/issues/385) · 그래도 미달이면 손익과 대안을 보고하고 **사용자 명시 승인 후에만** 스테이지·애셋 등 경험 변경을 진행한다.

불확실한 원인은 가설을 하나 이상 적고 같은 조건에서 Before와 A/B를 각각 비교한다. 성능과 동작·시청각을 함께 보고 둘 다 미달이면 원인부터 다시 보거나 대안을 설계한다. 명백한 무손실 중복 제거에 두 안을 강제하지 않는다. 변경과 직접 관련한 최소 계약과 재생으로 게임 진행·입력·전조·빔 차단·검술 동작·음향·아트 방향·판정·난도를 지킨다. [원화](graphics/absolute-rebuild.md#조작과-동작의-우선순위)는 디자인·분위기에만 쓰며 자세 참조는 금지한다.

독립 승인한 후보만 main에 직접 fast-forward한다. 매 진척마다 SHA·재생·수치·품질 차이·기각 사유와 한계를 남겨 다음 기준으로 삼고 최초 품질과 누적 차이도 확인한다. Dot은 원자료와 변경, 장면별 판정을 독립 감사한다. 전 장면 목표와 품질을 충족하면 즉시 종료하고 후속 단계는 미착수로 정리한다. [#303](https://github.com/SaehwanPark/eotbit/issues/303)과 [#311](https://github.com/SaehwanPark/eotbit/issues/311)의 사람에 의한 절대 미감 인수는 별도 미판정으로 남긴다.
