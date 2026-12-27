# G01 · 빔을 더 받으면서 돌격에 대비할 수 있는가

2026-12-25 UTC, 게임 기준 `2171962`, 입력 복구 `2d3f39c`. Chrome 159.0.8154.113, 1280×720, 시드 2026, 새 컨텍스트 두 회씩. 각 record.json을 새 세션으로 다시 열어 상태·이벤트 일치를 확인했다. 헤드리스로 프레임 시간이나 사람의 반응 속도를 판단하지 않는다.

| 확인한 원본 위치 (같은 날) | 관찰 | 대응 장면과 검토 가설 |
|---|---|---|
| The Game Bakers, [Furi 스크린샷 5](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/423230/ss_8eb0947db73b59a2fb20e6a961362bc6eb909759.600x338.jpg?t=1769717975) | 높은 시점에서 보라색 점열과 청색 원호가 교차한다. 하단 원호가 끊어진 곳으로 바닥이 드러난다. | [질주 108](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/g01-tick-108.jpg)에서 앞줄 흑탄 두 개 사이로 백탄이 온다. 검 끝과 오른쪽 백탄의 여백을 지킨다. 위에서 본 틈의 크기를 후방 시점에 그대로 적용할 수 없다. |
| Housemarque / Climax Studios, [Returnal 4](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1649240/ss_ea2f5b9dd34cd18e05970343edfb36ed0dade475.600x338.jpg?t=1750956860) · [1](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1649240/ss_3c260834df0c87cfc9ac1b457d0ec0eb3b9f367c.600x338.jpg?t=1750956860) | 넓게 펼쳐진 청색 탄열과 주황색 바닥 불길의 높이가 다르다. 다른 컷의 녹색 직선은 오른쪽 과노출된 형체와 만난다. | [막기 222](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/g01-tick-222.jpg)에서 막의 가장자리와 좌측 흑탄, [흡수 3577](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/g01-tick-3577.jpg)에서 밝은 접촉점과 칼날의 겹침을 본다. 발광을 키우면 경계가 합쳐질 수 있다. |

Steam의 제작사 배포 스틸을 순서대로 검토했다. 외부 이미지·자산은 포함하지 않는다. 스틸에서 발사 간격·충돌 반경·실제 흡수 여부를 추정하지 않는다.

## 재현

```sh
pnpm install --frozen-lockfile
pnpm run play tools/play/scenarios/saber-stride.json
pnpm run play tools/play/scenarios/saber-barrage.json
pnpm run play saber-monolith
# 출력된 폴더의 기록을 지정하면 경로를 다시 탐색하지 않는다.
pnpm run play .playtest/run-실행ID/record.json
```

- [훈련장 입력](../tools/play/scenarios/saber-barrage.json)에서 좌우각 0, 상하각 0.49 rad. 두 VOLLEY 뒤 108틱에 6발, 109 MOVE_STOP. 114 RESTART 후 고정 시점 221틱에도 6발, 222 GUARD_START와 MOVE_STOP. 여섯 발 모두를 진행 방향으로 정렬해 세어야 한다. 위쪽 한 발은 드론 코어와 가깝다.
- [필드 입력](../tools/play/expedition/saber.ts)은 보통, 체력 22·지구력 15의 입구 저장에서 출발한다. 새로고침 없이 3325 BOSS_START, 고정 좌우각 6.2584, 상하각 0.278 rad. 기존 입력은 통로에서 흑검으로 나와 보스 상대 252틱에 PIERCE가 났다. 입장 후 백검으로 바꾸고 3576→3577 BEAM_START·PERFECT_BEAM→3578을 비교한다.
- 3678에는 없던 [3679 CHARGE_WARNING](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/g01-tick-3679.jpg)의 금색 고리가 3680에도 남는다. 윗부분은 화면 경계에 잘리지만 양옆 호는 빔 밖에서 보인다. 3709 CHARGE_START → 3737→[3738 ENEMY_PARRIED](https://github.com/SaehwanPark/eotbit/blob/41f2e79fc002bf2308e479d7fe20317d7eeb7efa/docs/screenshots/g01-tick-3738.jpg)→3739, 3746 MELEE_HIT. 각 파일은 tick-숫자.png이고 record.json의 samples에서 회차별로 같은 tick을 찾는다.

후보는 배경 대비를 억제하는 방법과 신호 자체에 얇은 외곽선을 주는 방법을 비교한다. 108에서 검과 탄이 붙거나 3679에 고리 양쪽을 잃거나 3738 이전에 성공광이 뜨면 탈락이다.
