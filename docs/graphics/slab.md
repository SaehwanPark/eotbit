# G03 · 훈련장 석판 왕복

## 제작 전 근거

2026-12-25 UTC에 원본을 확인했다. 코드는 각 프로젝트의 설치본을 사용한다. 아래 예제의 모델과 이미지는 배포하지 않는다.

- Blender Foundation과 Khronos의 [4.5 glTF 내보내기](https://github.com/KhronosGroup/glTF-Blender-IO/blob/blender-v4.5-release/addons/io_scene_gltf2/__init__.py). 로컬 4.5.9 추가 기능 489행에서 재질 내보내기, 640~642행에서 +Y Up을 설정한다. Blender의 XY 바닥을 자동 변환하고 장면 단위 1을 1m로 둔다. 별도 회전을 더하지 않는다.
- Three.js의 [glTF 예제](https://github.com/mrdoob/three.js/blob/r187/examples/webgl_loader_gltf.html)에서 GLTFLoader로 읽은 장면을 추가한다. [로더 문서](https://threejs.org/docs/pages/GLTFLoader.html)의 loadAsync와 setKTX2Loader, setMeshoptDecoder를 대조했다. 예제의 환경광·카메라는 옮기지 않는다. 압축 성공만으로 크기와 재질 보존을 보장할 수 없어 런타임 경계 상자와 맵을 검사한다.
- 기준 780f122 (렌더링 2171962), [훈련장 이동](../../tools/play/scenarios/movement.json) 시드 0, 첫 진입 [37틱](../screenshots/g03-court.jpg). 기존 방사형 조각과 원주 눈금 사이 빈 바닥을 쓴다. 2026 시드 혼합 탄막 108틱에서 백탄과 흑탄을 가리지 않아야 한다.

## 사전 조건

1m 정사각형, 두께 8cm, 윗면 중심 원점, 이름 Slab, 단일 PBR 석재, 금속도 0, UV·법선·내장 색 맵, 256² 이하, 512삼각형 이하, 비압축 256 KiB 이하. 직접 제작한 외곽과 질감으로 비교한다. 판단할 질문은 한눈에 모서리를 찾으면서 바닥을 안전한 발판으로 읽을 수 있는가이다. 후보마다 설계 한 번과 구현 한 번, 개선은 최대 두 번이다. 실제 배치는 (-1.35, 0.018, 1), 판정은 기존 평면이다. 동일 Chrome 창에서 기존 대비 드로콜 +1, 텍스처 +2, p95 16.7ms 이하, 60fps 이상이면서 G02 예산을 만족해야 한다. 시각 판정은 완성도 25, 일관성 15, 가독성 20, 독창성 10, 비용 10, 유지보수 10, 재사용 10이다.
