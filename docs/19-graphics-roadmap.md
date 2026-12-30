# 엇빛 그래픽 품질 개선 로드맵 (G01–G22 이력)

> [현행 로드맵](03_roadmap-and-implementation-notes.md#현행-작업과-미해결-항목)에 미해결 조건과 판정 근거를 기록한다. GitHub 이슈·PR은 새로 열지 않는다. 런타임은 로컬 후보의 정확한 SHA와 증거를 Dot이 독립 검수하고 승인한 뒤에만 main에 직접 fast-forward한다. 검토 중 main은 직전 플레이 가능본을 유지한다. 전체 목표 미달만으로 일괄 보류하지 않는다. 분리해 시연할 수 있고 자체 최소 기능·시각 회귀 검증과 Dot 독립 승인을 통과한 성과는 반드시 부분 병합한다. 분리 불가·위해·미검증 등 구체적인 보류 사유와 병합 SHA·성공 범위·잔여 조건은 로드맵과 해당 기존 PR·이슈 타래 양쪽에 남긴다.

> **현재 작업 · 2026-12-29** · [옆걸음과 막기](graphics/step-study.md)의 대표 비교를 통과했다. [M4 지상 이동과 전환](graphics/motion-reference.md#m4-대표-경로-승인)은 대표 경로에 한해 구현과 검수를 마쳤다. 미술 검수는 1280×720 DPR 1 High 한 설정에서 음소거하며 성능 수치는 비차단이다. #381·#397은 미완료 보류다. Windows 추가 요청·실험과 P2·P3는 진행하지 않는다.

> [직접 플레이 후속 이력](graphics/absolute-rebuild.md#조작과-동작의-우선순위)이 아래 이력보다 우선한다. 엇빛 전 장과 모든 캐릭터에 적용한다. 초기 컨셉아트는 디자인·재질·색감·세계관·공간과 분위기에만 쓴다. 자세·파지·검 방향·동작·애니메이션의 참조나 인수 기준으로 절대 쓰지 않는다. 시트에 옮긴 포즈도 같다. 최신 사용자 명시 피드백, 인체의 자연스러운 하중과 관절 운동, 장르에 맞는 실제 플레이가 기준이다.

> **R1–R8 미술 계획** · [절대 미감 리빌드](graphics/absolute-rebuild.md), [총괄 #303](https://github.com/SaehwanPark/eotbit/issues/303)로 대체한다. 아래 G01–22 및 과거 미시 감사·시안 선택은 이력과 보존할 기능 계약이다. 원화에 합격한 대표 검사·선돌지기·장면이 실제 통합되기 전 일곱 장 확대와 반복 비교는 중단한다.

과거 G01–G22의 목표는 바람마루의 혼합 탄막 한 컷에서 검사·젖은 유적·적의 재질을 구별하고, 움직이는 동안에도 흡수할 탄과 다음 돌격을 놓치지 않는 것이다. 이 기준을 일곱 장의 실제 플레이와 배포 빌드까지 확장한다. Three.js와 기존 60Hz 판정·입력·저장 계약을 유지한다.

**과거 시작점** · [G01](https://github.com/SaehwanPark/eotbit/issues/169)에서 사례와 현행 증거를 먼저 모은다. G02 화면 기준과 G03 제작 환경을 병행할 수 있다. 두 결과로 G04 미술 방향을 정한다. G05 뒤 환경·드론·검사 작업을 나누고 G16에서 함께 검토한다. 통과한 공통 자산과 규칙으로 G17~G22를 독립 진행한다. 아래 링크는 당시 판정 기록이다.

## 리디자인과 구현 전 조사

> 과거 단계의 절차로 보존함. 현행은 [절대 리빌드 기준](graphics/absolute-rebuild.md)과 [선택적 대안 비교](../.agents/skills/eotbit-competition/SKILL.md)만 적용한다.

매 슬라이스에서 [비주얼 가이드](05_visual-guide.md), [벤치마크](04_reference-games-benchmark.md), [빛칼 검증](18-saber-validation.md)을 확인한다. 아래는 조사 출발점이다. 실제로 열어 본 장면만 근거로 사용한다.

| 질문 | 찾아볼 사례 | 엇빛에서 비교할 자료 |
|---|---|---|
| 표적이 다가와도 탄의 앞부분과 빈틈이 보이는가 | [Furi](https://store.steampowered.com/app/423230/Furi/)와 [Returnal](https://blog.playstation.com/2020/12/10/returnal-launches-on-ps5-march-19-2021/)의 실제 전투 영상 | [혼합 탄막 목표](concept-art/mixed-barrage.jpeg), [질주 기록](screenshots/saber-stride.jpg), [빔과 돌격](screenshots/saber-mono-warning.jpg) |
| 바닥·식생·원경이 진행 방향을 돕는가 | [Kena](https://store.steampowered.com/app/1954200/kena_bridge_of_spirits/)의 이동 장면, [암반](https://polyhaven.com/a/boulder_01)과 [식생](https://polyhaven.com/a/grass_medium_02)의 실제 표면 | [절벽](screenshots/saber-cliff.jpg), [질주 목표](concept-art/saber-sprint.jpeg), 새 시드의 진입로 |
| 장갑·망토가 제동과 다음 동작을 드러내는가 | 실제 검술·의복 동작과 후방 카메라 게임의 준비·접촉·회복 구간 | [지상 3격](concept-art/saber-keys.jpeg), [양손 파지](17-saber.md), [그늘바람](screenshots/saber-knight-shards.jpg) |

- 사례마다 원본 URL·제작자·확인일·타임코드 또는 이미지 위치·보이는 사실·추론·엇빛에 적용하지 않을 점을 기록한다. 공개 자료가 부족하면 다른 1차 자료로 바꾼다. 참고 권리와 게임에 포함할 권리를 따로 확인한다.
- 엇빛은 커밋·시드·입력 기록·저장 회차·틱·시점·해상도·이벤트를 남긴다. 정지 화면에 더해 전조 전·판정 순간·직후와 연속 동작을 확보한다. 과거 캡처의 틱을 새 빌드에서 확인한다.
- 조사 결과로 **서로 다른 두 가설과 실패 조건**을 쓴다. 이슈의 예시는 가설 후보이다. 구현 전에는 기술 사례와 실제 제약을 다시 확인하고 유효한 근거는 재사용한다. 조사 자료가 사라져도 재현되도록 저장소에는 허용된 대표 자료·입력과 관찰 요약을, 대량 원본은 로컬에 둔다.

## 설치와 왕복 확인

> 과거 G03의 절차이다. 현행은 [Blender 제작](contributing/engineering.md#blender-제작)을 따른다. 아래 명령을 재실행하거나 도구를 신규 설치하라는 뜻이 아니다.

G01~G03에서 수행할 절차다. 새 도구는 G03에서 호환 버전을 확인해 정확한 패치 버전·플랫폼·설치 출처와 잠금 파일을 기록한다. 프로젝트의 기존 명령과 새로 만들 제작 스크립트를 구분한다.

1. [package.json](../package.json)의 Node 범위와 packageManager를 따른다. Node 24와 명시된 pnpm을 준비하고 저장소 루트에서 필요할 때만 [Playwright](../.agents/skills/eotbit-play/SKILL.md)의 창 없는 Chromium으로 기본 입력을 확인한다. 기존 셸은 `EOTBIT_CHROMIUM`에 절대 경로로 지정할 수 있다.

   ```sh
   node --version
   pnpm --version
   pnpm install --frozen-lockfile
   pnpm run play
   ```

2. 작업 환경은 전역 Blender를 우선한다. [기존 자산의 제작 핀](graphics/slab.md#도구와-재생성)은 4.5.9 LTS다. 전역 5.3.1은 동일 출력이 확인되지 않았으므로 기존 자산을 덮어쓰지 않는다. PATH에서 찾지 못하면 앱 번들 경로나 기존 `BLENDER_BIN`을 쓴다. [백그라운드 실행](https://docs.blender.org/manual/en/latest/advanced/command_line/arguments.html)과 내장 Python을 확인한다.

   ```sh
   export BLENDER_BIN="${BLENDER_BIN:-$(command -v blender || printf %s /Applications/Blender.app/Contents/MacOS/Blender)}"
   "$BLENDER_BIN" --version
   "$BLENDER_BIN" --background --factory-startup --python-exit-code 1 --python-expr 'import bpy; print(bpy.app.version_string, bpy.ops.export_scene.gltf.get_rna_type().name)'
   ```

3. G03에서 [glTF Transform CLI](https://gltf-transform.dev/cli)를 `pnpm add -D -E @gltf-transform/cli`로 고정하고 `pnpm exec gltf-transform --help`로 확인한다. KTX2를 시험할 때만 [KTX-Software](https://github.com/KhronosGroup/KTX-Software/releases)의 호환 배포본을 설치해 PATH와 `ktx --version`을 확인한다. Blender 내장 bpy를 우선 사용한다. 외부 Python 전처리가 필요해지면 [uv](https://docs.astral.sh/uv/getting-started/installation/)로 별도 환경을 잠근다. MCP·외부 GPU·유료 생성 서비스는 기본 경로에서 제외한다.
4. G03에서 `tools/art/`에 첫 생성·프리뷰·내보내기 스크립트를 작성한다. `art/`의 원본·레시피·시드와 로컬 중간 산출물을 분리한다. 위 Blender 명령의 `--python-expr` 대신 `--python`과 작성한 파일 경로를 넘긴다. [glTF 출력](https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html) 후 `pnpm exec gltf-transform inspect`에 출력 경로를 넘겨 메시·재질·텍스처를 확인한다. 배포용만 `public/assets/`에 둔다.
5. [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)로 1m 석판을 훈련장에 배치한다. 무압축 왕복부터 검증한 뒤 Meshopt와 KTX2를 각각 적용하고 디코더·트랜스코더 경로를 배포 빌드에서 확인한다. 기동 실패·누락 파일·재진입을 점검하고 외형과 동작을 대조한다. 새 환경에서 결과를 다시 만들 수 있어야 한다.

## 제작 기준

- [Blender 제작 스킬](../.agents/skills/eotbit-blender/SKILL.md)에 따라 자연물은 CC0·CC BY 원본의 메시 밀도와 수정 비용부터 확인한다. 유적 모듈은 직접 조형과 스캔 재질을 결합한다. 검사·드론·보스는 고유 실루엣과 가동부를 우선해 직접 제작한다. [출처와 크레딧](../CREDITS.md)에 원본부터 배포 파일까지 추적한다.
- 공통 석재·금속·천 재질, 가장자리 장식용 트림 시트, 이끼·균열 데칼을 재사용한다. 모서리와 실루엣은 메시, 작은 마모는 베이크로 비교한다. 근경·중경·원경에서 필요한 밀도를 달리하고 반복 소품은 인스턴싱과 거리별 단순화를 검토한다.
- Blender는 조형·UV·베이크·본·클립을 담당한다. Three.js 셸은 현재 파지·궤적·발사 위치와 동기화하고 절차적 자세, 바람, 전조, 동적 광원을 처리한다. 백색 구체·흑색 팔면체·황금 돌격 링을 보존한다.

## 평가와 종료

**현행 Pass Gate** · [R1–R8 절대 인수](graphics/absolute-rebuild.md#실제-인수와-기록)의 원화/일곱 미감 축, 파츠·조합·실게임 각 절대 요구를 먼저 적용한다. 상대적으로 나은 A/B·기술적 구현·테스트 통과만으로 합격하지 않는다. [내부 경쟁 스킬](../.agents/skills/eotbit-competition/SKILL.md)은 실패 원인 분리나 실제 대안이 필요한 경우만 사용한다. 둘 다 원화에 미달하면 둘 다 탈락. 파츠 미달·미확인은 앞 단계로 회귀하고 실제 통합을 통과하기 전 확대 금지.

- **일반 미술 필수 통과** · [표준 플레이](contributing/engineering.md#표준-플레이) 1280×720, DPR 1, 기본 화질 `high`에서 바꾼 기능의 정상 동작과 시각·음향 품질만 확인한다. 실행 불가·판정 오류·저장 손상 등은 해결하며 배포 권리도 지킨다.
- **비교** · 같은 입력과 시점에서 실루엣과 재질, 탄과 전조의 구별, 동작과 소리의 시점, 효과음이 겹칠 때의 명료함을 판단한다. 각 차이를 해당 장면과 이벤트에 연결한다. 상대 우위라도 절대 기준 미달/미확인이면 현행·시안에 합격을 부여하지 않고 원인 단계부터 재작업한다. 사용 가능한 기존 버전은 유지한다.
- **종료** · 통과 기록이 있으면 재사용한다. 통합으로 달라진 장면만 확인하고 끝낸다. 기기·렌더러·해상도·화질별 비교와 반복 측정을 중단한다.
- **기존 예산의 처리** · [G02](graphics/baseline.md)의 메모리·GC·FPS·p95·드로콜 등 수치는 진단 이력이다. 채점·차단·보류·재측정·되돌림에 쓰지 않는다. 수치 때문에 보류한 안도 같은 화면과 소리로 판단한다. 실제 성능 문제가 발생하면 별도 최적화로 다룬다.

## 수직 슬라이스

> 모두 과거 이슈 기록이다. 현행 [R1–R8](graphics/absolute-rebuild.md) 외의 예정 작업으로 읽지 않는다.

### 근거와 제작 환경

| 이슈 | 선행 | 확인할 변화 | 완료 증거 |
|---|---|---|---|
| [G01 · 근거 #169](https://github.com/SaehwanPark/eotbit/issues/169) | 없음 | 혼합 탄막과 빔 흡수의 비교 기준을 확보한다 | 외부 사례 두 건의 원본 위치·관찰과 현행 시드·틱·캡처·이벤트를 나란히 기록한다. 같은 입력을 다시 재생해 위험 시점을 찾을 수 있다. |
| [G02 · 기준선 #170](https://github.com/SaehwanPark/eotbit/issues/170) | G01 | 표준 플레이의 교전 화면과 이벤트를 기준으로 삼는다 | 같은 시점에 위험 요소가 구별되는지 기록한다. 과거 측정표는 진단 이력으로 보존한다. |
| [G03 · 제작 환경 #171](https://github.com/SaehwanPark/eotbit/issues/171) | G01 | Blender에서 만든 석판 한 장을 훈련장까지 왕복시킨다 | 버전 고정과 설치법을 남긴다. 깨끗한 출력 폴더에서 다시 만든 GLB를 Playwright로 훈련장에 띄워 1m 눈금·법선·재질·텍스처 경로와 누락 시 복구를 확인한다. |

### 공통 미술과 바람마루

| 이슈 | 선행 | 확인할 변화 | 완료 증거 |
|---|---|---|---|
| [G04 · 방향 #172](https://github.com/SaehwanPark/eotbit/issues/172) | G01 · G02 · G03 | 바람마루 전투 한 컷으로 일곱 장의 공통 미술 기준을 정한다 | 같은 구도에서 두 시안을 한 차례씩 발전시키고 간이 게임 장면으로 비교한다. 선택한 팔레트·재질·실루엣·발광의 허용 범위와 설원·갱도 반례를 비주얼 가이드에 남긴다. |
| [G05 · 조명 #173](https://github.com/SaehwanPark/eotbit/issues/173) | G04 | 역광과 그늘에서 검사와 흑백 탄의 윤곽을 살린다 | 능선과 그늘을 왕복해 망토·흑탄의 경계와 백탄 사이 틈을 확인한다. 빛 번짐이 전조를 가리지 않는지 본다. |
| [G06 · 환경 #174](https://github.com/SaehwanPark/eotbit/issues/174) | G05 | 바람마루 진입로에서 폐허와 다음 통로를 한눈에 읽게 한다 | 동일 경로를 두 시드에서 통과한다. 원경의 문, 근경 식생, 바람, 반복 무늬와 카메라 가림을 확인하고 충돌·동선 불변을 보인다. |
| [G07 · 환경 #175](https://github.com/SaehwanPark/eotbit/issues/175) | G05 | 젖은 석판 위에서 반사광과 실제 탄을 구분한다 | 훈련장과 바람마루에서 이동하는 백탄·흑탄·검의 반사를 비교한다. 돌격 링과 안전한 바닥이 구별된다. |
| [G08 · 적 #176](https://github.com/SaehwanPark/eotbit/issues/176) | G05 | 공명 드론의 코어와 발사 방향을 원거리에서도 읽게 한다 | 직접 제작한 두 외장을 다각도로 검토하고 흑백 드론 다수가 부유·조준·발사·파괴되는 화면을 비교한다. 발사점과 이벤트가 일치한다. |

### 플레이어와 동작

| 이슈 | 선행 | 확인할 변화 | 완료 증거 |
|---|---|---|---|
| [G09 · 검사 #177](https://github.com/SaehwanPark/eotbit/issues/177) | G05 | 달리는 검사의 투구와 갑옷을 후방 카메라에서 구별한다 | 모듈형 외장을 기존 자세에 연결한다. 후방·측면·근접 고정에서 금속·가죽·천과 검 끝이 구분되고 어깨와 손잡이가 관통하지 않는다. |
| [G10 · 동작 #178](https://github.com/SaehwanPark/eotbit/issues/178) | G09 | 질주에서 막기로 전환할 때 발과 망토의 관성을 맞춘다 | 오르막·절벽·정지·재출발에서 발 미끄러짐과 망토 관통을 비교한다. 막기 시작 틱에 양손과 검이 맞고 기존 위치가 유지된다. |
| [G11 · 동작 #179](https://github.com/SaehwanPark/eotbit/issues/179) | G10 | 지상 3격과 전환의 무게를 검 궤적에 맞춘다 | 1·2격 끝과 3격 준비, 빗나감·적중·취소에서 손목 간격과 검 끝을 추적한다. 판정·콤보·전환 가능 시점은 유지한다. |

### 보스전과 바람마루 통합

| 이슈 | 선행 | 확인할 변화 | 완료 증거 |
|---|---|---|---|
| [G12 · 보스 #180](https://github.com/SaehwanPark/eotbit/issues/180) | G07 · G08 | 선돌지기의 빔 발사점과 다음 돌격을 동시에 보인다 | 빔 흡수부터 돌격·쳐내기·경직까지 연속 비교한다. 코어와 검의 접촉점이 연결되고 황금 링이 파편에 묻히지 않는다. |
| [G13 · 보스 #181](https://github.com/SaehwanPark/eotbit/issues/181) | G08 · G11 | 그늘바람과 소환 드론을 근접 난전에서 분리한다 | 드론 셋 소환부터 흑검 3격·돌격·격파까지 추적한다. 기사 자세와 반대 속성 코어가 따로 보이고 경고와 적중 틱이 유지된다. |
| [G14 · 효과 #182](https://github.com/SaehwanPark/eotbit/issues/182) | G12 · G13 | 흡수에서 반격 해방까지 빛의 방향과 결과를 구분한다 | 동색 흡수·완벽 막기·쳐내기·흑백 참격·두 해방의 시작과 소멸을 비교한다. 빗나감에 적중광이 없고 최대 발광 중 다음 탄이 읽힌다. |
| [G15 · 화면 #183](https://github.com/SaehwanPark/eotbit/issues/183) | G14 | 전투 중 시선을 가리지 않고 자원과 표적을 읽게 한다 | 근접 고정·자유 시점·표적 전환에서 발밑, 기력, 전환 성공, 화면 밖 경고를 소리 없이 읽는다. 표준 화면에서 한글과 키 안내가 겹치지 않는다. |
| [G16 · 통합 #184](https://github.com/SaehwanPark/eotbit/issues/184) | G06 · G15 | 바람마루 첫 진입부터 두 보스 격파까지 출시 기준을 검증한다 | 주 경로와 곁길의 기존 기록으로 최초 기준선과 직전 채택본을 비교한다. 전조와 효과음, 저장 복원, 출처와 배포 크레딧을 확인한다. |

### 나머지 여섯 장과 출시 검토

| 이슈 | 선행 | 확인할 변화 | 완료 증거 |
|---|---|---|---|
| [G17 · 검은돌가 #185](https://github.com/SaehwanPark/eotbit/issues/185) | G16 | 젖은 해안에서 귀환탄의 반전 시점을 드러낸다 | 해안 진입부터 첫 반전과 회피까지 재생한다. 파도·반사와 탄이 구별되고 화살촉이 반전 전에 보인다. |
| [G18 · 붉은 협곡 #186](https://github.com/SaehwanPark/eotbit/issues/186) | G16 | 갱도 조명이 꺼져도 돌격과 균열을 구별한다 | 입구에서 갱도로 이동해 해방 직후 바닥 균열과 화면 밖 공격 방향, 돌격 링을 구별한다. 조명과 판정이 독립적이다. |
| [G19 · 눈먼 설원 #187](https://github.com/SaehwanPark/eotbit/issues/187) | G16 | 눈부신 뜰에서 백탄과 세 봉인을 구분한다 | 밝은 눈과 그늘에서 백탄을 추적하고 다른 순서로 세 봉인을 방문한다. 눈발 속에서도 봉인 형태와 복귀 길이 구별된다. |
| [G20 · 잠긴 왕도 #188](https://github.com/SaehwanPark/eotbit/issues/188) | G16 | 수면 위에서 침수 직전의 안전 경로를 찾게 한다 | 무음으로 침수와 고정석 저장을 통과한다. 금빛 지붕·반사에도 마름모, 직선 눈금과 돌격 고리가 구별된다. |
| [G21 · 하늘의 묘지 #189](https://github.com/SaehwanPark/eotbit/issues/189) | G16 | 구름 사이에서 다음 착지점과 추락 복귀로를 드러낸다 | 이동석 끝·공중 대시·하층 복귀를 연속 확인한다. 안개와 파편이 착지점을 가리지 않고 자유 시점이 유지된다. |
| [G22 · 엇빛의 틈 #190](https://github.com/SaehwanPark/eotbit/issues/190) | G16 | 쌍체전부터 일몰까지 표적과 지평선을 유지한다 | 세 조합의 공격체·방어막을 확인한다. 마지막 해방에서 초원과 첫밤으로 넘어갈 때 지평선·노출·전조가 안정적이다. |
| [G23 · 출시 검토 #191](https://github.com/SaehwanPark/eotbit/issues/191) | G17 · G18 · G19 · G20 · G21 · G22 | 일곱 장과 결투 재진입에서 최종 화면과 음향을 검토한다 | 배포 빌드로 전 장과 15개 결투 진입, 엔딩·새 회차를 확인한다. 전조와 동작, 효과음, 알려진 한계와 크레딧을 기록한다. |
