# 엇빛 (Eotbit)

> **현재 작업 · 2026-12-29** · [옆걸음과 막기](docs/graphics/step-study.md)의 대표 비교를 통과했다. [M4 지상 이동과 전환](docs/graphics/motion-reference.md#m4-대표-경로-승인)은 대표 경로에 한해 구현과 검수를 마쳤다. 미술 검수는 1280×720 DPR 1 High 한 설정에서 음소거하며 성능 수치는 비차단이다. #381·#397은 미완료 보류다. Windows 추가 요청·실험과 P2·P3는 진행하지 않는다.

> [횡이동과 사이드 대시](docs/graphics/return/strafe.md)에서 바라보는 방향을 유지합니다. [조작과 동작의 기준](docs/graphics/absolute-rebuild.md#조작과-동작의-우선순위)에 따라 초기 원화는 디자인과 분위기에만 쓰며 자세와 동작에는 참조하지 않습니다.

> **Three.js + TypeScript 기반 3D 탄막 액션 소울라이크 RPG**  
> 소울라이크의 묵직한 빛칼 근접전·성장에 *이카루가*의 흑백 속성 전환과 탄막 흡수 리듬을 결합한 웹 3D 액션 게임입니다.

**에피소드 1 「저물지 않는 해」**는 바람마루에서 엇빛의 틈까지 일곱 장을 잇습니다. 탄과 같은 색의 칼로 막으면 흡수하고, 적과 반대 색의 칼로 베면 약공격이 강해집니다. 검을 바꿔도 같은 색 적을 연달아 처치하면 콤보가 이어집니다.

바람마루 정상의 [그늘바람](docs/graphics/eclipse-armour.md)은 짙은 목깃 위에 겹견갑을 걸치고 있습니다. 검을 든 팔을 따라 어깨의 판이 기울고, 돌격을 쳐내면 등판 아래의 망토가 한쪽부터 굽어 내려옵니다.

`pnpm install --frozen-lockfile` 후 `pnpm run dev`로 시작합니다. 터미널에 표시된 주소를 Chrome이나 Chromium에서 열고 화면을 클릭하세요. 진행 상황은 같은 브라우저와 주소에 저장됩니다. [비석과 성장](#비석과-메아리) · [완주 후](#완주-후) · [일곱 장 플레이 기록](docs/13-episode-validation.md)

시작 화면과 타이틀 메뉴 오른쪽 위에서 **게임 버전 · 커밋 앞 8자리 · 브랜치**를 확인하세요. 특정 커밋을 직접 체크아웃했다면 **분리된 HEAD**가 표시됩니다. **로컬 변경 있음**이 붙으면 그 커밋에 아직 담지 않은 파일 변경도 있었습니다. Git 정보 없이 만든 배포본에는 **커밋 모름 · 출처 모름**이 표시됩니다. [기능 브랜치에서 빌드한 화면 예시](docs/graphics/return/build-title.png)

[로딩 막대](docs/graphics/return/loading.md)가 움직이는 동안은 게임 파일이나 첫 장면을 준비하고 있습니다. 숫자는 준비가 끝난 묶음 수입니다. 시작 오류가 나타나면 연결과 그래픽 설정을 확인한 뒤 **다시 시도**를 누르세요.

화면이 끊기면 주소 끝에 `?quality=low`를 붙이세요. 다른 옵션이 있다면 `&quality=low`를 추가하세요. 해상도와 그림자를 유지하고 빛 번짐과 FXAA를 끕니다. 훈련장을 오갈 때도 이어지며 주소에서 옵션을 빼면 기본 화질로 돌아옵니다. [조명 비교와 비용](docs/graphics/lighting.md)

새 게임에서 ↑↓로 [난이도](docs/14-difficulty.md)를 고르고 Enter로 확정합니다. 표준 패드의 방향 패드와 A·B로도 고르거나 취소할 수 있습니다. 비석에서는 E로 변경하고 Q로 취소합니다. 이번 회차에서 가장 낮았던 난이도로 완주를 기록합니다. 새 회차 확인 화면에서 ↑↓로 다시 고르세요. 결투 연습의 ←→는 연습에만 적용됩니다.

바람마루 첫 비석 앞에 서면 [오른팔꿈치를 허리 곁에 두고 검끝을 오른쪽 아래로 내립니다](docs/graphics/return/grip-rest.md). 오른손은 날 가까이, 왼손은 자루 끝을 잡습니다. 바람마루에서는 망토를 벗고 [겹견갑과 등판, 허리 양쪽의 짧은 갑옷](docs/graphics/return/armour.md)을 입습니다. 달릴 때 양쪽 판이 번갈아 열리고, 베기를 시작하면 앞발이 몸을 받친 뒤 두 손과 검이 따라옵니다. 둘째 칼을 거둘 때 뒷발을 벌리고, 셋째 칼은 앞무릎을 굽히며 내리칩니다. 쇠뿔은 두 뿔 사이, 드론은 날개 안쪽의 빛으로 다음 탄의 색을 알려 줍니다. [첫 백탄이 닿은 쪽](docs/graphics/return/shoulder.md)의 어깨와 검이 잠깐 밀립니다. 바로 막으면 앞발을 디디고 검을 세워 돌격을 받습니다.

[들머리 비석](docs/graphics/return/rest.png) 왼쪽에서 시작한 절벽이 [옛 돌담](docs/graphics/return/bank.png)까지 이어집니다. [백검병](docs/graphics/return/footing.md)이 오른발로 옆을 딛고 오른손의 검을 내리칩니다. [공명수](docs/graphics/return/ibex.md)는 뿔을 낮춰 돌진하고, 멈출 때 앞굽으로 버틴 뒤 몸을 일으킵니다. [옆 돌격을 막으면](docs/graphics/return/antler.md) 휜 뿔에 걸린 금빛이 방어막을 따라 움직입니다. 무너진 아치 옆을 지나면 안개 사이로 [둥근 돌단](docs/graphics/return/dais.md)이 보입니다. 문에 들어서면 [선돌지기의 두 윗판](docs/graphics/return/threshold.md)이 들렸다 맞물립니다. [아랫돌 두 끝과 젖은 단](docs/graphics/return/court.md) 사이로 그늘이 갈라집니다. [아래 발사구](docs/graphics/return/diverge.md)에서 흰 탄을 쏜 뒤 [양옆 부유석을 모으며](docs/graphics/return/summit.md) 위쪽 핵에서 빔을 조준합니다. [금빛 두 원](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/return/passage-circle.png)이 포개질 때 돌격을 쳐내면 [핵을 받친 두꺼운 돌](docs/graphics/return/cleft.md)이 돌아 기울고, 가늘게 깎인 조각이 뒤늦게 돌단 위에서 멎습니다.

[공명수의 어깨판과 앞다리](docs/graphics/r8/README.md#공명수의-어깨판과-앞다리) 조형은 부분 채택했습니다. 휜 판 아래로 앞다리가 접히는 모습이 보입니다. 흰 공명수가 두 앞굽을 높이 들었다가 내려찍으면 지면파가 퍼집니다.

[지면파 준비 디딤](docs/graphics/r8/README.md#공명수의-지면파-준비와-디딤)는 흰 공명수가 방향을 맞추며 뒷다리로 무게를 옮길 때 굽이 미끄러지던 구간을 다룹니다. 해당 준비 구간의 두 굽 지지점 개선만 독립 검수 후 부분 채택했습니다.

[착지와 첫걸음](docs/graphics/r8/README.md#공명수의-착지와-첫걸음)은 공명수가 지면파를 낸 뒤 어깨와 골반을 차례로 펴며, 해당 대표 경로의 회수 시차만 독립 검수 후 부분 채택했습니다.

[앞굽과 지면파](docs/graphics/r8/README.md#흰-공명수의-앞굽과-지면파)는 흰 공명수가 딛는 자리와 배 아래에서 시작하는 파동을 두 줄의 짧은 반사광으로 잇는 후보입니다. 독립 검수를 기다립니다.

[선돌지기와 넓어진 돌단 후보](docs/graphics/r8/README.md#선돌지기와-넓어진-돌단)에서는 갈라진 윗돌이 산마루 위로 솟고, 아래에는 낮은 돌단 두 줄이 더 둘러집니다. 돌단 위에서도 양옆으로 피할 수 있습니다. 금빛 두 원은 돌격 신호입니다.

[바람길의 백탄 흡수 후보](docs/graphics/motion-reference.md#m6-첫-백탄의-반사광-후보)에서는 막이 받은 빛이 검을 따라 손 쪽으로 걷힙니다. 첫 교전의 일반 흡수에 한해 독립 검수를 기다리고 있습니다.

[점프 베기 후 전방 회피 후보](docs/graphics/motion-reference.md#점프-베기-후-전방-회피-후보)에서는 착지 후 전진을 놓았을 때 앞서 나온 오른발로 몸을 받고, 이어서 회피하면 그 자리에서 밀어냅니다.

[그늘바람 쳐내기와 회수](docs/graphics/motion-reference.md#그늘바람-쳐내기와-회수)에서는 돌격을 쳐내는 순간 바깥으로 튕긴 검을 따라 기사가 몸을 숙입니다. 검사는 막기를 풀며 한 번 받은 무게를 덜어 냅니다.

[바람마루 정상의 그늘바람 조형 후보](docs/graphics/eclipse-summit.md)에서는 은빛 갑주와 세 드론의 외장, 석단과 절벽을 함께 바꿨습니다. 발사 직후의 흑탄이 잘 보이도록 날개를 뒤로 물리고 석판에 원형과 방사형 무늬를 넣었습니다. 재검수 전인 초안입니다.

[돌담에서 날아오는 탄과 검병의 칼](docs/graphics/return/rim.webm)을 함께 살피세요. 돌격을 막아도 등 뒤에서 온 탄에는 맞을 수 있습니다. [동색 빔은 막아서](docs/graphics/return/passage-ray.png) 검 앞에 붙잡거나 [옆으로 피하세요](docs/graphics/return/away.png). [새 게임부터 돌담 출구와 선돌지기까지의 플레이와 소리](docs/graphics/return/passage.webm)

W로 조깅하다 V를 길게 눌러 회피에 이어 질주하세요. [옆으로 이동하거나 대시할 때도](docs/graphics/return/low-stride.md) 검끝은 오른쪽 아래를 향합니다. W에서 S로 바꾸면 [정면을 보면서 뒤로 이동합니다](docs/graphics/return/strafe.md). 이동 중에도 바로 막거나 벨 수 있습니다.

달리다 멈춰 좌클릭하면 [망토 아래 발과 허리띠](docs/graphics/r4/README.md#무엇이-가려졌는가)가 돌아서며 첫 베기를 받칩니다. 검이 왼쪽에서 멈춘 뒤 좌클릭하면 올려베기로 이어집니다.

Space로 뛰고 공중에서 좌클릭하면 [어깨 밖에서 검을 내리칩니다](docs/graphics/r4/entry.webm). [검을 어깨로 거두며 바람 소리가 멎었다면](docs/graphics/r4/README.md#게임에서-확인한-동작) 발이 먼저 닿은 겁니다. 다음 점프에서 조금 더 일찍 좌클릭하세요. 첫 타격 직후 Shift로 색을 바꾸면 다음 탄에 대비할 수 있습니다. 내려치기를 시도했다면 착지하고 12틱이 지나야 막을 수 있습니다.

훈련장과 바람마루의 [공명 드론](docs/graphics/drone.md)은 가운데 발사구로 중앙탄의 색을 알려 줍니다. 훈련장에서 [흰 구 양옆에 검은 팔면체](docs/graphics/form11.md#날개-안쪽의-다섯-발)가 모이면 거리를 보세요. 너무 가까우면 흰칼로 가운데 백탄을 받아도 양옆 흑탄이 막기를 뚫습니다. 미리 거리를 벌리거나 회피하세요. 기체의 큰 심홍색 마름모는 드론이 흑색이라는 뜻입니다. 이 드론은 흰칼로 베고, 백색 적을 노린다면 검은칼로 바꾸세요.

막을 때 검의 양쪽으로 빗살이 모이면 흡수에 성공한 겁니다. 막기를 유지하면 [투구 옆으로 다음 탄](docs/graphics/aesthetics.md#연속으로-막을-때)이 보입니다. 완벽하게 막으면 별 모양의 빛이 안으로 모이고, 돌격을 쳐내면 밖으로 튑니다. [막기와 해방을 구별하는 순간](docs/graphics/impact.md)

해방을 20 이상 모으면 막기를 풀고 [`F` 옆의 안내](docs/graphics/competition.md#참격을-쓰기-직전)를 보세요. `Tab`으로 표적을 고정해 ‘고정한 적만’이 뜨면 멀리서도 그 적 하나를 노릴 수 있습니다. 가까이서는 [검이 첫 파편을 지나고](docs/graphics/impact.md#검이-첫-파편을-지날-때), 멀리서는 그 적에게만 짧은 칼금이 생깁니다. 가까운 적 여럿을 베려면 고정을 풀고 ‘근접 부채꼴’이 뜰 때 `F`를 누르세요.

선돌지기의 [빔을 흡수하면 검 앞의 막에 불꽃이 맺힙니다](docs/graphics/r8/crossing-b-bar.png). 피해를 받거나 막기가 무너지면 [몸에 닿은 곳](docs/graphics/r7/rib-f.png)에서 끊깁니다. [점프에서 내려올 때](docs/graphics/competition.md#점프에서-내려오며-빔-가장자리에-닿을-때)는 심 위의 옅은 빛에만 닿아도 맞습니다. 무적 회피 중이거나 경로를 벗어나면 [빔이 등 뒤까지 이어집니다](docs/graphics/r7/passage-a.webm).

가장 가까이 날아드는 탄은 짧은 꼬리가 보이고 바람 소리가 높아집니다. 막기를 뚫은 [한 발](docs/screenshots/contact9-shock-201.jpg)은 닿은 자리에서 깨지고 검사가 한 번 움찔합니다. [빔에 밀릴 때](docs/screenshots/contact9-pressure-311.jpg)는 피해가 멈출 때까지 몸이 눌리고 낮은 마찰음이 이어집니다.

### 처치 뒤 반격

보통과 어려움에서 일반 적을 쓰러뜨리면 적과 같은 색의 광구에 고리가 모입니다. 고리가 닫히기 전에 광구를 향해 같은 색 검으로 막으세요. 어려움은 일반 적이 두 발, 정예가 세 발을 각각 다시 조준합니다. [전조와 해방 재생](docs/14-difficulty.md#사망-반격탄)

일곱 장 모두 어려움에서는 증원이 후열에 대기합니다. 비석과 이동 전용 발판에 들어서면 이전 전투의 반격탄은 사라집니다. [장별 확인 방법](docs/15-difficulty-validation.md#여섯-장-일반전)

선돌지기의 빔이 반전될 때 다음 색과 [보스 체력 위의 돌격·지면파 경고](docs/graphics/hud.md#선돌지기의-고리와-경고)를 확인하세요. 그늘바람의 혼색 드론은 쓰러져도 반격하지 않습니다.

어려움에서 물길지기는 빛나는 마른 바위로, 부러진 날개는 고정석으로 달려가세요. 쇠뿔의 첫 돌진을 쳐내면 재돌진이 취소됩니다. 서리종은 ◇ 백 → △ 흑으로 막고, 마지막 근위대는 침수가 끝난 뒤 금빛 고리를 기다리세요. [중간 보스 비교](docs/15-difficulty-validation.md#다섯-중간-보스)

잔물결은 어깨를 낮추고 검을 가로로 펼칩니다. 저녁별은 검을 세웠다가 가슴 앞으로 긋습니다. [두 기사의 첫 자세와 발사 동작](docs/graphics/aesthetics.md#파도를-여는-어깨와-검기를-모으는-가슴)

잔물결의 귀환탄은 원래 색을 유지합니다. 정면 사격의 색은 바닥 화살표로 확인하세요. 불돌은 숫자 순으로 균열을 피하고, 흰서리는 거울에 비친 문양과 같은 발판의 검사를 찾으세요. 금관왕의 종이 멎으면 금빛 선에서 시곗바늘이 반대로 돕니다. 저녁별과 싸울 때는 착지한 뒤 두 사선 밖으로 빠져나오세요. [다섯 결투 재현](docs/15-difficulty-validation.md#다섯-주인-보스)

## 플레이 화면

| [5장 잠긴 왕도](#잠긴-왕도) · 다리가 잠기기 직전 | [7장 엇빛의 틈](#엇빛의-틈) · 쌍성의 빔 흡수 |
|:---:|:---:|
| ![금빛 균열과 남은 눈금을 보고 고정석으로 향하는 검사](docs/screenshots/episode-flood.png) | ![두 문지기를 잇는 선 앞에서 검은칼로 빔을 막는 검사](docs/screenshots/episode-twins.png) |

![바람마루 끝에서 검은칼을 든 검사가 그늘바람의 흑색 십자 빔을 막기로 흡수하는 모습](docs/screenshots/eclipse-cross-beam.png)

**그늘바람 2단계** · 검은칼로 십자 빔을 흡수하는 동안 양옆에서 백색 탄이 다가옵니다.

| 벼랑 위 풀밭 · 검은칼로 백색 적 처치 | 울림길 · 공중에서 검 색 전환 |
|:---:|:---:|
| ![백색 검병과 공명수 앞에서 검은칼을 휘둘러 사수를 처치하는 모습](docs/screenshots/highland-melee.png) | ![협곡 위에서 검 색을 흑색으로 바꿔 활성화한 울림길 발판으로 내려가는 모습](docs/screenshots/resonance-corridor.png) |

## 바람마루 탐색

화면을 클릭하면 마우스 시점이 잠기고 플레이가 시작됩니다. `Esc`를 누르거나 다른 창·탭으로 전환하면 멈춥니다. 돌아와서 누르는 첫 클릭은 시점만 복구합니다. 잠금이 거부되면 Chrome의 사이트 권한을 확인하고 화면을 다시 클릭하세요.

`I`로 일시 정지하고 조작법과 제작 정보를 엽니다. 배경음악과 효과음의 음량을 따로 조절할 수 있습니다. 탐색과 일반 전투에서는 같은 곡이 이어집니다. 한 장의 보스들이 전투곡을 공유합니다. 격파하면 짧은 승리곡이 한 번 울리고 백야의 승리곡은 일몰 도중 끊깁니다. `I`나 `Esc`로 닫고 화면을 클릭해 계속합니다. `M`은 전체 음소거입니다. 음량과 음소거 설정은 브라우저에 저장됩니다.

새 게임은 시드 2026의 바람마루 들머리에서 출발합니다. 왼쪽 비석의 마름모를 기억해 두세요. [옛 돌담 너머 젖은 길](docs/graphics/r6/README.md)을 따라가면 멀리 두 입석 사이에 같은 마름모가 떠 있습니다. 상단 화살표가 다음 구역의 방향과 거리를 알려 줍니다. 갈림길에서는 곁길 이름도 보입니다. `T`로 훈련장과 현재 장을 오가며, 필드로 돌아오면 마지막으로 휴식한 비석에서 이어집니다.

| 조작 | 행동 |
|---|---|
| `W`·`S`, `A`·`D`, 마우스 또는 `←`·`→` | 전진·후퇴, 좌우 이동, 시점 회전 |
| `Tab` 또는 휠 클릭, `C` | 표적 고정과 해제, 다음 표적 선택 |
| 같은 이동 키 두 번 또는 `Ctrl` + 이동 키 | 방향 대시 후 이동 키를 유지해 질주. 브라우저 단축키와 겹치면 이동 중 `V`를 눌러 대시하고 유지해 질주합니다. |
| `Space`, 공중 좌클릭 | 점프와 체공당 한 번 내려치기. 탐험 점프는 무료이며 전투 중 점프는 기력 10, 내려치기는 14를 씁니다. |
| `Shift`, 우클릭 | 지상·공중에서 검 전환, 지상에서 막기 |
| 좌클릭, `E`, `F` | 약공격, 유도탄, 참격. 게이지 20부터 해방합니다. |

옆으로 이동하거나 점프해도 정면을 유지합니다. 대시 중 마우스를 돌리면 시선만 바뀌고 대시 경로는 그대로입니다. 적을 고정하면 그쪽을 바라봅니다. 발판 아래를 확인하려면 마우스로 직접 내려다보세요.

[작은 흰 점](docs/graphics/return/aim.md)은 검사가 바라보는 수평 방향을 알려 줍니다. 표적을 고정하면 적 중심의 빈 마름모로 바뀝니다. 선돌지기를 고정하면 발사구 양옆에 괄호가 뜹니다. 사거리와 명중 여부, 유도탄이 노릴 적은 알려 주지 않습니다.

클릭으로 시점을 잠근 뒤 표준 패드의 왼쪽 스틱으로 이동하고 오른쪽 스틱으로 시점을 돌립니다. B로 대시·질주, R3로 고정·해제, LB로 막기, RB로 약공격, X로 검 전환, LT·RT로 유도탄·참격을 씁니다.

바람길에서 백색 세 적을 상대하고 선돌지기를 지나면 갈대 나루에 닿습니다. 비석에서 성장한 뒤 갈대밭으로 가면 검병이, 선돌 군락으로 가면 사수가 기다립니다. 두 길은 해가림문 앞에서 만납니다. 새 평원은 점프 없이 끝까지 걸을 수 있습니다.

첫 구역에는 백색 사수 두 기와 돌격병 한 기가 있습니다. 흰칼로 백탄을 흡수한 채 우클릭을 계속 누르면 돌격 피해를 일부 받아 [‘돌격 방어 · 체력 감소’](docs/graphics/form12.md#체력을-내준-방어)가 뜹니다. 뿔 달린 적이 금빛 고리를 띄우면 우클릭을 놓았다가 돌격이 닿기 직전에 다시 눌러 쳐내세요. 일반 참격을 막아 ‘방어 · 무피해’가 뜨면 기력만 듭니다.

쳐내기 후 검은칼로 바꿔 근접 공격하면 세 기를 연달아 처치할 수 있습니다. 짧은 울림이 들리고 [콤보 아래 두 칸](docs/graphics/aesthetics.md#한-수-남았을-때)이 밝아지면 같은 색 적 하나로 콤보를 완성할 수 있습니다. 날개가 긴 적은 옆으로 이동하며 쏘고, 큰 고리가 달린 엘리트는 빔과 돌격을 번갈아 씁니다.

[전투 화면](docs/graphics/hud.md) 왼쪽 위에서 검 색과 체력·기력·해방 수치를 봅니다. 검을 바꿔 회복한 기력은 왼쪽 아래, 보스의 남은 체력과 단계는 오른쪽 아래에 뜹니다. `Tab`으로 고정한 뒤 `C`로 표적을 바꿀 수 있습니다.

지상 대시 한 번에 기력 20을 씁니다. [기력 막대의 눈금](docs/graphics/competition.md#질주하다가-기력을-남길-때)은 기력이 20을 넘어야 밝아집니다. 다음 대시를 위해 눈금이 어두워지기 전에 `V`를 놓으세요. 눈금은 남은 기력만 알려 줍니다.

[들머리와 첫 교전](docs/screenshots/a3-controls.jpg)에서 왼쪽 아래의 **우클릭 막기 · Shift 칼 전환 · I 도움말**은 같은 자리에 있습니다. 옆의 밑줄 친 키는 동작을 해 보면 사라지고 첫 교전에서 모두 접힙니다. 전체 조작은 언제든 `I`로 다시 볼 수 있습니다.

해방을 20 이상 모으면 오른쪽 아래에 `E`와 `F`가 뜹니다. 막기가 깨져도 모은 힘은 남습니다. 막기를 풀고 [두 키가 금빛으로 채워지면](docs/graphics/competition.md#해방-키가-다시-켜질-때) 바로 해방할 수 있습니다. 금빛이어도 가까이에 적이 없으면 근접 부채꼴은 빗나갑니다.

밝은 구체와 높은 차임은 백색, 심홍색 테두리가 있는 팔면체와 낮은 신스음은 흑색입니다. [바람마루의 백탄](docs/graphics/launch.md)이 가까워지면 옆면이 짙은 청색으로 보입니다. 흰 중심을 보고 흰칼로 막으세요. 화면 밖에서 접근하면 그 방향에 색과 모양이 표시됩니다. 금속음과 금빛 고리는 검의 색과 무관하게 돌격을 알립니다. 바람길 첫 무리에서는 [돌격 드론 위에 뜨는 두 원](docs/graphics/return/low-stride.md#첫-백탄-뒤의-돌격-예고)이 포개질 때 우클릭을 새로 눌러 쳐내세요. 체력 막대가 보이거나 위쪽에 공간이 부족하면 두 원이 드론 둘레에 나타납니다.

### 이전 등반 저장에서 이어 하기

기존 등반 지형은 해당 회차가 끝날 때까지 유지됩니다. 아래 길은 등반 기록에만 있습니다.

메아리벼랑에서는 절벽을 등지기 전에 퇴로를 살피세요. 돌진을 맞으면 2.5m, 막으면 0.7m 밀립니다. 쳐내면 제자리를 지킵니다. 아래 석판에 착지하면 바람샘에서 검병 옆으로 비스듬히 점프해 돌아오세요.

끊긴 돌다리에서 넓은 석판을 향해 뛰어 보세요. 이후 검병은 횡베기와 돌격을, 공명수는 지면파와 돌진을 씁니다. 대시나 내려치기로 보행 적을 절벽 아래로 밀어도 적의 색으로 처치 콤보가 이어집니다.

사수 다리 밑을 걸어서 통과할 수 있습니다. 다리 위아래가 겹쳐도 메아리는 쓰러진 층에서만 회수합니다. 석벽과 상판은 탄·빔·해방을 차단합니다. 열린 곳에서 `C`로 상하층 표적을 바꾸세요. 금색 마름모는 재시도할 고정석입니다. 상판의 사수는 아래에서 `E`로 노리거나 풀잎이 솟는 바람샘에서 점프해 내려칠 수 있습니다. 울림길은 공중에서 검 색을 **백 → 흑 → 백** 순으로 맞추는 곁길입니다. 첫 완주에 울림 500을 받습니다. 곁길을 건너뛰어도 두 보스와 엔딩에 도달합니다.

바람길을 지나 다층 유적으로 바로 가려면 [굽은 징검길](docs/screenshots/causeway.png)에서 다음 돌 쪽으로 시점을 돌리며 뛰세요. 안개너울로 돌아가면 울림길이 나옵니다. [바람 돌계단](docs/screenshots/wind-stairs.png)에서는 바람이 솟는 돌 위에서 `W`와 `Space`를 함께 눌러 멀리 뜁니다. 뜬돌길에는 위아래와 옆으로 움직이는 돌이 있습니다. 바람 절터 곁길에서는 주황색 돌이 무너지기 전에 뛰고 다음 돌 색에 맞춰 공중에서 검을 바꾸세요.

들머리에서 오른쪽을 올려다보면 [정상의 일식](docs/screenshots/summit-view.png)이 보입니다. 선돌지기를 지나 [구름다리에서 내려다본 길](docs/screenshots/bridge-view.png)을 확인해 보세요. 생성기 4의 모든 시드와 생성기 3의 시드 2026에서 이어 할 때는 다리 위아래 메아리를 새 다리의 같은 층에서 회수합니다. 새 협곡 안에 있던 메아리는 입구 고정석에서 찾으세요. 생성기 1·2와 그 밖의 생성기 3 기록은 마지막 비석 구역 중앙에서 같은 금액을 회수합니다.

이전 등반 기록은 생성기 5를, 새 평원은 생성기 6을 씁니다. 바람마루 정상 둘레의 구간은 시드에 따라 회전각과 거리, 높이가 달라집니다. 같은 시드에서는 지도와 적의 배치, 순찰 순서가 같습니다. 구역에서 멀어지면 살아 있는 적만 제자리로 돌아갑니다.

길목에서 [검병이 돌아서는 순간](docs/screenshots/patrol-turn.jpg)을 살펴보세요. 먼저 공격하거나 대시로 지나칠 수 있습니다. 통로 적은 기본 울림을 절반만 주지만 처치 콤보는 그대로 이어집니다. 시드 2026에서는 다층 유적 앞의 백색 사수를 처치한 뒤 유적의 백색 검병과 사수를 잡아 3콤보를 완성할 수 있습니다.

바람마루에서 [조깅하거나 질주할 때](docs/graphics/return/low-stride.md)는 검끝을 오른쪽 아래에 두고 보폭에 맞춰 팔을 움직입니다. 멈출 때 두 손으로 검의 무게를 받고, 우클릭하면 즉시 막습니다. 질주하다 좌클릭하면 우상단에서 왼쪽 골반까지 벱니다. 회복이 끝나고도 18틱 동안 좌클릭으로 [오른쪽 쇄골까지 올려 베기](docs/screenshots/saber-rise.jpg)를 이어 갈 수 있습니다. 동색은 짧게 튕기고 반대 색은 절단선이 열립니다. 3격은 머리 위에서 내려쳐 적중하면 [앞쪽으로 방전](docs/screenshots/saber-burst.jpg)합니다. 빗나가면 스윙 뒤에 바닥과 가까운 검 끝만 식습니다. [선돌지기의 빔을 흡수할 때](docs/graphics/r8/crossing-b-bar.png) 바닥에 금빛 고리가 보이면 돌격에 대비하세요. ‘쳐내기’가 뜨면 막기를 풀었다가 다시 누릅니다. 검의 잔상과 발광은 탄이나 돌격에 맞춰 줄어듭니다. 화면 밖 위협은 검사 둘레에 표시됩니다. 뒤쪽 표식과 전환 성공 문구를 [그늘바람전](docs/screenshots/saber-knight-rush.jpg)에서 함께 볼 수 있습니다.

여러 효과음이 겹치면 검의 공명과 잔향이 작아져 돌격·쳐내기·완벽 흡수·전환 성공음을 구별할 수 있습니다. 돌격 예고와 쳐내기에 맞춰 음악도 잠시 작아집니다.

## 비석과 메아리

본선의 일반 전투장과 보스만으로 7장에서 레벨 70과 검 +10에 도달할 수 있습니다. 결정이 필요하면 검 색은 자유롭게 바꾸되 **같은 색 적 셋**을 연속으로 처치하세요. [장별 권장 성장과 수입 검사](docs/13-episode-validation.md#본선의-성장)

- 빛나는 비석 옆에서 `Q`로 휴식하면 체력과 기력이 차고 일반 적이 되살아납니다. `↑`·`↓` 또는 `W`·`S`로 항목을 고른 뒤 `Enter`로 적용하고 `Q`나 `Esc`로 떠납니다. 화면을 클릭하면 전투가 재개됩니다.
- 흰칼 빛씨나 검은칼 빛씨를 고르면 [목록 아래에 두 칼의 현재 상태와 다음 장착 결과](docs/screenshots/a8-preview.png)가 나옵니다. 다른 칼에서 빛씨를 가져오면 그 자리는 비게 됩니다. 오른쪽에서 보유한 빛씨의 효과를 확인하세요.
- 해가림문에서 금색 원 안에 서서 `Q`로 바람샘을 엽니다. 이후 [구름다리 비석 옆의 푸른 원](docs/screenshots/shortcut.png)에서 `Q`로 해가림문까지 올라갑니다. 사망과 재접속 후에도 열려 있고 새 회차에서 잠깁니다.
- 첫 레벨업에는 울림 200이 필요합니다. 검은 결정이나 흰 결정으로 같은 빛칼을 강화합니다. 3콤보를 달성하면 마지막 적의 색으로 결정 하나와 회복 충전 한 번을 얻습니다. 다쳤을 때 `H`를 누르면 충전 하나를 써서 회복합니다.
- 필수 발판에서 떨어지면 최대 체력의 15%를 잃고 체력 1 이상으로 돌아옵니다. 곁길 발판은 피해 없이 재시도합니다. 둘 다 직전 고정 발판에서 이어 가며 메아리와 전투 진행은 유지됩니다.
- 일반 절벽에서 추락사하면 마지막 안전 지면에 메아리가 남습니다. 사망 후 `R`로 비석에 복귀합니다. 금빛 메아리에 접근하면 잃었던 울림을 한 번 돌려받습니다. 회수 전 다시 쓰러지면 이전 메아리는 사라집니다.
- 반대 색의 공격이 막기를 뚫어 쓰러지면 [패배 화면](docs/graphics/competition.md#막다가-쓰러졌을-때)에 공격과 칼의 색이 함께 남습니다. 다음에는 그 공격과 같은 색의 칼로 막아 보세요.
- 같은 Chrome 프로필과 주소에서 진행이 자동 복원됩니다. 기록이 손상되었거나 다른 탭에서 바뀌면 화면 위에 경고를 띄우고 저장을 멈춥니다. 훈련장은 바람마루 기록에 영향을 주지 않습니다.

## 선돌지기

선돌지기의 문을 지나면 전투가 시작됩니다. [돌이 움직이는 방향](docs/graphics/r5/README.md)을 보세요. [첫 줄이 나오기 전](docs/graphics/return/threshold-lift.jpg)에는 윗판이 양쪽으로 높게 들립니다. 아래 두 판이 벌어지면 흰 탄이 부채꼴로 퍼지고, 양쪽 쐐기가 옆으로 멀어지면 두 갈래의 흑탄이 교차합니다. 전장 가장자리에서는 [두 장화에 겹치는 하늘색 띠](docs/graphics/form13.md#문-안에-선-두-발)가 옅어집니다. 뒤로 물러설 때는 발뒤꿈치와 그 아래로 이어지는 바닥 선 사이를 보세요.

`Tab`으로 선돌지기를 바라보고 흰칼로 부채꼴 탄과 빔을 받습니다. 빔을 쏘기 시작하면 양쪽 석판이 열립니다. [바닥의 금빛 고리가 줄어들면](docs/graphics/r5/ring.webm) 돌격 준비, 양옆 쐐기 뒤로 빛이 흐르면 출발입니다. 빔을 받은 뒤 막기를 풀고 **두 고리가 겹쳐 빛날 때 다시 우클릭**해 돌격을 쳐냅니다. 쳐낸 뒤 막기를 풀고 [화면 위 반격 안내](docs/screenshots/opening.png)를 보세요. 보스와 같은 색이면 `Shift`로 바꾸고 가까이서 `F`, 멀리서 `E`로 반격합니다. 기본 능력치에서 게이지 100을 모두 쓴 `F`의 피해는 같은 색에 480, 반대 색에 960입니다.

낮게 퍼지는 지면파는 동색 막기로 흡수하거나 점프로 넘을 수 있습니다. 반대 색으로 막으면 피해 일부가 관통합니다. 대시 무적으로 통과할 수도 있습니다. 돌격과 낙하참은 점프로 피할 수 없습니다.

체력이 55%가 되면 흑색으로 바뀌고 이후 18초마다 교대합니다. 교차 탄은 항상 흑색입니다. 빔은 1.5초로 짧아지고 끝나는 순간 돌격합니다. 사망하면 문 바깥에서 메아리를 먼저 회수할 수 있습니다.

격파 후 구름다리 비석에서 흰칼이나 검은칼에 지킴빛씨를 장착합니다. 장착한 색에서 빔 흡수 소모량이 20% 줄고 완벽 흡수 보너스가 20% 오릅니다. 빛씨 하나는 한 번에 한 칼에만 꽂을 수 있습니다.

## 해를 가린 자 · 그늘바람

해가림문 앞 비석에서 `Q`로 휴식하면 재도전 거리가 짧아집니다. 검기 세 번에 맞춰 우클릭을 한 번씩 누릅니다. 보스와 반대 색인 드론이 세 기 나타나면 `C`로 드론을 표적으로 고정하고 `E`로 처치해 회복 충전을 얻습니다. 첫 단계에서는 패턴 세 번 또는 체력 20% 손실마다 검의 색이 바뀝니다.

[그늘바람이 검을 당기고 몸을 낮추면](docs/graphics/ruler.md) 어깨 위로 지나가는 드론의 색을 확인하세요. 드론을 베는 순간에도 [금빛 돌격 고리](docs/screenshots/g13-combo.jpg)가 뜰 수 있습니다. 두 고리 사이가 좁아지면 기사를 보고 쳐낼 준비를 합니다.

체력 60%부터는 0.75초 간격으로 백·흑 탄이 번갈아 나오고 십자 빔 옆으로 반대 색 유도탄이 접근합니다. 낙하참의 붉은 원은 막기를 뚫습니다. 방향 대시로 피한 뒤 첫 돌격을 쳐내면 후속타가 취소됩니다. 이때 반대 색으로 `F`를 씁니다.

격파하면 검은돌가로 가는 길이 열리고 진행 상황이 저장됩니다. 첫 방문의 서문과 장 제목은 Enter로 넘길 수 있습니다.

- 장 종료 화면에서 `Enter`로 검은돌가에 가거나 `Q`로 마지막 비석에 돌아갑니다. 비석의 **해방 방식**에서 갈래빛을 장착하면 게이지 20부터 현재량의 절반만 쓰고, 소비량에 해당하는 기본 위력의 110%로 해방합니다. 공격이 맞은 직후 그늘바람의 빛씨를 꽂은 칼로 바꾸면 기력을 6 더 회복하고 2초 동안 반대 색 피해가 20% 오릅니다.
- 비석에서 `Tab`으로 이동 목록을 열고 방향키와 `Enter`로 목적지를 정하세요. 장을 옮겨도 메아리는 원래 장에만 남습니다. 장 종료 화면은 비석에서 `R`로 다시 엽니다.

## 검은돌가

현무암 비탈의 위쪽에서 사수를 먼저 베거나 물가로 내려가 양끝의 경사를 따라 복귀합니다. 물길지기의 직선 파도는 마른 바위나 점프로 넘기세요. 격파 후 입구 비석에서 Tab으로 중간 비석을 고를 수 있습니다. 잔물결의 탄은 가장자리에서 0.7초 동안 멈춥니다. [탄 위의 금빛 화살촉](docs/graphics/return.md)이 길어지면 옆으로 피하세요. 흰 구와 검은 팔면체 모두 색을 유지한 채 화살촉 방향으로 한 번 돌아옵니다. 물결빛씨를 장착하면 완벽 흡수마다 반대 검에 게이지 5를 모아 다음 전환에 더합니다. [두 장 연속 검증](docs/12-coast-validation.md)

## 붉은 협곡

갱도에서 흰칼은 9m, 검은칼은 4m를 밝힙니다. 검은칼을 들고 푸른 표식을 따라가면 등불이 켜집니다. 흡수는 주변을 잠시 밝히고 해방은 2초간 방 전체를 밝힙니다.

쇠뿔이 보이지 않을 때는 화면 뒤쪽의 돌격 표시를 보고 몸을 돌려 막으세요. 가는 백색 조준선이 보이면 흰칼로 계속 막아도 됩니다. 완벽 흡수를 노린다면 막기를 풀었다가 [두 뿔이 거의 곧게 섰을 때](docs/graphics/competition.md#쇠뿔이-두-뿔을-세울-때) 다시 누르세요. 뿔이 벌어지는 순간 빔이 나갑니다.

불돌이 바닥을 내리찍으면 [크림색 테두리로 둘러싸인 주홍색 균열](docs/graphics/mine.md) 밖에서 지면파를 넘으세요. 어려움에서는 중앙에서 옆으로, 양쪽 선 사이로, 다시 옆으로 피합니다. 회색 테두리는 그다음 차례입니다. 불돌빛씨를 꽂은 검으로 내려치면 첫 적중 때 기력을 5 회복합니다.

## 눈먼 설원

종루와 신전 문에 새긴 [세 봉인](docs/graphics/snow.md)은 왼쪽부터 서쪽 ◇, 동쪽 △, 남쪽 ○입니다. 방 앞의 짙은 석판에서 같은 문양을 찾으세요. 봉인을 풀면 문에 새긴 문양의 안쪽이 채워집니다.

중앙 종루 서쪽의 **반사**는 거울 옆에서 Q로 빛을 꺾습니다. 입구 손잡이는 두 거울을 원래 각도로 돌립니다. 동쪽 **전환**에서는 발밑의 색을 맞추고 고정석 위에서 검을 바꾸세요. 입구 뒤 **공명**은 해와 달의 모양을 따라 비석에 Q로 칼의 색을 전합니다. 세 곳 모두 게이지 없이 풀 수 있습니다.

두 봉인을 풀고 중앙에 돌아오면 서리종이 울립니다. 파동을 막고 반격해 중간 비석을 연 뒤, 나머지 봉인을 풀면 신전으로 갈 수 있습니다. 흰서리가 나뉠 때는 거울과 같은 바닥 문양을 찾으세요. 서리빛씨는 쳐내기 뒤 2초 안의 첫 약공격이 주는 강인도 피해를 30% 높입니다.

## 잠긴 왕도

[지붕 위의 금빛 눈금](docs/graphics/flood.md)이 여섯 칸에서 한 칸씩 줄어듭니다. 마지막 한 칸이 사라지기 전에 균열 반대편이나 **마름모가 있는 고정 지붕**으로 옮기세요. 침수 다리에서는 왼쪽과 오른쪽이 번갈아 잠기며 그 사이 한 박 동안 양쪽이 드러납니다. 마지막 근위대가 지킨 문 바로 뒤에서 오른쪽 톱니에 Q를 누르면 입구 왼쪽에 시계탑으로 가는 금빛 다리가 남습니다.

금관왕의 시계판에서는 물 너머 처마가 보입니다. 안전한 지붕은 발밑의 마름모로 찾으세요. 후반에는 종이 한 번 빠집니다. 시계판의 곧은 눈금으로 침수를, 둥근 고리로 돌격을 구별하세요. 바늘은 점프로 넘으세요. 금빛씨를 꽂은 칼을 들고 같은 색 세 번째 적을 처치하면 최대 체력의 5%를 회복합니다.

## 하늘의 묘지

[첫 부유석으로 가는 길](docs/graphics/competition.md#첫-부유석으로-가는-길에서-공중-대시를-쓴-뒤)에서 W를 누른 채 Space로 뛰어 보세요. 왼쪽 아래에 ‘공중 대시 1회’가 보이면 방향과 V를 함께 눌러 수평으로 3m 이동할 수 있습니다. 무적이나 기력 소모는 없습니다. ‘착지하면 공중 대시 충전’이 뜨면 발이 닿을 때까지 기다리세요.

착지점을 옮기려면 공중에서 좌클릭하기 전에 대시하세요. [내려치기 중에는 공중 대시를 쓸 수 없습니다](docs/graphics/competition.md#내려치기-중에-남은-공중-대시). 이때 V를 눌러도 남은 한 번은 그대로입니다.

[움직이는 돌](docs/graphics/sky.md)의 청록색 테두리를 보고 착지하세요. 금빛 선은 돌이 좌우로 움직이는 한계를 표시합니다. 하층 잔해에 떨어지면 나침반을 따라 푸른 기류에서 Space로 올라오세요. 주황색 발판은 곧 무너지고, 흰색과 붉은색 발판은 각각 흰칼과 검은칼로 밟을 수 있습니다.

돌풍이 불 때 고정석에서 잠시 기다리세요. 부러진 날개를 꺾고 중간 비석 옆 바람샘에서 Q를 누르면 입구에 승강로가 열립니다. 저녁별이 떠오르면 기류에서 [금빛 고리가 있는 높은 섬](docs/graphics/aesthetics.md#처마-너머의-왕도와-구름-아래의-묘지) 쪽으로 뛰세요. 별빛씨를 장착한 칼로 공중에서 전환하면 첫 내려치기 피해가 15% 오릅니다.

## 엇빛의 틈

어두운 초원에서 검은칼로 길을 찾고 침수 비탈에서는 다음 고정석을 보세요. 왼쪽 거울에 흰칼, 오른쪽 거울에 검은칼을 들고 Q를 누르면 기류가 열립니다. [쌍성](docs/graphics/rift.md)과 싸울 때는 빔을 쏘는 문지기의 보석을 보세요. 붉게 빛나면 검은칼로, 청록빛이면 흰칼로 빔을 막으세요. 다른 문지기의 돌격을 쳐내면 둘 사이의 금빛 선이 끊깁니다. 중간 비석 뒤에는 다시 평지를 걷습니다.

어려움 쌍성의 역할 표식이 두 곳에 나타나면 빔을 막으세요. 빔 쪽에 표적이 남아 있으면 돌격 예고 때 `C`로 돌격자를 조준하고 정면에서 쳐내세요. 백야의 회전 빔은 바닥 화살표에 닿으면 방향을 바꿉니다. 첫밤은 첫 문양이 꺼지면 팔을 휘두르고 돌격한 뒤 남은 색의 보급탄을 먼저 쏩니다. [세 결투와 재도전](docs/15-difficulty-validation.md#엇빛의-틈-세-결투)

백야를 꺾으면 일몰이 시작되는 순간 다음 결투가 저장됩니다. 첫밤의 팔은 대시로 피하고, 금빛 돌격만 쳐내세요. 흰 마름모와 붉은 삼각형은 흰칼과 검은칼로 각각 한 번씩 `E`나 `F`를 맞히면 꺼집니다. 쉬움에서는 체력 16%에 나타난 두 문양을 각 색의 지상 약공격으로도 끌 수 있습니다. 순서는 자유입니다. 새 문양을 끄면 보급탄이 잠시 멎습니다. 게이지가 바닥나면 동색 탄을 막아 다시 모으세요. 새벽빛씨는 해방이 적중하면 한 번만 반대 게이지를 10 채웁니다. 완주 후 비석에서 C로 엔딩을 다시 볼 수 있습니다.

## 완주 후

- 엔딩에서 `Q`를 누르면 일몰의 문으로 돌아갑니다. 7장 비석에서 `R`을 누르면 엔딩 뒤의 선택 화면이 다시 열립니다.
- 새 회차는 `Enter`로 안내를 연 다음 한 번 더 눌러 확정합니다. `Q`로 취소할 수 있습니다. 같은 시드에서 성장·장비·보유 자원·처치와 완주 횟수를 이어받습니다. 메아리와 모든 장의 도입·비석·봉인·지름길·보스 기록은 초기화됩니다.
- 어느 비석에서나 `C`로 엔딩을 다시 보거나 `H`로 결투 연습을 엽니다. `↑`·`↓`로 15개 결투 중 하나를 골라 `Enter`를 누르세요. 승패가 정해지면 `R`로 같은 결투를 다시 시작합니다. 연습 중 `Q`를 누르거나 새로고침하면 출발한 비석으로 돌아갑니다. 연습에 쓴 회복 충전과 처치 보상은 본편에 반영되지 않습니다.

## 훈련장

같은 이동 키를 떼고 첫 입력부터 0.22초 안에 다시 누르면 대시합니다. `I`에서 더블탭을 끌 수 있습니다. 표적 고정 중에는 표적을 보며 3.5m, 자유 이동 중에는 4.2m 이동합니다. 질주 중 기력이 바닥나면 걷다가 12가 모이면 다시 달립니다.

두 대시 모두 처음 0.25초 동안 무적입니다. `Tab`으로 드론을 고정하고 `A`와 `V`를 함께 눌러 왼쪽으로 피하세요. [오른쪽 어깨 뒤로 이어지는 가는 빛](docs/graphics/competition.md#어깨-뒤의-빛이-사라지는-순간)이 사라지면 발이 아직 움직여도 다시 공격에 맞습니다.

정면에서 백탄 두 발이 잇따라 올 때는 `W`와 `V`로 파고들어 보세요. [왼쪽 어깨 밖으로 청백색 빛이 두 번](docs/graphics/competition.md#두-백탄이-어깨를-스친-순간) 스치면 둘째 탄까지 피한 겁니다. 일반 적탄을 피할 때마다 탄의 색으로 잠깐 보이는 빛입니다. 무적 시간은 늘어나지 않습니다.

검이 닿으면 접점에 불꽃이 튀고 반대 색과 3단 마무리에서 더 길게 멈춥니다. 피해가 들어온 쪽은 화면 가장자리에 표시됩니다. 동색 빔을 제때 막으면 검 위에 파동이 한 번 퍼집니다. 이후에는 검을 타고 흐르는 입자와 낮아지는 공명음으로 흡수와 다음 돌격을 구별하세요.

드론 가까이에서 좌클릭으로 약공격을 잇습니다. 맞힌 뒤 [발밑의 흰 원과 왼쪽 아래 ‘Shift · 칼 바꾸기’](docs/graphics/competition.md#흰-원이-닫히는-순간)가 보이면 바로 `왼쪽 Shift`를 누르세요. [새 검이 손잡이부터 켜지고](docs/screenshots/saber-ignite.jpg) 후딜을 끊으며 기본 기력 12를 회복합니다. 상단 검 색이 바뀌고 ‘전환 성공’ 옆에 실제 회복량이 표시됩니다. 두 신호가 사라진 뒤에는 검을 바꿔도 후딜이 남습니다.

[지상 베기와 전환](docs/graphics/strokes.md)에서 연속 동작과 바로 회피할 때의 차이를 볼 수 있습니다. 드론은 파괴 2초 뒤 다시 나타납니다. 개발 서버의 `/?tune`에서 이동 속도·사거리·시점 감도를 조정할 수 있습니다.

첫 입력 후 흑색 드론이 혼합 탄막, 빔, 돌격 순서로 공격합니다. 중앙으로 오는 탄에 맞춰 백 → 흑으로 바꾸고 빔이 오기 전에 다시 백으로 바꿉니다. 같은 색 탄·빔을 향해 우클릭을 유지하면 흡수하고, 다른 색은 막기를 관통합니다. 금빛 고리가 보이면 빔이 끝나는 순간 막기를 풀고 돌격이 닿기 직전에 다시 눌러 쳐냅니다.

게이지 20부터 막기를 풀고 두 기술 중 하나를 씁니다. 기본은 현재량을 전부 소비합니다. 게이지 50에서 동색 대상에게 전부 맞히면 `E`는 60, `F`는 120 피해입니다. 갈래빛을 끼우면 각각 33과 66 피해를 주고 게이지 25가 남습니다. 다음 연습은 갈래빛 없이 100을 모아 시작하세요.

- 백색 드론을 표적으로 고정하고 `E`로 유도탄 6발을 쏩니다. 흰칼로 세 기를 처치하면 울림 450, 게이지 15, 회복 충전 1회를 얻습니다. 발사 후 검을 바꿔도 날아가는 탄의 속성과 처치 콤보는 유지됩니다.
- 쳐내기로 멈춘 흑색 드론 앞에서 흰칼로 `F`를 쓰면 한 번에 처치할 수 있습니다. 빗나가면 0.4초 동안 다음 행동이 제한됩니다.

훈련장에서는 회복 충전 횟수까지 표시합니다. 회복 장치와 성장·저장은 바람마루에서 이용할 수 있습니다. `R`을 누르면 자원과 적을 모두 초기화합니다.

## 핵심 특징

- **흑·백 속성 전환 (`Shift`)**은 막을 때와 벨 때 기준이 다릅니다. 탄이나 빔과 같은 색으로 막아(`RMB`) 에너지를 모으세요. 약공격은 검과 적이 같은 색이면 기본 1배, 반대 색이면 기본 2배입니다.
- **3층 방어 & 적중 직후 전환:** 일반 흡수, 완벽 흡수(360° 오라), 색상 무관 돌격 쳐내기, 공격 직후 후딜을 캔슬하는 적중 직후 전환으로 공방의 호흡을 잇습니다.
- **게이지 비례 해방**으로 화면 안의 표적을 쫓는 유도탄(`E`)과 적의 강인도를 깎는 참격(`F`)을 선택합니다.
- **3콤보 성장 루프:** 같은 색 적을 셋 연달아 쓰러뜨리면 울림을 더 얻고 회복이 한 번 충전됩니다. 칼을 바꾸거나 다른 색 적을 때려도 처치 콤보는 이어집니다.
- **시드 고정 야외 필드**는 같은 지형과 배치를 반복해서 익히고 메아리를 회수할 수 있게 합니다. 백야를 쓰러뜨린 뒤에는 일몰의 문 앞에서 첫밤에게 바로 재도전할 수 있습니다.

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

Node.js 22.13 이상(22·24·26 계열)과 pnpm을 사용합니다. Node.js 22.22.2, pnpm 12.30.1에서 아래 검증 명령(`pnpm install --frozen-lockfile`, `pnpm run check`, `pnpm run play`)을 확인했습니다.

```sh
pnpm install --frozen-lockfile
pnpm run dev    # 출력된 로컬 주소를 Chrome 또는 Chromium에서 열기
pnpm run play new-run-2026 # 본선 일곱 장과 새 회차 첫 비석
pnpm run play new-run-4-side # 두 곁길을 거치는 시드 4
pnpm run play tools/play/scenarios/sigil-retry.json # 첫밤 문양을 끄고 살아남기
pnpm run test:episode # 시드 0~999에서 장별 경로, 저장, 성장과 검 강화 확인
pnpm run test:focus # 일반 Chrome에서 시점 잠금과 일시 정지, 복귀 클릭 확인
pnpm run play tools/play/scenarios/saber-stride.json  # 자유 시점 제동과 고정 시점 막기
pnpm run play tools/play/scenarios/saber-barrage.json # 혼합 탄 사이 검 끝과 전방 틈
pnpm run play tools/play/scenarios/saber-fold.json    # 발이 먼저 닿아 거둔 검과 착지 후 막기
pnpm run play tools/play/scenarios/drone-fan.json     # 근접 내려치기 뒤 드론의 혼합탄과 막기 붕괴
pnpm run play tools/play/scenarios/saber-first.json   # 질주 → 1격, 상성, 허공과 공중
pnpm run play tools/play/scenarios/saber-pair.json    # 두 표적에 한 번만 나는 적중음
pnpm run play tools/play/scenarios/saber-rise.json    # 2격의 즉시 연계와 유예 경계
pnpm run play tools/play/scenarios/saber-slam.json    # 3격의 허공과 측면·동색 적중
pnpm run play tools/play/scenarios/saber-slope.json   # 오르막에서 3격 제동과 냉각
pnpm run play tools/play/scenarios/saber-cliff.json   # 절벽 밖의 검 끝
pnpm run play tools/play/scenarios/saber-ignite.json  # 1격 10·11·18·19틱 전환
pnpm run play saber-window                           # 세 타격의 전환 가능 시점과 한 틱 늦은 입력
pnpm run play saber-dodge                            # 전환 직후 제자리와 앞·왼쪽·뒤·오른쪽 회피
pnpm run play tools/play/scenarios/dodge-trail.json  # 횡대시 첫 이동과 무적 종료 전후
pnpm run play tools/play/scenarios/projectile-evade.json # 전진 대시로 피한 두 백탄과 그 사이
pnpm run play tools/play/scenarios/beam-descent.json # 점프 하강 중 빔에 닿기 직전과 첫 피해
pnpm run play tools/play/scenarios/saber-cancel.json  # 2·3격 직후 전환과 처치 기록
pnpm run play saber-monolith                         # 빔 완벽 흡수 → 돌격 쳐내기 → 3연타
pnpm run play tools/play/scenarios/saber-eclipse.json # 드론 3격과 돌격 경고 → 전환
pnpm run play tools/play/scenarios/saber-compass.json # 등 뒤 탄·빔·돌격과 허공 공격
pnpm run test:saber-audio                              # 험과 전환, 8채널에서 네 가지 우선음 확인
pnpm run profile:saber                                 # 빛칼 효과음 신호 진단
pnpm run play tools/play/scenarios/stride.json     # 측면 보행과 제동, 질주, 벽 충돌
pnpm run play tools/play/scenarios/directions.json # 네 방향 피격
pnpm run play   # 로컬 MCP로 37틱 이동·정지·시점 전환 재생
pnpm run play tools/play/scenarios/rhythm.json     # 표적 고정·스텝·적중·적중 직후 전환
pnpm run play tools/play/scenarios/miss-roll.json  # 헛스윙·자유 시점 대시·질주
pnpm run play tools/play/scenarios/defense.json    # 완벽 흡수·오라·관통·빔·쳐내기
pnpm run play tools/play/scenarios/offscreen.json  # 뒤에서 접근하는 흑백 탄·빔·돌격
pnpm run test:visibility # 구름 명암별 판정과 다섯 화면 크기의 돌격·전환 표시 비교
pnpm run play tools/play/scenarios/hold.json       # 일반 막기와 체력 소진 후 재시작
pnpm run play tools/play/scenarios/guard-break.json # 탈진과 회복
pnpm run play tools/play/scenarios/homing.json     # 막기·쳐내기로 충전 후 E로 백색 3콤보
pnpm run play tools/play/scenarios/combo-override.json # 백 2콤보에서 흑 표적 고정과 처치
pnpm run play tools/play/scenarios/slash.json      # 쳐내기 직후 F 적중
pnpm run play tools/play/scenarios/slash-far.json  # 4.5m에서 F 고정한 적만 → 457틱 적중
pnpm run play tools/play/scenarios/slash-free.json # 같은 거리에서 F 근접 부채꼴 → 466틱 빗나감
pnpm run play tools/play/scenarios/slash-miss.json # 방향을 돌려 F 실패 후 0.4초 후딜
pnpm run play tools/play/scenarios/field-trio.json # 끊긴 돌다리와 첫 구역 3콤보
pnpm run play tools/play/scenarios/field-leash.json # 추격 한계, 제자리 복귀와 재진입
pnpm run play tools/play/scenarios/patrol.json # 검병의 순찰, 발견, 첫 공격, 복귀
pnpm run play tools/play/scenarios/shrine-echo.json # 비석 강화·사망·메아리 회수·새로고침
pnpm run play tools/play/scenarios/monolith.json # 입구부터 선돌지기 격파·빛씨 장착·재접속
pnpm run play tools/play/scenarios/monolith-fall.json # 일반 방어·탈진·문 밖 회수·재도전
pnpm run play tools/play/scenarios/formation.json # 후반 12기 밀집 구역
pnpm run play tools/play/scenarios/eclipse-fall.json # 그늘바람 문 앞 회수와 재도전
pnpm run play tools/play/scenarios/eclipse.json # 두 보스·보상·검은돌가 이동
pnpm run play tools/play/scenarios/ctrl.json # Ctrl 대시와 질주
pnpm run play tools/play/scenarios/jump.json # 공중 전환과 내려치기
pnpm run play tools/play/scenarios/wind.json # 기류를 타고 석단 사수 처치
pnpm run play tools/play/scenarios/corridor.json # 오답·재시도·울림길 보상 저장
pnpm run play main-route # 이전 등반의 본선과 두 보스
pnpm run play:journey # 두 곁길과 강화를 포함한 탐색 완주
pnpm run play main-route-skip # 본선에서 통로 적만 지나치기
pnpm run play journey-skip # 두 곁길에서 통로 적만 지나치기
pnpm run play main-route-rush # 본선에서 일반 적을 모두 지나치기
pnpm run play journey-rush # 두 곁길에서 일반 적을 모두 지나치기
pnpm run test:world # 생성기 5의 시드 0~999에서 연결과 발판 양방향 도약 검사
pnpm run play tools/play/scenarios/seed-route.json # 시드 4의 본선과 엔딩
pnpm test       # WebGL 없이 전투·성장·시드 계약 실행
pnpm run check  # 포맷 검사, 린트, 테스트, 타입 검사, Vite 빌드
pnpm run test:build # 위에서 만든 dist를 Chrome에서 실행해 저장·도움말·라이선스 확인
```

`pnpm run build`로 `dist/`를 만들고 `pnpm run preview`로 배포 빌드를 확인합니다. 구현 순서와 검증 기준은 [에피소드 로드맵](docs/03_roadmap-and-implementation-notes.md#에피소드-1-구현-계획)에서 확인할 수 있습니다.

배포물에는 `CREDITS.txt`와 `licenses/`를 포함합니다. 게임 안의 **도움말 → 제작 정보와 라이선스**에서도 같은 고지를 볼 수 있습니다. [효과음 합성](tools/sound-bank.ts)은 `pnpm run audio`로 다시 실행할 수 있습니다. 빛칼의 모노 배포 음원은 FFmpeg가 설치된 환경에서 `pnpm run audio:saber`로 별도 변환합니다.

일반 미술 검증의 표준 플레이는 1280×720, DPR 1, 기본 화질 `high`입니다. Playwright에서 변경한 동작과 화면·소리만 확인하고, 이미 통과한 검사는 반복하지 않습니다. 설치된 Chrome은 꼭 필요한 최종 품질 점검에서만 씁니다. 검증은 로컬에서 진행하고 GitHub CI는 [개발 원칙](docs/contributing/engineering.md#검증-범위와-github-크레딧)에 따라 꼭 필요한 경우에만 사용합니다.

### 로컬 AI 플레이

[게임과 테스트의 장면 애셋](docs/contributing/current-assets.md)은 한 목록으로 관리합니다. `pnpm run test:models`로 누락·잘못된 파일·재시도와 실제 응답을 확인합니다. `pnpm run profile`과 개발용 `?stress`는 보통 1장을 처음부터 재생합니다. `profile:diagnostic`은 별도 기능 진단입니다. [성능 판정](docs/performance.md)은 M3 Max 전경 Chrome 1920×1080 DPR 1 High에서 실제 렌더 반환과 표시를 나눠 확인합니다.

`pnpm run play`는 창 없는 Playwright Chromium에서 [새 게임 선택과 이동](tools/play/scenarios/sprint-pivot.json)를 한 번 실행하고 `.playtest/run-…/`에 캡처와 기록을 남깁니다. 기존 Chromium 셸을 쓰려면 `EOTBIT_CHROMIUM`에 실행 파일의 절대 경로를 지정합니다. 셸이 없으면 `pnpm exec playwright-core install --only-shell chromium`으로 준비할 수 있습니다. 별도 서버를 띄울 필요가 없습니다.

다른 시나리오나 실패 기록은 `pnpm run play 경로/record.json`으로 재생합니다. 초기화 전후 비교가 필요할 때만 `--check-reset`을 추가합니다. [빛칼 효과음](tools/play/saberProfile.ts)은 `pnpm run profile:saber`로 선돌지기 한 장면에서 신호와 음소거를 확인합니다.

MCP 클라이언트에서는 저장소 루트에서 `pnpm run --silent mcp`를 stdio 서버로 사용합니다. `game_start`로 세션을 열고 `game_reset`으로 초기화합니다. 기본은 새 게임의 바람마루입니다. 훈련장은 `game_start`나 재생 파일에 `"mode": "training"`을 명시합니다. 초기화할 때 모드가 유지됩니다. `game_reset`은 새 브라우저 컨텍스트를 열고 `game_reload`는 같은 컨텍스트의 저장 기록을 다시 읽습니다. `game_input`으로 키·마우스를 보내고 `game_step`으로 60Hz 고정 틱을 진행합니다. `game_observe`와 `game_capture`로 상태·이벤트와 화면을 확인합니다. `game_stop`은 브라우저와 임시 Vite 서버를 닫습니다. 제어기는 개발 빌드에서만 동작합니다.

`pnpm run play tools/play/scenarios/eclipse.json`은 저장 호환용 1장 등반 지형과 시드 2026에서 첫 구역 3콤보 → 선돌지기 → 중간 비석 강화 → 문 앞 비석 → 그늘바람 → 장 종료 → 보상 장착과 검은돌가 이동을 재현합니다. `eclipse-fall.json`은 문 밖에서 메아리를 회수해 재도전합니다.

일반 검증은 [플레이 스킬](.agents/skills/eotbit-play/SKILL.md), 실패 비교는 [재생 스킬](.agents/skills/eotbit-replay/SKILL.md)을 따릅니다. 사람의 플레이 피드백은 [현행 로드맵](docs/03_roadmap-and-implementation-notes.md)에 반영합니다. GitHub 이슈와 PR은 새로 열지 않습니다. main에서 `git pull --ff-only`로 최신 플레이 가능본을 받으세요. 전체 과제가 남아도 분리 검증과 독립 승인을 마친 부분은 먼저 반영합니다.

### 탐색 경로와 과거 측정 기록

`pnpm run play rated-normal-2026-0`은 첫 선택 화면부터 일곱 장과 엔딩, 비석 복귀, 새 회차까지 진행합니다. 난이도는 `easy`, `normal`, `hard`, 시드는 `2026`, `4`, 길은 본선 `0`, 곁길 `1`로 바꿀 수 있습니다. `pnpm run play rated-practice-hard`는 비석에서 15개 연습을 열어 격파 후 저장을 대조합니다. [장별 측정과 대조 경로](docs/16-difficulty-runs.md)

[에피소드 검증](docs/13-episode-validation.md)에서 네 경로의 호출법과 재현 조건을 확인할 수 있습니다. 완주 기록을 `pnpm exec tsx tools/play/episode-report.ts 기록경로`에 넘기면 장별 틱, 강화, 피격 원인과 재도전을 집계합니다. 이전 등반 지형의 [여섯 경로 기록](docs/10-patrol-validation.md)과 [바람마루 측정 기록](docs/06_highland-validation.md)은 당시 재현 조건을 담고 있습니다.

[첫 교전](docs/graphics/direction.md)의 시점별 화면과 이벤트를 비교할 때는 [표준 플레이](docs/contributing/engineering.md#표준-플레이)를 따릅니다. 과거의 [해상도별 예산](docs/graphics/baseline.md)과 성능 수치는 현재 단계의 채점·통과·보류·재측정·롤백에 쓰지 않습니다. 별도 프로파일링은 실제 문제가 생길 때로 미룹니다. 포커스 검사는 실제 창과 포인터 잠금이 필요해 마지막 품질 점검에서 `EOTBIT_WINDOW=1`을 지정해야만 실행됩니다.

[Blender 석판 왕복](docs/graphics/slab.md)에서 훈련장 중앙의 1m 기준물과 로컬 압축·복구 검증 방법을 확인할 수 있습니다. [검사의 투구와 견갑](docs/graphics/armor.md)은 기존 자세에 맞춰 제작했습니다. 달릴 때와 막은 뒤 2격을 휘두를 때도 같은 손잡이를 잡습니다. 게임 실행에는 Blender가 필요하지 않습니다.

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
- [05. 바람마루 비주얼 가이드와 컨셉아트 6장](docs/05_visual-guide.md)
- [06. 바람마루 완주·성능·배포 검증](docs/06_highland-validation.md)
- [07. 시점·이동·전투 조작감 검증](docs/07-control-validation.md)
- [08. 바람마루 전투·발판·저장 호환 검증](docs/08-highland-validation.md)
- [09. 바람마루 등반과 고저차 전투 검증](docs/09-ascent-validation.md)
- [10. 순찰과 통로 전투, 양손검과 음악 검증](docs/10-patrol-validation.md)
- [11. 일곱 장의 동선과 대본](docs/11-episode-one.md)
- [12. 검은돌가 두 장 연속 검증](docs/12-coast-validation.md)
- [13. 에피소드 완주와 성장·프레임 검증](docs/13-episode-validation.md)
- [14. 난이도 선택과 전투 설계](docs/14-difficulty.md)
- [15. 난이도별 AI 플레이 비교](docs/15-difficulty-validation.md)
- [16. 세 난이도 완주와 장별 측정](docs/16-difficulty-runs.md)
- [17. 빛칼의 자세·궤적과 효과음 12종](docs/17-saber.md)
- [18. 빛칼 개편 전후 화면과 음성·프레임 측정](docs/18-saber-validation.md)

## 그래픽과 사운드

[바람마루 대표 장면 제작](docs/graphics/absolute-rebuild.md)은 [원화 여섯 장과 새 제작 도판](docs/graphics/r1/README.md)에서 시작합니다. 검사와 선돌지기의 앞뒤 형상, 장구 위치, 빛과 공간을 [원화에서 게임으로 옮기는 기준](docs/graphics/r1/landmarks.md)에 따라 대조합니다. [검사 파츠별 편집 원본과 검수 사진](docs/graphics/r2/README.md)과 [무장 전신, 파지와 자세별 대조](docs/graphics/r3/README.md)를 따로 열어 볼 수 있습니다. [새 갑옷을 입은 검사의 이동과 첫 칼](docs/graphics/return/armour.md), [이전 망토 차림의 착지와 흡수](docs/graphics/r4/gate.webm)를 볼 수 있습니다.

[바람마루 대표 전투](docs/graphics/r8/README.md)의 [기본 음악과 효과음을 담은 플레이 영상](docs/graphics/r8/crossing-b.webm)은 28초부터 선돌지기전입니다. 그 뒤 다듬은 [반격탄](docs/graphics/r8/seal-lane.webm), [검병의 횡베기 막기](docs/graphics/r8/clasp-guard.webm), [선돌지기에게 반격하기](docs/graphics/r8/seal-steel.webm)는 짧은 무음 영상에서 볼 수 있습니다.

[애셋 도입 가이드](.agents/skills/eotbit-assets/SKILL.md)에 따라 무료 자료와 직접 제작한 리소스를 함께 활용합니다. 외부 자료의 출처와 변경 사항은 [크레딧](CREDITS.md)에 기록합니다.

[혼합 탄막과 선돌지기 비교 기준](docs/20-graphics-evidence.md)에서 같은 입력의 전조와 판정 화면을 확인할 수 있습니다.

[바람마루 진입로](docs/graphics/approach.md)에서 시드 두 개의 동선과 풀밭, 첫 관문의 앞뒷면을 함께 비교했습니다.

[검과 탄의 바닥빛](docs/graphics/wet-stone.md)에서 막아야 할 탄과 반사광을 비교했습니다. 훈련장과 바람마루의 검 전환은 `pnpm run play wet-court`와 `pnpm run play wet-field`로 재생할 수 있습니다.

[일곱 장과 열다섯 결투의 출시 점검](docs/graphics/release.md)에서 같은 경로의 변경 전후 화면, 저장 복원 결과와 장별 비용을 확인할 수 있습니다.
