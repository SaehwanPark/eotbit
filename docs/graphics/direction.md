# G04 · 첫 교전의 미술 방향

[두 외부 사례](references.md)와 [실측 예산](baseline.md)을 먼저 고정했다. 기준 b59700c. 첫 교전에서 검을 바꿀지, 접근하는 드론을 쳐낼지 판단할 수 있어야 한다.

시드 2026, 새 저장, 1280×720, DPR 1. [입력](../../tools/play/scenarios/field-trio.json)의 1260틱에 흰 탄 두 발, 1263 CHARGE_WARNING 뒤 1280 HIT, 1299 CHARGE_START, 1312에는 적과 검이 겹친다. 좌우각 −0.1338→−0.1642, 상하각 0.278 rad. 입력은 유지하고 긴 구간만 나눈다. 선돌지기 3679, 그늘바람 1633, mine.json 163, snow-1 1630틱에서 반례를 확인한다. 그늘바람 1628은 0.50.0 이후 보스 체력 2356, 드론 32·32·0으로 세 번째 드론이 사망해 기존 재생의 기대값을 수정했다.

각각 대기·재질·인물 분리·발광만 바꾸며 카메라·형태 규칙·시뮬레이션·저장·HUD 문구를 유지한다. 원경을 차갑게 밀어낸 석재 중심 접근과 회화적으로 큰 명암을 묶은 접근을 독립 제작한다. 각각 초안과 발전안, 같은 장면의 게임 구현을 비교한다. 세 번의 1080p 창 모드 360틱(980→1340), 최초 기준 대비 최대 3 드로콜·텍스처 2개 추가 이내. 60fps·p95 16.7ms·25ms 초과 0.5% 한도 및 G02의 본선 기준을 지킨다. 두 번 연속 개선이 없으면 보류한다. 완성 25, 일관 15, 가독 20, 동작 10, 독창 10, 성능 10, 유지 5, 재사용 5.

![바람마루 첫 진입부터 두 보스, 갱도, 설원까지 기준 화면](../screenshots/g04-before.jpg)

```sh
pnpm run play tools/play/scenarios/field-trio.json
pnpm exec tsx tools/play/frames.ts tools/play/scenarios/field-trio.json 1 301 1260 1263 1280 1299 1312
pnpm run play tools/play/scenarios/saber-eclipse.json
EOTBIT_HEIGHT=1080 pnpm exec tsx tools/play/segment.ts tools/play/scenarios/field-trio.json 980 1340
```

[구간 측정기](../../tools/play/segment.ts)는 새 Chrome 컨텍스트에서 입력을 먼저 재생해 시작 위치로 간다. 600ms 예열 후 종료 틱까지 창 모드로 세 차례 잰다. 소리를 끄고 DPR 1에서 실행한다. heapBytes는 종료 직후 V8 표본이며 최대치가 아니다. 장 이동과 새로고침은 한 구간에 섞지 않는다.

[지정 틱 캡처](../../tools/play/frames.ts)는 입력을 바꾸지 않고 관찰 지점만 추가한다. 새로고침 없는 장면을 대상으로 로컬 .playtest/frames-… 폴더에 화면과 관찰 JSON을 남기고 각 JSON의 SHA-256을 출력한다. 해상도를 바꿔도 포인터의 변위는 같다. EOTBIT_CLOUD=900으로 구름 위상만 반 주기 이동할 수 있다. 헤드리스 캡처 시간은 성능 표본에서 제외한다.

## 구도와 범위 확인

기존 등반 경로 외에 실제 새 게임의 첫 전투도 확인한다. 생성기 6에서는 같은 시드라도 평지다. episode-1-2026의 632틱에 드론 셋·백탄 둘·돌격 링이 보인다. 350~710틱으로 구간 측정기를 대조했을 때 710틱의 체력 82·울림 230·남은 탄 0이 헤드리스 재생과 창 모드 세 번 모두 일치했다. 창 모드 1080p에서 기준 드로콜 62, p95는 10.2·10.2·10.0ms였다.

```sh
pnpm exec tsx tools/play/frames.ts episode-1-2026 1 220 460 582 632 660 710 746 1568
EOTBIT_HEIGHT=1080 pnpm exec tsx tools/play/segment.ts episode-1-2026 350 710
```
