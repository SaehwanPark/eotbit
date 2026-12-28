# 바람마루의 검사와 뒤따르는 천

[#323](https://github.com/SaehwanPark/eotbit/issues/323) · [독립 감사](../r8/audit.md) · [원화와 시트](../r1/README.md) · 2026-12-28

[질주](../../concept-art/saber-sprint.jpeg)의 어깨와 허리 사이에는 검은 천 안으로 들어가는 빛이 두 번 꺾인다. 왼쪽 아래의 긴 찢김과 튀어 오른 윗자락 사이로 하늘이 보인다. [키포즈](../../concept-art/saber-keys.jpeg)와 [방전](../../concept-art/saber-discharge.jpeg)에서는 자락 아래로 날이나 뒷다리가 따로 빠져나온다. 첫 회피를 지나 [C 후반](../r8/turn-first.webm)의 등은 상당히 곧고 천은 허리 아래에서 비로소 펴진다. [기존 대응각](../r3/sprint-white-slate-plate-v7.png)에서도 상하 두 폭이 거의 포개진다.

## R2에서 다시 자른 망토

**단품 통과.** 비공개 원본 시트 fighter-v5, cloak-v3, stride-v2의 목깃과 V, 사선으로 넘어가는 큰 겹과 갈라진 밑단은 원화와 맞아 보존했다. [새 재단](../../../tools/art/rebuild/cloak.py)은 V 아래부터 가운데 폭을 여유 있게 두고 양쪽에 다른 길이로 주름을 냈다. 날실을 따라 UV를 다시 폈다. 본체 두께는 2.68 mm, 닳은 가장자리는 더 얇다. 돌출한 이랑과 풀린 실 가까이만 염색이 더 닳았다.

- [앞·옆·뒤·뒤 사선과 무조명 윤곽](../r2/cloak-v12.png)에서 모아 둔 윗단, 허리부터 올라온 굵은 굴곡, 왼쪽 긴 끝이 각각 남는다. [밑단](../r2/cloak-v12-hem.png)에서 짜임이 비스듬한 틈을 따라가고 실 끝이 안팎으로 갈라진다.
- [Blender 5.3.1 원본](../../../art/rebuild/parts/cloak-v12.blend)과 [해시](../r2/parts.sha256). 빈 장면에서 `tools/art/rebuild/part.py -- cloak 12` 및 `--hem`으로 렌더하고 `--source`로 저장했다. 기존 원본과 표면 지도는 보존했다. 정적 전신과 실시간 동작은 따로 판단한다.

## R3의 어깨, 칼을 멈출 때 드러나는 손

천을 넓힌 첫 조합(v12)에서 질주의 아랫단과 윗단이 포개지고 제동 때 천이 팔꿈치를 덮었다. 어깨 아래의 얇은 두 판도 어두운 천 속으로 이어졌다. arm-v1, cuirass-v1을 대조해 [견갑](../r2/pauldron-v5.png)을 다시 만들었다. 가운데를 낮게 두드리고 세 판의 바깥을 말아 안쪽에 가는 산화 홈을 냈다. 다섯 각도에서 각 판의 두께와 굽이, 뒤쪽 핀에 닿는 빛이 보여 [단품](../../../art/rebuild/parts/pauldron-v5.blend)을 통과시켰다.

**정적 전신 통과.** [포즈 원본](../../../tools/art/rebuild/studies.py)과 [셀프 섀도 포함 조명·투영](../../../tools/art/rebuild/exposure.py), [렌더 해시](fighter.sha256). v13의 지나치게 검은 안감과 v14에서 잘린 칼을 기각했다. 천의 세로 단면마다 안쪽으로 말리는 각도를 달리하고, 첫 베기의 앞쪽 주름은 전완 위로 지나가게 했다.

- [질주 대응각](sprint-white-slate-plate-v14.png)에서 어깨가 골반보다 앞서고 발끝에서 머리까지 기운다. [후방 투영](sprint-white-slate-range-v15.png)에서도 밝은 판의 턱과 짙은 가죽 주머니, 안팎이 다른 자락이 보인다.
- [첫 제동](low-black-ivory-plate-v16.png)은 왼쪽 어깨, 자루, 양발이 갈린다. [후방 투영](low-black-slate-range-v16.png)에서는 왼쪽 팔꿈치와 손 일부가 천에 가린다. 날에서 검끝은 이어진다. [올려 벤 끝](high-black-ivory-plate-v15.png)과 [내려치기 전](crown-black-ivory-plate-v15.png) 손의 위치가 구별된다. [방전 자세](ground-white-slate-plate-v15.png)에서 뒤꿈치가 뜨고 앞발 위로 숙인 어깨 아래에서 날이 바닥에 닿는다. 빛의 효과는 이 조합에 넣지 않았다.
- 원화의 낮은 사선보다 위에서 보는 자유 시점을 가정했다. 후방 투영은 1280×720, 수직 49°, 반경 6.73 m, 오른쪽 1.04 m, 아래로 0.168 rad, 전방 2.2 m다. 실게임 동작과 실제 가림은 다음 단계에서 확인한다.
