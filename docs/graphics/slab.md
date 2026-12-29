# G03 · 훈련장 석판 왕복

> 아래의 환경별 반복·수치 한도·성능 배점은 당시 비교 기록이다. [현 단계](baseline.md#현-단계-통과-기준)에는 표준 플레이에서 정상 동작과 시각·음향만 판단한다. 성능 진단은 실제 문제 발생 시 별도 작업으로 미룬다.

## 제작 전 근거

2026-12-25 UTC에 원본을 확인했다. 코드는 각 프로젝트의 설치본을 사용한다. 아래 예제의 모델과 이미지는 배포하지 않는다.

- Blender Foundation과 Khronos의 [4.5 glTF 내보내기](https://github.com/KhronosGroup/glTF-Blender-IO/blob/blender-v4.5-release/addons/io_scene_gltf2/__init__.py). 로컬 4.5.9 추가 기능 489행에서 재질 내보내기, 640~642행에서 +Y Up을 설정한다. Blender의 XY 바닥을 자동 변환하고 장면 단위 1을 1m로 둔다. 별도 회전을 더하지 않는다.
- Three.js의 [glTF 예제](https://github.com/mrdoob/three.js/blob/r187/examples/webgl_loader_gltf.html)에서 GLTFLoader로 읽은 장면을 추가한다. [로더 문서](https://threejs.org/docs/pages/GLTFLoader.html)의 loadAsync와 setKTX2Loader, setMeshoptDecoder를 대조했다. 예제의 환경광·카메라는 옮기지 않는다. 압축 성공만으로 크기와 재질 보존을 보장할 수 없어 런타임 경계 상자와 맵을 검사한다.
- 기준 780f122 (렌더링 2171962), [훈련장 이동](../../tools/play/scenarios/movement.json) 시드 0, 첫 진입 [37틱](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/screenshots/g03-court.jpg). 기존 방사형 조각과 원주 눈금 사이 빈 바닥을 쓴다. 2026 시드 혼합 탄막 108틱에서 백탄과 흑탄을 가리지 않아야 한다.

## 사전 조건

1m 정사각형, 두께 8cm, 윗면 중심 원점, 이름 Slab, 단일 PBR 석재, 금속도 0, UV·법선·내장 색 맵, 256² 이하, 512삼각형 이하, 비압축 256 KiB 이하. 직접 제작한 외곽과 질감으로 비교한다. 판단할 질문은 한눈에 모서리를 찾으면서 바닥을 안전한 발판으로 읽을 수 있는가이다. 후보마다 설계 한 번과 구현 한 번, 개선은 최대 두 번이다. 실제 배치는 (-1.35, 0.018, 1), 판정은 기존 평면이다. 당시에는 G02 성능 예산과 비용 점수도 썼다. 현재는 눈금·재질과 안전한 바닥의 구별, 로딩과 누락 시 복구를 확인한다.

## 도구와 재생성

- macOS 27.3 arm64. [Node 24.13.0](https://nodejs.org/dist/v24.13.0/) Darwin arm64, pnpm 12.30.1. pnpm-lock.yaml에 [glTF Transform CLI](https://gltf-transform.dev/cli) 4.5.1을 고정했다.
- [Blender 4.5.9 LTS](https://mirrors.dotsrc.org/blender/release/Blender4.5/) macOS arm64 DMG. [SHA-256](https://mirrors.dotsrc.org/blender/release/Blender4.5/blender-4.5.9.sha256) e3a3d7aac381fb4e4d05197f99cd8899484d7e8bc4497c134066e6733f372238, 빌드 8bf95cbd38d1. 앱 복사 후 BLENDER_BIN에 실행 파일을 지정한다.
- KTX2 대조에만 [KTX-Software 4.4.2](https://github.com/KhronosGroup/KTX-Software/releases/tag/v4.4.2)의 Darwin-arm64.pkg가 필요하다. SHA-256 500bd8f9d63358c3f3a0d83b724c8574436a72c37dc0e4bad90ec1ca38032c3c. 설치본의 bin을 PATH에 둔다. 로컬 검토에서는 pkgutil --expand-full로 풀어 Payload/usr/local의 bin과 lib를 같은 루트로 모았다.

기존 배포본의 재현 기준은 위 4.5.9 LTS다. 2026-12-26 작업 재개 시 macOS의 전역 앱은 5.3.1(6dba84d904e6)이었다. 이 버전에서 실행 경로와 내장 Python 3.13.13을 확인했으며 4.5.9와 같은 GLB를 생성하는지는 확인하지 않았다. 실행 파일을 바꿀 때는 버전을 대조하고 별도 출력에서 검증한 뒤 배포본을 갱신한다.

```sh
if [ -z "${BLENDER_BIN:-}" ]
then
  BLENDER_BIN=$(command -v blender || printf '%s' /Applications/Blender.app/Contents/MacOS/Blender)
fi
export BLENDER_BIN
"$BLENDER_BIN" --version
pnpm install --frozen-lockfile
pnpm exec gltf-transform --version
ktx --version
work=.playtest/slab
mkdir -p "$work"
"$BLENDER_BIN" --background --factory-startup --python-exit-code 1 --python tools/art/slab.py -- "$work"
"$BLENDER_BIN" --background --factory-startup --python-exit-code 1 --python tools/art/roundtrip.py -- "$work/slab.glb"
pnpm exec gltf-transform inspect "$work/slab.glb"
pnpm exec gltf-transform meshopt "$work/slab.glb" "$work/meshopt.glb"
pnpm exec gltf-transform uastc "$work/slab.glb" "$work/ktx2.glb" --jobs 1
pnpm exec tsx tools/art/inspect.ts "$work"/*.glb
pnpm exec tsx tools/art/verify.ts
```

편집용 slab.blend와 네 방향 PNG는 작업 폴더에만 둔다. 내장 이미지 외부 참조와 재질은 inspect.ts가, 다시 연 메시의 축·크기·상면 법선·UV는 roundtrip.py가 검사한다. verify.ts는 별도 로컬 빌드를 만들어 가로세로 10cm 눈금을 덧씌운다. Three.js 동봉 Meshopt와 Basis 변환기는 이 비교 빌드에서만 사용한다. 세 형식, 404, 잘못된 바이너리, 정상 재진입에서 기본 바닥과 조작 복귀를 검사한다.

## 도면에서 메시까지

별도 제작자가 사례와 같은 예산으로 A와 B를 각각 설계했다. 독립 검토 순서는 B, 기존, A였다. 기존 방사형 바닥은 이동 폭이 넓게 읽히지만 모서리 기준이 없었다. B는 먼 모서리와 얕은 균열의 의미가 모호했고 A는 이중 외곽의 분리가 뚜렷했다. 설계도와 게임 화면의 형식이 달라 이 단계에서는 채택을 보류했다.

A는 128² 색 맵과 직접 깎은 외곽을 쓴다. 1차의 굵은 지그재그가 떠 보여 2차는 가장자리에서 시작하는 침식선으로 바꿨다. B는 256² 색·AO와 접공간 노멀을 쓴다. 1차에서 균열 밖까지 기울어지던 법선을 2차에서 높이 중앙차분으로 수정했다. 재입력 검사에서 A의 면 방향 불일치 32개와 측면 UV 면적 0인 삼각형(A 32, B 16)을 찾았다. 옆면의 정점 순서와 수직 투영을 고친 뒤 양쪽 모두 재검사했다. 법선 길이만으로는 뒤집힌 면을 잡을 수 없어 정점 용접 후 연결 방향과 부호 있는 체적까지 검사한다.

[정면·측면·후면·사선. 위는 깎은 모서리, 아래는 노멀 음각](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/screenshots/g03-angles.jpg)

| 후보 | 삼각형 | 원본 B | Meshopt B | UASTC B | 내장 맵 |
|---|---:|---:|---:|---:|---|
| A | 96 | 29,384 | 26,604 | 24,400 | 색 1 |
| B | 44 | 44,248 | 43,364 | 61,056 | 색 1, 법선 1 |

둘 다 1×0.08×1m, 윗면 원점, 금속도 0, 단일 재질, 본·클립 없음. 이 한 장에는 Meshopt 디코더 약 32KiB나 Basis JS·WASM 약 576KiB가 절감량보다 크다. 이는 압축 전 로컬 파일 크기이며 실제 네트워크 전송량과 다르다.

## 훈련장 검증

첫 위치는 [안쪽 이중 고리를 가려](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/screenshots/g03-overlap.jpg) 두 안 모두 탈락했다. 고리 중앙 (0, 0.018, 0)으로 옮겨 같은 각도와 입력으로 다시 비교했다. 아래 순서는 B, 기존, A다. 이동 입력의 첫 단계를 1틱과 35틱으로 나눠 첫 화면을 잡았다. 37틱은 좌우각 0.28, 상하각 0.43으로 몸이 일부 가린다. 108·221·222틱은 [혼합 탄막 입력](../../tools/play/scenarios/saber-barrage.json)이다. 222의 사선은 검이다. 배경 소품에 흡수·회피 판정은 없다.

[1틱 중앙 고리 확대](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/screenshots/g03-corners.jpg)
[108틱 여섯 발과 검](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/screenshots/g03-barrage.jpg)

Chrome 159.0.8154.113, M3 Max, 1080p DPR 1, 창 모드. [기준선](baseline.md)의 장면별 한도 안에서 혼합 탄막 전체 232틱을 R 입력 한 틱 뒤 세 차례씩 재생했다. 세 버전에서 25ms 초과 0, 119.95fps 이상, 체력 100 유지. 별도 720p 고정 틱 재생의 이동·탄막 상태와 이벤트도 일치했다.

| 후보 | p95 ms | 최대 드로콜 | 텍스처 | 준비 시간 ms |
|---|---|---:|---:|---|
| 기존 | 10.1 / 10.3 / 10.3 | 45 | 19 | 506 / 285 / 298 |
| A | 10.0 / 10.2 / 10.1 | 46 | 20 | 534 / 282 / 282 |
| B | 10.2 / 10.2 / 10.3 | 46 | 21 | 543 / 283 / 285 |

[비교 빌드의 원본, Meshopt, KTX2, 404, 손상, 복귀](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/screenshots/g03-proof.jpg)

압축 대조용 눈금이 켜진 A를 같은 창 모드로 한 번씩 추가 확인했다. 원본·Meshopt·KTX2 순으로 준비 시간 769·536·602ms, p95 10.3·10.1·10.2ms, 모두 47회 호출과 텍스처 20개였다. 캐시·첫 컴파일 영향을 분리하지 않아 순위 근거로 쓰지 않았다. 창 모드에서 포인터 잠금 요청이 거부되어 verify.ts의 조작·누락·복귀는 헤드리스 Chrome에서 확인했다. 크기를 다시 검사한 GLB와 임시 배포 빌드에 복사한 GLB를 직접 비교했다. 일반 배포에는 비압축 파일 한 개만 둔다.

독립 심사자가 먼저 섞인 화면을 본 뒤 기술 비용을 열었다. 완성·일관·가독·독창·비용·유지·재사용 순으로 기존 8/15/7/2/10/10/0(52), A 23/15/19/8/9/9/9(92), B 22/15/15/7/8/8/8(83)을 받았다. 첫 진입에서 A의 상면과 깎인 모서리가 가장 분명했다. B의 노멀은 근경 소품에 적합하지만 이 거리에서는 추가 맵이 시각적 우위로 이어지지 않았다. A를 시드 2026으로 다시 생성해 public/assets/slab.glb와 바이트 일치, 이동·탄막 초기화 전후 이벤트 일치와 일반 빌드의 크레딧을 확인했다. 훈련장에만 불러오므로 필드에는 새 오브젝트가 없다.
