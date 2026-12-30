# 엇빛 작업 안내

> [현행 로드맵](docs/03_roadmap-and-implementation-notes.md#현행-작업과-미해결-항목)에 미해결 조건과 판정 근거를 기록한다. GitHub 이슈·PR은 새로 열지 않는다. 런타임은 로컬 후보의 정확한 SHA와 증거를 Dot이 독립 검수하고 승인한 뒤에만 main에 직접 fast-forward한다. 검토 중 main은 직전 플레이 가능본을 유지한다. 전체 목표 미달만으로 일괄 보류하지 않는다. 분리해 시연할 수 있고 자체 최소 기능·시각 회귀 검증과 Dot 독립 승인을 통과한 성과는 반드시 부분 병합한다. 분리 불가·위해·미검증 등 구체적인 보류 사유와 병합 SHA·성공 범위·잔여 조건은 로드맵과 해당 기존 PR·이슈 타래 양쪽에 남긴다.

모든 작업과 테스트에서 물리 스피커 출력을 음소거한다. 기존 음소거를 해제하지 않는다. 필요하면 테스트 전용 출력만 음소거하고 게임의 음향 처리와 사용자 기본 설정은 유지한다. 청취하지 않은 품질은 미확인으로 기록한다.

> **현재 작업 · 2026-12-30** · [옆걸음과 막기](docs/graphics/step-study.md)의 대표 비교를 통과했다. [M4 지상 이동과 전환](docs/graphics/motion-reference.md#m4-대표-경로-승인)은 대표 경로에 한해 구현과 검수를 마쳤다. [모션 참조 지침](docs/graphics/motion-reference.md)에 따라 실사·3D 포즈·해부학·연속 동작의 관찰, 자체 리그 주요 포즈 시트와 시간축 설계를 먼저 한다. [Booca 연속 동작 참고](docs/graphics/booca-motion-reference.md)는 인간형에만 선택 활용하고 외부 이식은 별도 검토한다. 공식 Kimodo·Llama는 초안 제작에만 쓴다. 선택적 손발·루트 제약, IK와 키프레임 편집 후 원속도로 무게·파지·접지·제동을 확인한다. 접촉 신호나 IK 오차만으로 승인하지 않는다. [개별 모션과 연결의 독립 게이트](docs/graphics/motion-reference.md#3-개별-동작과-동작-간-연계의-독립-품질-게이트)는 동등한 필수 조건이며 어느 한쪽 미달·미확인 시 채택하지 않는다. 미술 검수는 1280×720 DPR 1 High 한 설정에서 음소거하며 성능 수치는 비차단이다. 사용자 결정으로 모션·전환과 미감을 우선한다. M3 Max FHD 첫 교전 60 FPS 목표는 미달로 남긴다. 별도 재개 지시 전까지 P0–P3 신규 작업, Windows 요청·실험, FPS·메모리·다중 해상도 측정을 보류한다.

> **모든 플레이테스트** · [현행 장면과 검사 절차](docs/contributing/current-assets.md)를 따른다. 새 게임, 수동 검사, 스트레스 재생과 시각 검수는 게임의 [공통 파일](src/shell/visuals/sceneFiles.json)과 실제 렌더러를 사용한다. 파일 누락·버전 불일치·구형 대체 모델은 실패다. 정식 장별 애셋은 유지한다. `pnpm run test:models`로 로드한 ID, 바이트와 화면을 확인한다. 성능 조사 재개 시에만 `pnpm run profile`이 기본 실전이며 `profile:diagnostic`은 별도 진단이다.

동색 탄을 막기로 흡수하고 반대 색으로 반격한다. 검을 바꿔도 처치 콤보는 유지된다.
첫 목표는 바람마루에서 이 선택을 두 보스까지 이어 가는 것이다.

**자세와 동작의 최우선 규칙 · 2026-12-28** · 엇빛 전 장과 모든 캐릭터에 적용한다. 초기 컨셉아트는 디자인·재질·색감·세계관·공간과 분위기에만 쓴다. 자세·파지·검 방향·동작·애니메이션의 참조나 인수 기준으로 절대 쓰지 않는다. 시트에 옮긴 포즈도 같다. 최신 사용자 명시 피드백, 인체의 자연스러운 하중과 관절 운동, 장르에 맞는 실제 플레이가 기준이다. 과거 문서·이슈의 상충 지시는 모두 폐기한다. [횡이동·조준·낮은 검선](docs/graphics/absolute-rebuild.md#조작과-동작의-우선순위)을 먼저 읽는다.

**미술 제작·인수** · 사용자가 25차까지의 미감 접근을 기각했다. [원화 기준 신규 R1–R8](docs/graphics/absolute-rebuild.md), [총괄 #303](https://github.com/SaehwanPark/eotbit/issues/303)을 먼저 읽는다. 기존 검사 모델/메시/기하 생성 함수/모션을 새 제작 베이스로 사용하지 않는다. 디자인과 분위기를 위한 원본 여섯 도판과 이카루가 일곱 축·현대 AAA/상위 인디 소울라이크 기준이 정본. 실제 시트 → 각 파츠 Blender → 정적 조합 → 리깅/동작 → 대표 선돌지기·환경·효과 → 실제 게임 통합 순서. 미달/미확인은 해당 단계 회귀, R8 미합격 전 전체 장 확대 금지. 이전 PR·기능은 보존하되 상대 비교와 구현/CI는 미적 합격이 아니다. 사람 선호·시장성·작품 우월은 실제 확인 전 미판정. 기존 게임 규칙·UI 의미·음향을 유지한다.

**[R8 종합 인수 보류](docs/graphics/absolute-rebuild.md#r8-종합-인수-보류)** · #303과 [#311](https://github.com/SaehwanPark/eotbit/issues/311)은 필수 미달·미확인이 남는 동안 로드맵에서 미완료로 관리한다. 대표 구간 내부 기능·시청각 통과와 미적 절대 인수를 구분한다. W 5m/s는 양발이 뜨는 조깅이며 걷기 증거로 쓰지 않는다. 모션 검토 이후 #311을 재개하면 조깅부터 첫 베기 회수까지의 실제 하중을 먼저 확인한다.

**일반 미술 검증 원칙** · [표준 플레이](docs/contributing/engineering.md#표준-플레이) 한 가지(1280×720, DPR 1, 기본 화질 `high`)에서 화면과 소리의 품질을 우선한다. 변경에 필요한 최소 계약·스모크 확인과 시청각 확인이 끝나면 멈춘다. 실행 불가 등 정상 플레이를 막는 오류는 고친다. 메모리·GC·FPS·p95·드로콜 등 성능 수치는 채점·통과·보류·재측정·되돌림에 쓰지 않는다. 이 원칙이 이슈·로드맵·스킬의 기존 통과 조건보다 우선한다.

- 규칙은 [GDD](docs/01_project-proposal-gdd.md), 계층은 [아키텍처](docs/02_technical-architecture.md), 범위는 [로드맵](docs/03_roadmap-and-implementation-notes.md)에서 필요한 절만 읽는다.
- 현행 그래픽 인수는 위 R1–R8 문서만 따른다. 필요할 때만 [선택적 대안 비교](.agents/skills/eotbit-competition/SKILL.md)를 이용한다. 과거 감사·G01–G22 기록은 [자료 이력 색인](docs/history/README.md)에서 필요한 근거만 찾는다. [산출물 정리](docs/contributing/engineering.md#작업-산출물-정리)는 단계마다 진행한다.
- 구현 전 [개발 원칙](docs/contributing/engineering.md)을 따른다. 코드와 런타임이 모두 그대로면 테스트·CI를 돌리지 않고 버전도 유지한다.
- 브라우저 자동화 테스트는 Playwright로 한정한다. 변경된 순수 함수 계약은 필요한 최소 유닛 테스트로 확인한다. 일반 미술 검증에는 창 없는 Chromium을 쓰고, 설치된 Chrome은 꼭 필요한 마지막 품질 점검에만 사용한다. 사용자 포커스와 마우스를 빼앗지 않는다. GitHub CI는 기본적으로 실행하지 않고 [필수 조건](docs/contributing/engineering.md#검증-범위와-github-크레딧)을 충족할 때만 최소한으로 쓴다.
- 기능 검증은 환경 구축 후 로컬 AI 테스트 플레이를 우선한다. 별도 요청이 없으면 사람의 확인·플레이를 기다리지 않고 자율 진행하며 피드백은 로드맵에서 비동기 처리한다.
- 로컬 플레이는 [eotbit-play](.agents/skills/eotbit-play/SKILL.md), 실패 기록 재생과 수정 전후 비교는 [eotbit-replay](.agents/skills/eotbit-replay/SKILL.md)를 따른다.
- 수직 슬라이스는 [eotbit-slice](.agents/skills/eotbit-slice/SKILL.md)로 시작한다.
- 판정·밸런스는 [eotbit-combat](.agents/skills/eotbit-combat/SKILL.md), 필드·복원은 [eotbit-world](.agents/skills/eotbit-world/SKILL.md), HUD·카메라·전조는 [eotbit-readability](.agents/skills/eotbit-readability/SKILL.md)를 참고한다.
- 배경·캐릭터·전투 화면 작업 전 [비주얼 가이드](docs/05_visual-guide.md)에서 해당 장면의 디자인과 분위기를 확인한다.
- 그래픽·사운드는 [eotbit-assets](.agents/skills/eotbit-assets/SKILL.md)에 따라 CC0·CC BY 등 무료 애셋을 적극 활용한다. 직접 제작·합성과 라이선스가 허용하는 수정도 가능하다.
