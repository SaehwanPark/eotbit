---
name: eotbit-play
description: 엇빛의 플레이 가능한 변경을 Playwright와 MCP로 조작해 화면과 이벤트를 비교할 때 사용한다.
---

# 조작으로 결과 확인하기

> **현행 애셋** · [장면별 검사 절차](../../../docs/contributing/current-assets.md)를 먼저 확인한다. 실전·재생·검수는 [같은 파일 목록](../../../src/shell/visuals/sceneFiles.json)과 게임 렌더러를 쓴다. 애셋 변경 시 `pnpm run test:models`로 장면 ID·해시·실제 화면을 확인한다. 누락·이전 파일·대체 모델은 실패다. 성능 조사 재개 시에만 `pnpm run profile`이 기본 실전이다. `profile:diagnostic`과 부분·헤드리스 검사는 성능 합격 근거로 쓰지 않는다.

> **현재 작업 · 2026-12-29** · [옆걸음과 막기](../../../docs/graphics/step-study.md)의 대표 비교를 통과했다. [M4 지상 이동과 전환](../../../docs/graphics/motion-reference.md#m4-대표-경로-승인)은 대표 경로에 한해 구현과 검수를 마쳤다. 미술 검수는 1280×720 DPR 1 High 한 설정에서 음소거하며 성능 수치는 비차단이다. #381·#397은 미완료 보류다. Windows 추가 요청·실험과 P2·P3는 진행하지 않는다.

> [전 장 공통](../../../docs/graphics/absolute-rebuild.md#조작과-동작의-우선순위) · 초기 원화와 그 파생 도판은 디자인과 분위기에만 쓴다. 자세·검 방향·동작·애니메이션은 원화를 참조하지 않고 최신 사용자 지시, 인체의 자연스러움과 실제 플레이로 판단한다.

미술 작업에서는 [R1–R8](../../../docs/graphics/absolute-rebuild.md): 시트와 정적 Blender 파츠/조합 단계는 직접 원화 대조를 먼저 적용하고 전체 게임 검사를 강요하지 않는다. 동작/통합 단계에서 단일 기준 해상도로 변경 장면만 확인한다. 기능이 통과했어도 미감의 절대 인수는 별도이며 AI의 합격은 사람 선호/작품 우열이 아니다.

저장소 루트에서 `pnpm install --frozen-lockfile`로 준비한다. [표준 플레이](../../../docs/contributing/engineering.md#표준-플레이)는 Playwright의 창 없는 Chromium을 사용한다. 일반 미술의 720p 좌표 검사는 `EOTBIT_HEIGHT=720`으로 지정한다. 성능 실전과 기본 MCP·재생은 1920×1080 DPR 1 High다. 기존 셸을 사용하려면 실행 파일의 절대 경로를 `EOTBIT_CHROMIUM`에 지정한다. 설치된 Chrome은 꼭 필요한 마지막 품질 점검에서만 허용한다. 포커스를 옮기지 않는다.

1. 확인할 행동과 예상 결과를 정한다. 변경한 장면만 한 번 확인한다. 첫 연결에는 `pnpm run play`로 [바람마루 난이도 선택과 53틱 이동](../../../tools/play/scenarios/sprint-pivot.json)을 확인한다. 별도 훈련장용 [이동 시나리오](../../../tools/play/scenarios/movement.json)는 시드 0에서 W를 36틱 누른 뒤 놓고 마우스를 움직인다. 37틱의 위치는 (0, 2)이고 이동 시작·정지 이벤트는 1틱과 37틱이다.
2. 출력된 `.playtest/run-…/`의 PNG를 열어 시점과 자세를 본다. `record.json`의 상태와 이벤트로 판정을 확인한다. 같은 구간의 화면과 상태가 어긋나면 최초로 달라지는 틱을 좁힌다.
3. 다른 행동은 시나리오를 복사해 `input`, `ticks`, 부분 상태 `expect`, 캡처 여부 `capture`를 정하고 `pnpm run play 파일경로`로 실행한다. 한 단계의 입력을 모두 보낸 뒤 지정한 틱만큼 진행한다. 키·버튼은 해제할 때까지 유지된다. 해방 검증은 [유도탄 예시](../../../tools/play/scenarios/homing.json)처럼 `"setup": "parry"`를 지정하면 [공통 입력](../../../tools/play/scenarios/setup/parry.json)으로 411틱까지 게이지를 채운다. 기록에는 준비 입력까지 저장된다.
4. 직접 관찰하며 조작하려면 저장소 루트에서 `pnpm run --silent mcp`를 stdio 서버로 연결한다. `game_start`로 시드를 정하고 `game_input` → `game_step` → `game_capture`와 `game_observe`를 반복한다. [도구 입력](../../../tools/play/protocol.ts)을 따른다. 기본은 바람마루이며 훈련장은 `mode`를 `training`으로 명시한다. [메아리 회수](../../../tools/play/scenarios/shrine-echo.json)처럼 단계에 `"reload": true`를 두거나 `game_reload`를 실행하면 저장을 유지한 채 새로고침한다. `game_reset`으로 새 컨텍스트를 만들고 끝나면 `game_stop`으로 닫는다. 별도 개발 서버는 필요 없다.

두 보스가 포함된 [완주 예시](../../../tools/play/scenarios/eclipse.json)는 `"expedition": "eclipse"`로 [바람마루 입력](../../../tools/play/expedition/checkpoints.ts)을 만든 뒤 후속 단계를 이어 붙인다. 호출 사이에 초기화하지 않는다. 새로고침 뒤에는 틱 번호가 0으로 돌아가므로 저장 복원 전후의 캡처를 구별한다.

`pnpm run play journey`로 두 곁길과 비석 강화, 두 보스까지 재생한다. `pnpm run play main-route`는 곁길을 건너뛴다. 경로 이름에 `-skip`을 붙이면 통로 적만, `-rush`를 붙이면 전투장 일반 적까지 지나친다. 사망 후 회수와 재도전은 `monolith-fall.json`과 `eclipse-fall.json`으로 확인한다. 첫 실행 시 [입력표](../../../tools/play/expedition/journey.ts)를 생성한다. 초기화 계약을 변경했을 때만 `--check-reset`을 붙여 초기화 전후를 비교한다. 500단계가 넘는 경로에서 기대값과 캡처가 없는 중간 단계는 `game_step`의 `brief` 옵션으로 틱 번호만 기록한다. 다음 확인 지점에서 그동안 쌓인 이벤트를 모두 확인한다. 전후 비교에는 생성된 `record.json`을 재사용한다.

일반 미술 검증은 정상 동작과 목표 화면·음향을 확인하면 종료한다. 이미 통과한 장면은 다시 재생하지 않는다. 성능 지표로 채점하거나 다른 설정을 추가 측정하지 않는다. 실패는 [eotbit-replay](../eotbit-replay/SKILL.md)로 재생한다. 헤드리스 결과로 실제 렌더링 성능이나 사람의 체감을 추정하지 않는다.
