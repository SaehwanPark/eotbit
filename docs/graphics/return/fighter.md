# 바람마루의 검사와 뒤따르는 천

[#323](https://github.com/SaehwanPark/eotbit/issues/323) · [독립 감사](../r8/audit.md) · [원화와 시트](../r1/README.md) · 2026-12-28

[질주](../../concept-art/saber-sprint.jpeg)의 어깨와 허리 사이에는 검은 천 안으로 들어가는 빛이 두 번 꺾인다. 왼쪽 아래의 긴 찢김과 튀어 오른 윗자락 사이로 하늘이 보인다. [키포즈](../../concept-art/saber-keys.jpeg)와 [방전](../../concept-art/saber-discharge.jpeg)에서는 자락 아래로 날이나 뒷다리가 따로 빠져나온다. 첫 회피를 지나 [C 후반](../r8/turn-first.webm)의 등은 상당히 곧고 천은 허리 아래에서 비로소 펴진다. [기존 대응각](../r3/sprint-white-slate-plate-v7.png)에서도 상하 두 폭이 거의 포개진다.

## R2에서 다시 자른 망토

**단품 통과.** 비공개 원본 시트 fighter-v5, cloak-v3, stride-v2의 목깃과 V, 사선으로 넘어가는 큰 겹과 갈라진 밑단은 원화와 맞아 보존했다. [새 재단](../../../tools/art/rebuild/cloak.py)은 V 아래부터 가운데 폭을 여유 있게 두고 양쪽에 다른 길이로 주름을 냈다. 날실을 따라 UV를 다시 폈다. 본체 두께는 2.68 mm, 닳은 가장자리는 더 얇다. 돌출한 이랑과 풀린 실 가까이만 염색이 더 닳았다.

- [앞·옆·뒤·뒤 사선과 무조명 윤곽](../r2/cloak-v12.png)에서 모아 둔 윗단, 허리부터 올라온 굵은 굴곡, 왼쪽 긴 끝이 각각 남는다. [밑단](../r2/cloak-v12-hem.png)에서 짜임이 비스듬한 틈을 따라가고 실 끝이 안팎으로 갈라진다.
- [Blender 5.3.1 원본](../../../art/rebuild/parts/cloak-v12.blend)과 [해시](../r2/parts.sha256). 빈 장면에서 `tools/art/rebuild/part.py -- cloak 12` 및 `--hem`으로 렌더하고 `--source`로 저장했다. 기존 원본과 표면 지도는 보존했다. 정적 전신과 실시간 동작은 따로 판단한다.
