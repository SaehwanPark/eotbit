---
name: eotbit-replay
description: 엇빛의 로컬 플레이 실패 기록을 같은 시드·입력으로 재생해 첫 차이를 찾고 수정 전후를 검증할 때 사용한다.
---

# 실패한 틱 재생하기

> **현행 애셋** · [장면별 검사 절차](../../../docs/contributing/current-assets.md)를 먼저 확인한다. 실전·재생·검수는 [같은 파일 목록](../../../src/shell/visuals/sceneFiles.json)과 게임 렌더러를 쓴다. 애셋 변경 시 `pnpm run test:models`로 장면 ID·해시·실제 화면을 확인한다. 누락·이전 파일·대체 모델은 실패다. 성능 조사 재개 시에만 `pnpm run profile`이 기본 실전이다. `profile:diagnostic`과 부분·헤드리스 검사는 성능 합격 근거로 쓰지 않는다.

> **현재 작업 · 2026-12-29** · [옆걸음과 막기](../../../docs/graphics/step-study.md)의 대표 비교를 통과했다. [M4 지상 이동과 전환](../../../docs/graphics/motion-reference.md#m4-대표-경로-승인)은 대표 경로에 한해 구현과 검수를 마쳤다. 미술 검수는 1280×720 DPR 1 High 한 설정에서 음소거하며 성능 수치는 비차단이다. #381·#397은 미완료 보류다. Windows 추가 요청·실험과 P2·P3는 진행하지 않는다.

1. 저장소 루트에서 `pnpm install --frozen-lockfile`로 준비한다. [표준 플레이](../eotbit-play/SKILL.md)의 창 없는 Playwright Chromium을 사용한다. 원본 실행 폴더의 `record.json`에서 `seed`, `steps`와 `samples`를 확인한다. 각 재생의 첫 표본은 틱 0이다. `reload` 단계는 기존 저장만 유지하고 틱을 다시 센다. 이후의 캡처 이름은 `load-회차-tick-틱.png`다.
2. `pnpm run play .playtest/run-…/record.json`에 실제 기록 경로를 넣는다. 새 MCP 세션에서 입력과 기대값을 재사용하고 새 폴더에 결과를 남긴다. 기록이 없으면 [이동 시나리오](../../../tools/play/scenarios/movement.json)를 바탕으로 최소 사례를 만든다.
3. `failure.txt`의 차이와 `failure.png`, 직전 캡처를 대조한다. 원본은 보관하고 복사본의 긴 단계를 나눠 중간에 `capture: true`를 둔다. 입력은 나눈 구간의 첫 단계에만 두고 원래 기대값은 마지막 단계에서 확인한다.
4. 수정 후 실패했던 구간만 한 번 재생해 첫 불일치 틱의 기대값, 화면과 이벤트를 비교한다. 초기화 관련 실패만 `--check-reset`으로 비교한다. 일반 기능 검증에서는 성능 수치 때문에 다시 재생하지 않는다. 수정으로 추가한 경계는 관련 단위 테스트나 [플레이 시나리오](../../../tools/play/scenarios/)에 남긴다.

플레이가 시작되기 전 오류는 기록과 캡처가 없을 수 있다. 실행 파일·패키지·로컬 서버 연결 오류를 먼저 복구한다.
