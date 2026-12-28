# R3 · 새 검사 정적 조립

[총괄 #303](https://github.com/SaehwanPark/eotbit/issues/303) · [전신 조립 #306](https://github.com/SaehwanPark/eotbit/issues/306) · [부위별 원본](../r2/README.md) · [도판 해시](review.sha256)

0.101.1의 `9118bdb`에서 시작했다. 전역 Blender 5.3.1에서 [독립 원본 목록](../r2/parts.sha256)의 각 컬렉션을 빈 작업 파일로 불러온다. [불러오는 코드](../../../tools/art/rebuild/assembly.py)는 같은 표면을 가리키는 재질을 모으고 파츠마다 리비전과 해시를 남긴다. 조명은 [R2 면광원](../../../tools/art/rebuild/studio.py)과 같다.

## 몸통과 흉갑

[몸통 v3와 흉갑 v5](rib-v1.png) · **미달, 흉갑 v5의 개별 승인 철회.** [흉갑과 견갑 시트](../r1/cuirass-v1.json)의 정면과 뒷사선, [전신](../r1/fighter-v5.json) 앞사선에 대응시켰다. 몸을 채우니 앞·뒤 사선 모두 반대편 어깨와 멜빵 사이에 배경이 드러난다. 가슴 능선의 넓은 평면이 종이처럼 급히 꺾이고 갈비판 끝이 몸 밖으로 뻗어 보인다. 가죽끈이 양쪽 고정핀에서 어깨까지 자연스럽게 눌리고 금속판이 옆구리를 감싸도록 [R2 흉갑](../r2/README.md)으로 돌아간다. 나머지 부위의 승인은 유지한다.
