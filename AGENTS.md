# 엇빛 작업 안내

동색 탄을 가드로 흡수하고 반대 색으로 반격한다. 검을 바꿔도 처치 콤보는 유지된다.
첫 목표는 바람의 고원에서 이 선택을 두 보스까지 이어 가는 것이다.

- 규칙은 [GDD](docs/01_project-proposal-gdd.md), 계층은 [아키텍처](docs/02_technical-architecture.md), 범위는 [로드맵](docs/03_roadmap-and-implementation-notes.md)에서 필요한 절만 읽는다.
- 구현 전 [개발 원칙](docs/contributing/engineering.md)을 따른다. 코드와 런타임이 모두 그대로면 테스트·CI를 돌리지 않고 버전도 유지한다.
- 브라우저 개발·검증은 Chrome 또는 Chromium만 대상으로 한다. 다른 브라우저 테스트는 생략한다. GitHub CI는 기본적으로 실행하지 않고 [필수 조건](docs/contributing/engineering.md#검증-범위와-github-크레딧)을 충족할 때만 최소한으로 쓴다.
- 기능 검증은 환경 구축 후 로컬 AI 테스트 플레이를 우선한다. 별도 요청이 없으면 사람의 확인·플레이를 기다리지 않고 자율 진행하며 피드백은 GitHub 이슈로 비동기 처리한다.
- 로컬 플레이는 [eotbit-play](.agents/skills/eotbit-play/SKILL.md), 실패 기록 재생과 수정 전후 비교는 [eotbit-replay](.agents/skills/eotbit-replay/SKILL.md)를 따른다.
- 수직 슬라이스·GitHub 이슈는 [eotbit-slice](.agents/skills/eotbit-slice/SKILL.md)로 시작한다.
- 판정·밸런스는 [eotbit-combat](.agents/skills/eotbit-combat/SKILL.md), 필드·복원은 [eotbit-world](.agents/skills/eotbit-world/SKILL.md), HUD·카메라·전조는 [eotbit-readability](.agents/skills/eotbit-readability/SKILL.md)를 참고한다.
- 배경·캐릭터·전투 화면 작업 전 [비주얼 가이드](docs/05_visual-guide.md)에서 해당 장면의 컨셉아트를 확인한다.
- 그래픽·사운드는 [eotbit-assets](.agents/skills/eotbit-assets/SKILL.md)에 따라 CC0·CC BY 등 무료 애셋을 적극 활용한다. 직접 제작·합성과 라이선스가 허용하는 수정도 가능하다.
