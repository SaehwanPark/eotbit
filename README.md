# 엇빛 (Eotbit)

> **Three.js + TypeScript 기반 3D 탄막 액션 소울라이크 RPG**  
> 소울라이크의 묵직한 광선검 근접전·성장에 *이카루가*의 흑백 속성 전환과 탄막 흡수 리듬을 결합한 웹 3D 액션 게임입니다.

**구현 중입니다.** 흑백 전환·방어·기본 해방과 처치 콤보의 규칙을 화면 없이 실행할 수 있습니다. 첫 플레이 목표는 1스테이지 ‘바람의 고원’에서 15~20분 안에 필드와 두 보스를 돌파하는 경험입니다.

## 핵심 특징

- **흑·백 속성 전환 (`Shift`):** 광선검과 적의 투사체·빔은 흑/백 두 속성으로 나뉩니다. 같은 색은 가드(`RMB`)로 흡수해 에너지를 모으고, 반대 색에는 높은 배율의 피해를 입힙니다.
- **3층 방어 & 리듬 전환:** 일반 흡수, 퍼펙트 흡수(360° 오라), 색상 무관 돌격 패링, 공격 직후 후딜을 캔슬하는 리듬 전환으로 공방의 호흡을 잇습니다.
- **이원화된 에너지 해방 (`E` / `F`):** 게이지 100% 시 **원거리 표적 색 우선 유도탄(`E`)** 또는 **근접 슈퍼아머 초강력 슬래쉬(`F`)** 중 상황에 맞게 선택합니다.
- **3콤보 성장 루프:** 같은 색 적을 3연속 처치할 때마다 경험치(공명치) 보너스와 회복 장치 충전을 얻으며, 3배수 불변 스쿼드 스포너로 처치 순서를 설계할 기회를 제공합니다.
- **시드 고정 절차적 야외 필드:** 5개 야외 스테이지의 지형과 적 배치는 스테이지 클리어 전까지 시드가 고정되어 소울라이크 특유의 학습과 잔향 회수를 유지합니다.

## 프로젝트 구조

타입 안전성과 웹 60fps 탄막 성능을 동시에 확보하기 위해 단방향 3계층 구조를 따릅니다.

```text
src/
├── domain/      # Pure ADT & 순수 함수 (Three.js/DOM 의존 금지, Vitest 단위 테스트)
├── simulation/  # 60Hz 고정 타임스텝, 160ms 입력 버퍼, SoA(Float32Array) Zero-GC 풀링
├── shell/       # Three.js 렌더링, InstancedMesh, Selective Bloom, 오디오, HUD
└── app/         # Composition Root
```

## 개발 및 검증 환경

Node.js 22.13 이상(22·24·26 계열)과 npm을 사용합니다. Node.js 26.15.1, npm 12.2.3에서 아래 명령을 확인했습니다.

```sh
npm ci
npm test       # WebGL 없이 전투·성장·시드 계약 실행
npm run check  # 포맷 검사, 린트, 테스트, 타입 검사, Vite 빌드
```

현재 `npm run build`는 도메인 모듈을 `dist/domain.js`로 만듭니다. 브라우저 플레이는 [고정 틱 장면과 AI 테스트 환경](https://github.com/SaehwanPark/eotbit/issues/2)에서 연결합니다. 전체 구현 순서와 검증 기준은 [로드맵의 이슈 목록](docs/03_roadmap-and-implementation-notes.md#구현-이슈)에서 확인할 수 있습니다.

현재 개발 대상은 Chrome과 Chromium입니다. 다른 브라우저 테스트는 생략합니다. 검증은 로컬에서 진행하고 GitHub CI는 [개발 원칙](docs/contributing/engineering.md#검증-범위와-github-크레딧)에 따라 꼭 필요한 경우에만 사용합니다.

[로드맵](docs/03_roadmap-and-implementation-notes.md#ai-테스트-플레이-도입-순서)에 따라 1주차에 MCP와 헤드리스 브라우저를 연결하고 이후 테스트 플레이 스킬을 추가할 예정입니다. 기능 검증은 AI 플레이를 우선하며, 사람의 플레이 피드백은 GitHub 이슈로 비동기 반영합니다.

## 기술 스택

- **Core:** TypeScript (`strict`), Vite, Three.js
- **Visual / World:** `postprocessing` (Selective Bloom), `simplex-noise`
- **Test / Util:** Vitest, ESLint, Zod, Howler.js

## 설계 문서

플레이 규칙과 수치는 GDD, 구현 경계는 기술 아키텍처, 작업 순서와 검증 목표는 로드맵을 기준으로 합니다. 벤치마크의 수치 제안은 플레이테스트 출발점입니다.

- [01. 프로젝트 제안서 및 GDD](docs/01_project-proposal-gdd.md)
- [02. 기술 아키텍처 및 ADT 모델링](docs/02_technical-architecture.md)
- [03. 개발 로드맵 및 구현 특이점](docs/03_roadmap-and-implementation-notes.md)
- [04. 참고 게임 벤치마크 분석](docs/04_reference-games-benchmark.md)
- [05. 바람의 고원 비주얼 가이드와 컨셉아트 3장](docs/05_visual-guide.md)

## 그래픽과 사운드

[애셋 도입 가이드](.agents/skills/eotbit-assets/SKILL.md)에 따라 무료 자료와 직접 제작한 리소스를 함께 활용합니다. 외부 자료의 출처와 변경 사항은 [크레딧](CREDITS.md)에 기록합니다.
