# 편집 원본

[새 검사 파츠](../docs/graphics/r2/README.md)는 `art/rebuild/parts/`에서 하나씩 열 수 있다. `art/rebuild/surfaces/`의 재질 지도와 상대 경로를 유지한다. [조형 도구](../tools/art/rebuild/)로 만든 원본에는 검수용 복제본과 조명, 시트가 들어 있지 않다.

[검을 든 전신](rebuild/fighter/guard-v1.blend)은 부위별로 편집할 수 있다. 다시 여는 명령과 연결 재질, 파지와 게임 거리의 [정적 대조](../docs/graphics/r3/README.md#기본-카메라-거리와-전달-원본)를 함께 확인한다.

[바람마루 동작 원본](rebuild/fighter/windrise-v1.blend)은 45개 뼈와 아홉 동작을 담고 있다. [연결된 재질, 동작 선택과 GLB 제작](../docs/graphics/r4/README.md#blender에서-보기)을 참고한다.

[바람마루 제작 도판](../docs/graphics/r1/README.md)의 PNG는 이 작업본 안의 `art/rebuild/sheets/`에 별도 보관한다. 같은 이름의 생성 요청 기록과 SHA-256은 `docs/graphics/r1/`에 있다. 원본과 일치하는지 확인하고 미달로 표시된 리비전은 파츠 제작에 사용하지 않는다.

[1m 석판 생성기](../tools/art/slab.py)가 시드 2026으로 메시와 sRGB 색 맵을 만든다. 조형과 UV 설정은 스크립트가 원본이다. [왕복 명령](../docs/graphics/slab.md)으로 빈 작업 폴더에 편집용 slab.blend와 배포용 slab.glb를 함께 만든다. 수작업으로 바꾼 .blend는 다른 이름으로 보관한다.

배포본은 검사 후 public/assets/slab.glb에만 복사한다. 윗면 중심이 원점이며 +Y가 위다. Slab 노드와 SlabStone의 이름을 유지한다.

[선돌지기 조합](rebuild/keeper/keystone-v2.blend)은 [큰 돌과 부유석 v3](../docs/graphics/return/cleft.md), 코어와 마개, 궤도 v2를 붙인 파일이다. [이전 조합](rebuild/keeper/keeper-v2.blend)도 남겨 두었다. `rebuild/keeper/surfaces`의 상대 경로를 유지한다. [맞물림과 가동축](../docs/graphics/r5/README.md)을 확인한 뒤 개별 원본을 편집한다. 정지 자세는 [제작용 자세 도구](../tools/art/rebuild/keeper/keyframes.ts)에서 전투 동작의 변환을 가져와 확인한다.

[바람마루 입석과 파편](rebuild/windgap/cairns-v3.blend)은 편집하려는 돌을 골라 열 수 있도록 12개로 나눴다. 같은 폴더의 `minerals/`에 있는 세 질감 지도를 유지한다. [편집과 게임용 변환](../docs/graphics/r6/README.md#편집과-게임용-변환)에 원본 확인 순서와 하늘·석판·지면 제작 명령이 있다.

[공명수 조합 v7](rebuild/watch/ibex-v7.blend)에는 기존 머리와 뿔, [새 일곱 부품](../docs/graphics/return/ibex.md)이 있다. [공용 리그 v7](rebuild/watch/watch-v7.blend)에서 검병과 드론은 그대로 두고 공명수의 22개 축에 묶었다. `rebuild/watch/maps/`의 상대 경로를 유지한다. 동작은 [관절 계산](../src/shell/visuals/watch/ibex.ts)을 사용한다.
