# R2 · 검사 파츠의 독립 조형

> **당시 제작 기록** · 초기 원화에서 자세·검 방향·동작을 따르거나 평가한 부분은 [현행 규칙](../absolute-rebuild.md#조작과-동작의-우선순위)으로 대체했다.

[총괄 #303](https://github.com/SaehwanPark/eotbit/issues/303) · [파츠 #305](https://github.com/SaehwanPark/eotbit/issues/305) · [R1 시트](../r1/README.md#파츠-제작에-사용할-시트) · [원화 여섯 장](../../05_visual-guide.md)

R1 병합본 `b0cc99c`에서 시작했다. Apple M3 Max의 전역 Blender 5.3.1 (6dba84d904e6)에서 시작 파일을 비운 뒤 장면 객체가 0개임을 확인했다. 원래 검사 소스와 다른 [전용 제작 경로](../../../tools/art/rebuild/)의 곡면을 쓴다. 기존 검사 메시나 기하 함수, 동작 데이터를 읽지 않는다.

**[파츠 조형 #315](https://github.com/SaehwanPark/eotbit/pull/315) · 원본 20개를 한 부위씩 검수했다.** 몸에 닿는 바탕 천, 그 위에 거는 판, 편 손과 쥔 손, 자루와 칼날, 목깃과 자락을 각각 열 수 있다. [질주](../../concept-art/saber-sprint.jpeg)와 [세 자세](../../concept-art/saber-keys.jpeg), [방전](../../concept-art/saber-discharge.jpeg)이 형태와 극성의 기준이다. 원화에서 가린 부위는 [확대 시트](../r1/README.md)와 앞뒤 연결을 맞춘 보완 디자인이다. 이 작업에서 직접 만든 메시·재질·제작 코드만 파츠에 들어 있다.

[조립 중 발견한 문제와 수정](../r3/README.md) · [R3 #316](https://github.com/SaehwanPark/eotbit/pull/316). 아래 기록에서 승인을 철회한 리비전과 도판은 실패 원인을 확인하기 위해 남겼다. [원본 목록](parts.sha256)에서 부위마다 마지막으로 승인한 파일을 사용한다.

| 접합부 | 교체한 원본과 검수 |
| --- | --- |
| 가슴과 옆구리 | [몸통 v6](body-v6.png), [흉갑 v9](cuirass-v9.png), [목깃 v4](cowl-v4.png). [흉갑 재조립](../r3/rib-v2.png)과 [옆모습](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/neutral-v3.png)에서 멜빵과 갈비판, 복부의 틈, 목깃의 하중을 봤다. |
| 팔과 손 | [팔꿈치 v4](couter-v4.png), [파지 v6](grasp-v6.png). [전완 위의 겹침](../r3/upper-v2.png)과 [양손과 실제 자루](../r3/palms-v2.png)에서의 접촉을 확인했다. |
| 허리와 등 | [허리띠 v5](belt-v5.png), [망토 v11](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/cloak-v11.png). [뒤 사선](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/neutral-v3.png)에서 주머니 둘이 자락 밖으로 드러난다. |
| 다리와 발 | [바지 v5](trousers-v5.png), [허리판 v4](tasset-v4.png), [대퇴판 v4](cuisse-v4.png), [정강이 v4](greave-v4.png), [장화 v6](boot-v6.png). [하체 조립](../r3/lower-v2.png)에서 골반부터 앞코까지 각 판이 포개지는 순서와 안감을 확인했다. |

## 방향과 크기

- Blender에서 위는 +Z, 앞은 −Y, 인물의 왼쪽은 +X다. 오른쪽 뒤에만 두 주머니가 온다. 검의 가드 가까이는 오른손이 잡는다.
- 전신 v5의 정수리부터 밑창까지 약 668 px를 장비를 입은 키 1.90 m로 정했다. 키는 원화에 없는 보완 치수다. 투구의 정수리에서 턱끝까지 약 0.24 m가 된다. 게임의 플레이어 중심 높이 1.1 m와 기존 충돌 판정은 그대로 둔다.
- 개별 원본은 `art/rebuild/parts/`, 직접 만든 표면 자료는 `art/rebuild/surfaces/`에 분리한다. 시트의 픽셀을 재질로 옮기지 않는다. 정적 조립과 애니메이션은 별도 단계다.

## 파츠별 검수

첫 파츠는 [투구](../r1/helm-v1.json)다. 정면의 이마와 턱, 왼쪽 옆면의 돌출과 관자판, 뒤판의 두 단과 좁은 홈을 확인한다. 재질은 [질주](../../concept-art/saber-sprint.jpeg)와 [극성 시트](../r1/palette-v1.json)의 금속 끝단과 목 주위의 명암 대비를 따른다. 각 절의 통과 표시는 그 부품을 따로 보았을 때의 판정이다.

## 보관본과 대조 절차

[원본과 렌더의 SHA-256](parts.sha256) · [재질 지도 SHA-256](surfaces.sha256). 위는 세 면광원 아래의 Cycles 재질, 아래는 조명·그림자·표면 무늬를 제거한 같은 투영의 기본색이다. 무조명은 판끼리 뚫린 곳이나 뜻하지 않은 끝점을 찾아내는 용도다. [검수 장면](../../../tools/art/rebuild/studio.py)의 카메라와 광원, 복제본은 편집 원본에 저장하지 않는다. 도판 크기는 브라우저 설정과 무관하다.

[각 파츠의 시점](../../../tools/art/rebuild/part.py)은 방위각 0°가 정면, +90°가 인물의 왼쪽이다. 두 번째 각은 카메라가 올려다보는 기울기다. 예컨대 `(39, 8)`은 왼쪽 앞 아래에서 올려다본 방향이고 `(214, -7)`은 오른쪽 뒤 위에서 내려다본 방향이다. 초기 기록에 뒤바뀐 위아래 표기를 실제 카메라 기준으로 정정했다. 기존 도판의 픽셀은 그대로다.

저장소 루트에서 전역 Blender를 쓴다. 다음은 투구의 예다. 각 원본은 독립된 파일이다. 아래 재생 명령은 기존 파일을 덮어쓰지 않는다. 작업용 이미지 경로가 이미 있다면 새로운 리비전 번호를 사용한다.

```sh
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" --background --factory-startup art/rebuild/parts/helm-v5.blend --python-exit-code 1 --python tools/art/rebuild/source_check.py
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/art/rebuild/part.py -- helm 5
```

두 번째 명령은 `.playtest/rebuild/r2/helm-v5.png`를 쓴다. 재질은 [절차식](../../../tools/art/rebuild/surfaces.py)과 함께 보존한다. 한 타일이 0.22 m다. 색은 sRGB, 거칠기와 금속도는 선형 G·B, 접선 법선은 선형 RGB다. 지도가 없는 빈 제작 경로에서는 같은 시드로 생성한다. 시각 검수 후 새 리비전에만 `--source`를 붙여 편집 원본을 만든다. 다시 열어 외부 참조 경로, 좌표와 법선, UV의 유효성, 독립 컬렉션과 편집 기준점을 확인한다. 게임용 GLB와 웨이트 검수는 후속 단계다.

### 투구 v5 · 통과

[편집 원본](../../../art/rebuild/parts/helm-v5.blend) · [새 조형 코드](../../../tools/art/rebuild/helm.py) · [다섯 방향 렌더](helm-v5.png). 폭 0.176 m, 깊이 0.235 m, 높이 0.240 m. 정면, 왼쪽, 뒤, 왼쪽 앞 아래, 오른쪽 뒤 위에서 차례로 본다. 넓어진 정수리 판이 좁아져 이마에서 접히고 아래의 검은 V가 가리개 앞에 남는다. 닳은 관자판의 두 면과 턱을 타고 내려가는 날, 뒤쪽의 겹판 두 단, 그 아래 작은 발광 틈이 구분된다.

첫 렌더에서 안감이 위쪽을 뚫고 목덜미 홈이 떠 있었다. 안감과 홈을 붙인 v2에서도 얼굴판이 이마판을 뚫어 검은 틈을 냈다. v3에서 가리개의 위 폭을 줄이고 좁은 반사와 낡은 강철 결을 살렸다. v4에서 뒤쪽 윗판이 관자 위로 튀어나오는 부분을 걷어냈고, v5에서 관자 받침과 턱 안쪽 덧판을 연결했다. 뒤에서 보이는 아래쪽 빈 곳은 목 자리다. 원화의 질주처럼 몸을 낮췄을 때 목깃이 작은 색선을 가리거나 턱 안쪽과 겹치는지는 R3에서 확인한다.

### 몸통과 목 v3 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/body-v3.blend) · [새 조형 코드](../../../tools/art/rebuild/body.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/body-v3.png). [흉갑 아래의 옆솔기](../r1/cuirass-v1.json)와 [정면·측면](../r1/fighter-v5.json)을 기준으로 했다. 폭 0.390 m의 어깨선이 허리 양쪽에서 좁아지고 앞가슴과 등판의 깊이가 다르다. 흉갑에 가려지는 안쪽 어깨와 목은 보완 디자인이다.

첫 원본에서는 단면 방향이 뒤집혀 안쪽 두께가 솔기를 덮고 허리 주름이 고리처럼 반복됐다. v2에서 단면 방향과 주름의 시작·끝을 바꿨다. v3에서 팔둘레와 허리 솔기를 연결하고 목의 옆솔기를 어깨로 이었다. 옆과 뒤의 접힘이 길이가 다른 사선으로 남고 겨드랑이 아래는 어두운 골로 들어간다. 망토의 목깃과 갑옷이 허리 천을 얼마나 가리는지는 R3에서 확인한다.

### 흉갑과 등판 v5 · R3에서 승인 철회

[첫 몸통 조립](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/rib-v1.png)에서 어깨 위 가죽끈과 옆판의 뜬 틈이 확인됐다. 아래는 단독 검수 당시의 기록이다.

[편집 원본](../../../art/rebuild/parts/cuirass-v5.blend) · [새 조형 코드](../../../tools/art/rebuild/cuirass.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/cuirass-v5.png). [흉갑 시트](../r1/cuirass-v1.json)의 정면에서 가슴에 빛이 갈리는 두 사면과 그 아래로 겹친 두 장, 측면에서 팔을 비운 곡선, 뒤에서 앞보다 짧은 척추판과 가죽 여밈을 대조했다. 양쪽 겨드랑이 아래에서 폭이 0.364 m다. 허리를 감싼 겹판의 간격과 각 핀의 앞뒤 접촉도 원본의 실제 표면에서 확인했다.

가장 큰 오차는 쇄골을 지나는 가죽 끝이 판 위로 뜬 것이었다. v2에서 국소 깊이에 맞추자 옆판의 끝이 가슴을 뚫어 v3에서 몸 쪽으로 감쌌다. v4에서 가슴 중앙의 둥근 반사를 좁은 모서리와 빗면으로 나누고 단을 말았다. v5에서 등판이 정면으로 삐져나온 폭을 줄이고 안쪽 가동핀을 넣었다. 목깃과 만나는 어깨끈, 허리를 숙였을 때의 복부판 사이 간섭은 각각 R3와 R4에서 확인한다.

### 겹견갑 v4 · 통과

[편집 원본](../../../art/rebuild/parts/pauldron-v4.blend) · [새 조형 코드](../../../tools/art/rebuild/pauldron.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/pauldron-v4.png). [견갑 확대](../r1/cuirass-v1.json)와 [질주 원화](../../concept-art/saber-sprint.jpeg)를 기준으로 했다. 좌우가 대칭이라 도판에는 왼쪽을 정면·바깥·뒤·앞 아래·뒤 위에서 보인다. 파일에는 양쪽 모두 들어 있다. 쇄골 쪽 좁은 덧판의 두 테와 작은 앞뒤 리벳, 양 끝이 낮은 덮개의 호, 어깨 바깥으로 펼치는 두 장을 구분했다. 옆 모습에서 쇄골을 향해 열려 있고 앞쪽과 뒤쪽의 높이가 다르다.

v1에서 가동판 앞끝이 떠 있었고 경사가 거꾸로였다. v2에서 앞뒤 끝을 위로 감고 v3에서 아래판의 경사와 안쪽 연결을 고쳤다. v4에서 옆으로 보이던 중앙 패임을 펴고 마디 끝을 살짝 뒤집었다. 덮개와 첫 장, 첫 장과 끝장 사이는 가장 가까운 곳에서 약 6 mm, 10.5 mm다. 각 고정핀이 양쪽 판의 안쪽에 물린다. 팔을 들 때의 중첩과 목깃 간섭은 R4에서 확인한다.

### 허리띠와 주머니 v3 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/belt-v3.blend) · [새 조형 코드](../../../tools/art/rebuild/belt.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/belt-v3.png). [허리·다리 시트](../r1/lower-v2.json)와 [흉갑 아래](../r1/cuirass-v1.json)의 너비와 위치를 정면·인물 오른쪽·등면·오른쪽 뒤에서 확인했다. 42 mm 띠에 실제 관통한 여덟 구멍과 휜 버클 핀을 만들었다. 오른쪽 뒤에만 가죽 덮개와 단추가 있는 주머니 둘을 달았다. 금속의 선명한 반사와 가죽의 둔한 결을 구분했다.

첫 덮개 양옆이 열려 있었고 버클 앞면의 법선이 뒤집혀 있었다. v2에서 고리 시작 단면을 바꾸고 접은 바닥과 옆면을 붙였다. v3에서 옆면 가장자리의 미세한 틈을 덮개 곡률에 맞춰 닫았다. 등쪽 망토 아래 가림과 골반 위 겹침, 달릴 때의 흔들림은 조립 후 확인한다.

### 상완·팔꿈치·전완의 연결 천 v3 · 통과

[편집 원본](../../../art/rebuild/parts/sleeve-v3.blend) · [새 조형 코드](../../../tools/art/rebuild/sleeve.py) · [검수 렌더](sleeve-v3.png). [팔꿈치를 접은 상세와 양팔](../r1/arm-v1.json), [어깨 아래의 색선](../r1/palette-v1.json)을 대조했다. 왼쪽을 정면·바깥·등면·앞 사선·안쪽에서 보인다. 어깨 1.543 m, 팔꿈치 1.290 m, 손목 1.044 m를 기준으로 팔꿈치가 어깨보다 뒤에, 손목은 앞으로 오도록 잡았다. 팔오금에는 모였다가 바깥으로 풀리는 주름을 만들었다.

v1에서는 겨드랑이 천과 솔기 사이가 벌어지고 상완의 색선이 두 모서리에서 끊겼다. v2에서 실제 천의 단면을 따라 솔기와 받침을 붙였다. v3에서 팔꿈치가 접히는 방향으로 크기가 다른 주름을 넣고 긴 색선의 밝기를 목덜미의 작은 틈보다 낮췄다. 이 도판의 검은 천은 전완판의 밑감까지 이어진다. 견갑 아래 가려지는 색선의 길이와 전완판이 덮는 솔기, 변형 시 옷감 압축은 조립과 동작 검수에서 다시 확인한다.

### 팔꿈치 바깥판 v3 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/couter-v3.blend) · [새 조형 코드](../../../tools/art/rebuild/couter.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/couter-v3.png). [팔 시트](../r1/arm-v1.json)의 안쪽 주름을 비워 둔 꺾임과 바깥을 감싸는 판을 기준으로 했다. 왼쪽 팔꿈치를 정면·바깥·등면·정면 아래·등면 위에서 봤다. 중심 능선은 팔꿈치 뼈 쪽으로 기울고, 그 아래 짧은 연결판은 전완을 향한다.

v1에서 양 끝이 뿔처럼 솟고 양쪽 핀이 표면을 뚫었다. v2에서 끝을 접고 핀을 묻었다. v3에서 아래쪽으로 갈수록 두 겹이 파고드는 문제를 고치고 외곽의 가는 쇠테를 하나로 이었다. 연결판과 바깥판 사이 가장 좁은 여유는 2.3 mm이며 핀 양끝은 두 판에 물린다. 전완 위에서 얼마나 덮이는지와 굽혔을 때의 안쪽 여유는 조립과 동작 검수 항목이다.

### 전완판과 손목 고리 v3 · 통과

[편집 원본](../../../art/rebuild/parts/vambrace-v3.blend) · [새 조형 코드](../../../tools/art/rebuild/vambrace.py) · [검수 렌더](vambrace-v3.png). [장갑 위의 전완](../r1/arm-v1.json)과 [검을 당기는 팔](../../concept-art/saber-keys.jpeg)의 흐름을 봤다. 정면에서 팔꿈치 아래의 폭을 키우고 앞쪽 능선이 손목으로 좁아진다. 왼쪽 바깥·뒤·앞 아래·안쪽 위에서 덧판의 휘어진 이음매와 한쪽 고정구를 확인했다.

v1의 긴 능선이 고리를 뚫고 나왔다. v2에서 손목까지 좁아지는 단면과 능선 길이를 줄였다. v3에서 고정구 안쪽에 가죽 안감을 둘러 두 판과 고리를 연결했다. 손등과 마주 보는 안쪽 끝은 높이 약 1.051 m다. 손목을 돌릴 때의 여유와 팔꿈치 덮개 아래의 겹침은 조립에서 확인한다.

### 편 장갑과 손가락 v3 · 통과

[편집 원본](../../../art/rebuild/parts/glove-v3.blend) · [새 조형 코드](../../../tools/art/rebuild/glove.py) · [검수 렌더](glove-v3.png). [장갑 확대](../r1/arm-v1.json)와 [전신의 늘어뜨린 양손](../r1/fighter-v5.json)을 대조했다. 왼손 정면·손등·손바닥·뒤 사선·앞 사선이다. 길이가 다른 네 손가락을 살짝 굽히고 엄지를 벌렸다. 인체 기준에서 손목에서 중지 끝까지 약 19 cm다. 손등판 두 장과 각 마디 덮개가 분리되고 손바닥에는 얇은 솔기가 지나는 손두덩을 남겼다.

v1에서 손끝이 뾰족하고 가죽이 손등판 오른쪽을 뚫었다. v2에서 손끝을 둥글게 감고 마디에 따라 쇠판의 깊이를 바꿨다. v3에서 너클에 네 번 굴곡을 주고 손등판을 고정하는 두 축을 가죽까지 연결했다. 원본은 좌우 합쳐 126개 메시다. 이 손은 자연히 풀어 둔 기준이고 검을 쥔 상태는 따로 본다.

### 검을 쥐는 양손 v4 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/grasp-v4.blend) · [새 조형 코드](../../../tools/art/rebuild/grasp.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/grasp-v4.png). [검 시트 아래의 양손](../r1/blade-v2.json)과 [파지 계약](../../17-saber.md#양손-파지와-이동)을 따랐다. 검을 끼우지 않고 왼손을 가드 쪽 축·손등·손가락 쪽·폼멜 쪽 축·사선 위에서 봤다. 손목에서 손바닥 쪽으로 36.6 mm, 손끝 방향으로 81 mm인 곳에 파지 중심을 잡았다. 양쪽 중심은 원본 컬렉션의 `grip_L`과 `grip_R`에 남겼다. 손잡이 둘레의 보완 치수는 지름 34 mm다.

v1에서는 엄지의 판이 지름 안쪽으로 2.7 mm 파고들었다. v2에서 엄지 끝이 검지 너머로 향하도록 하고 v3에서 꺾임에 따라 판이 뒤집히던 회전축을 바꿨다. v4에서 엄지 끝 가죽이 검지 판을 누른다. 축에서 다섯 손가락의 가죽까지 가장 가까운 거리는 16.2–16.4 mm다. 금속은 바깥에 두고 가죽이 1 mm 안으로 눌리도록 잡았다. 두 손의 실제 0.165 m 간격과 가드·폼멜 여유는 검을 끼운 R3에서 다시 확인한다.

### 골반과 양다리의 바탕 천 v3 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/trousers-v3.blend) · [새 조형 코드](../../../tools/art/rebuild/trousers.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/trousers-v3.png). [허리·다리 v2](../r1/lower-v2.json)와 [중립 전신](../r1/fighter-v5.json)에서 겹판 사이에 드러나는 접힘을 정면·왼쪽·뒤·사선 두 방향에서 봤다. 고관절은 높이 1.035 m, 무릎은 0.629 m, 발목은 0.161 m다. 측면에서 넓적다리 앞, 무릎 뒤와 종아리 뒤에 서로 다른 힘이 걸린다. 사타구니의 안쪽 천은 허리부터 재단선이 맞고 바지 왼쪽과 오른쪽의 주름에는 차이를 뒀다.

처음에는 뒤쪽 골반 아래가 꺾이고 중앙 두 면의 차이가 1.8 mm였다. v2에서 그 점들을 잇고 앉는 부분의 곡률을 고쳤다. v3는 허벅지를 비스듬히 당기는 주름과 소매보다 거친 직물 결을 넣었다. 무릎 뒤의 주름은 보호대 뒤에서 남아야 한다. 허리띠·다리판이 겹친 경계, 벌려 디딜 때 재단선의 연결은 각각 조립과 동작에서 확인한다.

### 골반 양옆의 겹판 v3 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/tasset-v3.blend) · [새 조형 코드](../../../tools/art/rebuild/tasset.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/tasset-v3.png). [하체 시트](../r1/lower-v2.json)에서 허리띠 아래로 비스듬히 늘어진 두 장을 기준으로 했다. 정면과 등면에서 몸통 중앙을 비우고 옆·앞 아래·뒤 위에서는 두 단의 다른 기울기와 한쪽 모서리의 핀을 확인했다.

v1의 뒤쪽 밑판이 짧았다. v2에서 길이를 늘리자 두 판 사이로 검은 핀이 길게 드러났다. v3에서 안팎의 휨과 고정 위치를 따로 바꾸어 두께를 남기고, 판 간격은 가장 가까운 곳에서 3.9 mm다. 앞쪽 가동 범위와 아래에 포개지는 대퇴판의 경계를 조립에서 다시 본다.

### 대퇴 바깥판 v2 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/cuisse-v2.blend) · [새 조형 코드](../../../tools/art/rebuild/cuisse.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/cuisse-v2.png). [질주 원화 뒷다리](../../concept-art/saber-sprint.jpeg)와 [하체 시트 정면·뒤](../r1/lower-v2.json)의 꺾인 선을 봤다. 도판 왼쪽부터 정면·바깥·뒤·사선 두 방향이다. 발광 받침은 곡면에 들어가고 한 줄이 앞쪽 긴 모서리에서 돌아 판 아래로 내려왔다가 뒤쪽에서 짧게 끝난다. 무릎은 덮지 않고 판 끝은 0.782 m까지 내려온다.

v1은 옆에서 완전히 대칭인 뾰족한 끝과 같은 길이의 앞뒤 색선이 보였다. v2에서는 끝을 둥글려 뒤쪽으로 보내고 옆면을 나눈 뒤 질주 원화처럼 뒤에서 보이는 길이를 줄였다. 천과 닿는 곳에 있는 반대쪽 안감은 보완 디자인이다. 겹판이 윗부분을 얼마나 가리는지와 무릎을 든 동안의 가동 범위는 조립 뒤 본다.

### 무릎판과 경첩 v4 · 통과

[편집 원본](../../../art/rebuild/parts/poleyn-v4.blend) · [새 조형 코드](../../../tools/art/rebuild/poleyn.py) · [검수 렌더](poleyn-v4.png). [무릎을 접은 확대](../r1/lower-v2.json)와 [방전 원화](../../concept-art/saber-discharge.jpeg)를 대조했다. 정면의 능선과 가로로 꺾인 빗면, 측면의 볼록한 무릎 덮개 아래 두 장, 등면에서 열린 오금을 확인했다. 앞 아래와 뒤 위에서도 앞판·두 아랫판이 모두 작은 옆 경첩에 걸린다.

v1에서 경첩이 원형 단추처럼 튀어나오고 아랫판이 안쪽으로 파고들었다. v2에서 경첩을 세로로 타원형이 되도록 눕혔다. v3에서 덮개 끝을 줄여 경첩의 겉면을 비웠고 v4에서 그 위의 국소적인 패임을 고쳤다. 판 사이 가장 좁은 간격은 각각 1.6 mm와 2.6 mm다. 앞무릎이 크게 굽혀질 때 아랫판이 정강이판 위로 들어가는지는 조립과 동작에서 다시 확인한다.

### 정강이와 종아리 뒤판 v2 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/greave-v2.blend) · [새 조형 코드](../../../tools/art/rebuild/greave.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/greave-v2.png). [질주하는 뒷발](../../concept-art/saber-sprint.jpeg)과 [하체 등면](../r1/lower-v2.json)을 기준으로 했다. 앞의 가는 쇠 능선과 구부러진 옆 이음매, 뒤의 짧은 덮개와 가는 Y를 따로 만들었다. 정면·옆·뒤·앞 아래·뒤 위에서 봤다. 무릎 아래가 가장 크고 발목으로 내려가며 뒤쪽 살집과 바깥 너비가 서로 다른 비율로 줄어든다.

v1의 뒤쪽 덮개가 양옆에서 본판보다 2.9 mm 이상 떠 있었다. v2에서 두 측면의 휨을 줄이고 덮개 아랫단에 Y의 두 갈래를 넣었다. 중심선은 지상 0.199 m에서 끝난다. 발목 고리와 만나는 지점, 무릎 아래판과 겹치는 상단은 조립 확인 항목이다.

### 양 장화와 밑창 v4 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/boot-v4.blend) · [새 조형 코드](../../../tools/art/rebuild/boot.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/boot-v4.png). [하체 v2](../r1/lower-v2.json)의 옆모습과 구두받침, [질주 원화](../../concept-art/saber-sprint.jpeg)의 든 뒷발을 대조했다. 왼발이 바깥으로 7.5° 돌아간 만큼 검수 시점도 돌려 앞·옆·뒤와 앞 왼쪽 위, 밑면을 보았다. v1은 발목띠가 가죽에서 약 10 mm 뜨고 양 끝이 열렸다. v2의 마개와 v3의 꺾인 코끝을 걷어 내고, 마지막 판의 접선을 따라 금속을 밑창 안쪽으로 말았다. 발목띠와 발등판의 밑면은 가죽에 눌린다. 엄지 쪽이 긴 코, 낮은 굽, 땅에 닿는 뒤축과 앞꿈치 사이의 아치, 세로와 가로로 끊기는 고무 홈이 보인다. 홈 배열은 보완 도판보다 단순하다. 양발의 정지 접점은 일치한다. 굴러서 발을 뗄 때와 착지 때의 무게는 R4에서 다시 본다.

### 검 자루 v2 · 통과

[편집 원본](../../../art/rebuild/parts/hilt-v2.blend) · [새 조형 코드](../../../tools/art/rebuild/hilt.py) · [검수 렌더](hilt-v2.png). [검과 파지 v2](../r1/blade-v2.json)의 수평 확대와 [방전 원화](../../concept-art/saber-discharge.jpeg)에서 두 손 밖으로 보이는 짧은 가드·끝추를 대조했다. 자루를 눕혀 폭이 다 보이는 면, 검날 쪽에서 비스듬히 본 구멍과 가드 뒤, 폼멜 쪽을 보았다. v1에서 감는 방향이 반대였고 감개 끝이 고정쇠 밖에 있었다. v2는 한 줄의 가죽을 14번 감고 두 금속띠 아래에 끝을 눌렀다. 가죽 바깥 지름 약 34 mm와 두 고정핀, 손 가까이의 무광과 끝추의 좁은 반사가 구별된다. 시트 확대보다 가드 양 날개가 길어 보인다. [두 손 간격 165 mm](../../17-saber.md#양손-파지와-이동)를 보존한 채 오른손 엄지와 가드 간섭, 왼손 새끼손가락 아래 여유를 R3에서 다시 본다.

### 백검·흑검의 검날 v2 · 통과

[편집 원본](../../../art/rebuild/parts/radiant-v2.blend) · [새 조형 코드](../../../tools/art/rebuild/radiant.py) · [검수 렌더](radiant-v2.png). [검과 파지 v2](../r1/blade-v2.json)의 수평 전장과 [검 키포즈](../../concept-art/saber-keys.jpeg)의 끝, [방전 원화](../../concept-art/saber-discharge.jpeg)의 심과 테두리를 봤다. 위 두 줄은 자루에서 뻗는 방향을 오른쪽으로 맞춘 발광 재질, 아래 두 줄은 같은 형상의 발광 강도와 음영을 걷어낸 색이다. v1의 검끝에 꺾인 선이 남아 v2에서 곡률을 다듬고 검은 심에는 좁고 흐린 능선을 냈다. [기존 궤적 기준](../../../src/shell/visuals/bladeTrail.ts)에 맞춰 두 손 중앙에서 204 mm 위를 원점으로 1.56 m 뻗는다. 자루 속으로 6 mm 더 들어간다. 양쪽 극성은 같은 심과 뒤집힌 외피의 재질 슬롯 두 개로 바꾼다. 넓은 면은 확대 시트보다 두껍고 키포즈보다 가늘다. 실제 게임에서의 두께, 잔광, 배경 대비와 접촉은 R7·R8에서 평가한다.

### 목깃 v3 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/cowl-v3.blend) · [새 조형 코드](../../../tools/art/rebuild/cowl.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/cowl-v3.png). [망토 v3](../r1/cloak-v3.json) 정면·왼쪽·등면과 [질주 원화](../../concept-art/saber-sprint.jpeg) 뒤 사선을 봤다. 검수 렌더 마지막 칸은 오른쪽 뒤 위에서 목 안쪽까지 내려다본다. v1에서 어깨의 천이 서로 가로질렀고 안쪽 두께에 긴 가시가 났다. v2에서 천 한 장을 접는 방향과 어깨 단면을 바꿔 교차를 풀었다. v3에서 뾰족하던 어깨 끝을 말고 목 뒤 중앙을 눌렀다. 두께까지 적용한 목깃에서 이웃하지 않는 면 사이 교차가 남지 않았다. 무늬 없이 사선 능직과 보풀만 있는 [모직 표면](../../../art/rebuild/surfaces/wool-v2.color.png)이다. 아래 주름은 뒷목보다 가슴에서 깊게 꺾인다. 견갑을 얹은 뒤 아래 주름이 눌릴 폭과 투구 뒤 홈의 노출은 전신에서 볼 부분이다.

### 망토 등판과 자락 v6 · R3에서 승인 철회

[편집 원본](../../../art/rebuild/parts/cloak-v6.blend) · [새 조형 코드](../../../tools/art/rebuild/cloak.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/cloak-v6.png). [망토 v3](../r1/cloak-v3.json)의 앞·옆·뒤와 뒤 오른쪽 위, [질주](../../concept-art/saber-sprint.jpeg)와 [세 자세](../../concept-art/saber-keys.jpeg)의 굵은 사선 주름, [실제 올 확대](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/cloak-v6-hem.png)를 직접 대조했다. v1의 허리가 잘록하고 자락이 빗살처럼 반복됐다. v2의 오른쪽 어깨 안쪽 교차와 등에서 뜬 색선을 찾아 주름의 진행 방향을 고치고 자수 바탕을 실제 천 위에 붙였다. v3의 길게 찌그러진 끝단은 천을 베는 선을 따라 면을 나눴다. v4의 계단 모양 찢김은 경계 교점을 연결해 없앴다. v5의 꺾인 실끝은 길이에 따라 휘도록 했다. v6에는 어깨에서 시작한 사선이 한쪽으로 당겨지고 그 아래 갈라진 천과 가는 실이 이어진다. 가장 긴 갈래는 인물 왼쪽이며 지면 위 약 25 cm에 멈춘다. V의 양끝은 중심보다 높고 어깨로 가늘어진다. 올 확대는 `part.py -- cloak 6 --hem`으로 다시 볼 수 있다. 원화에서는 질주로 거의 수평까지 날린다. 정지한 옆모습이 그에 비해 좁다. 목깃과 연결, 뒤 주머니 노출, 움직일 때의 폭과 무게는 다음 단계에서 확인한다.

### 흉갑과 등판 v9 · 통과

[편집 원본](../../../art/rebuild/parts/cuirass-v9.blend) · [새 조형 코드](../../../tools/art/rebuild/cuirass.py) · [검수 렌더](cuirass-v9.png). [흉갑·견갑 시트](../r1/cuirass-v1.json)와 [몸통 재조립](../r3/rib-v2.png)을 대조했다. v5에 대한 승인을 철회한 뒤 새 [바탕옷](../../../tools/art/rebuild/body.py)의 단면에서 어깨와 갈비 위치를 재고 가죽 여밈을 눌렀다. v6에서는 가슴 능선이 둥글게 뭉개지고 두께를 준 안쪽 면이 좁은 골에서 교차했다. v7에서 외판과 안판을 따로 찍고 잘린 세 변을 말았다. v8에서 중앙 능선과 옆판 안쪽 핀을 되살렸다. 단독 무조명에 보이던 왼쪽 핀의 돌출을 고친 v9에서 앞뒤 고정핀은 각 판 안쪽에서만 곁판에 닿는다. 검수 각도는 초판과 같다. 양옆 갈비판은 바탕옷의 큰 굴곡을 따르고 중앙 판에는 V 양쪽으로 좁은 반사가 있다. 정지 시 옷 위 여밈까지 재승인했다. 팔을 들어 올릴 때 어깨의 접힘은 동작에서 본다.

### 검을 쥐는 양손 v6 · 통과

[편집 원본](../../../art/rebuild/parts/grasp-v6.blend) · [새 조형 코드](../../../tools/art/rebuild/grasp.py) · [검수 렌더](grasp-v6.png). [검 시트](../r1/blade-v2.json) 아래쪽 양손과 [질주](../../concept-art/saber-sprint.jpeg) 오른손의 접촉을 [조립본](../r3/palms-v2.png)에서 다시 봤다. v4의 손바닥이 감개에서 뜬다. v5의 눌린 손바닥 아래로 튀어나온 가로 솔기가 자루 심에 닿았다. v6은 가죽이 접혀 두꺼워진 살집을 1.40 mm 보태고 눌린 솔기 단면의 반경을 0.38 mm로 줄였다. 편 손과 손등 판금, 엄지와 네 손가락의 길이는 유지한다. 양쪽 손바닥, 엄지, 네 손가락의 가죽이 나선 감개에 걸리고 솔기도 단단한 심과 분리된다. 조립 때 가려지는 부분은 [접촉 확인](../../../tools/art/rebuild/handle.py)과 [정적 기록](../r3/README.md#양손과-자루)에 남긴다.

### 허리띠와 주머니 v5 · 통과

[편집 원본](../../../art/rebuild/parts/belt-v5.blend) · [새 조형 코드](../../../tools/art/rebuild/belt.py) · [검수 렌더](belt-v5.png). [하체의 뒷면](../r1/lower-v2.json)과 [질주](../../concept-art/saber-sprint.jpeg)의 허리에서 보이는 두 가죽 덮개를 맞췄다. [전신 v1](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/neutral-v1.png)에서 v3의 바깥 주머니가 허리 갑판과 바지를 파고드는 것을 확인했다. v4는 주머니마다 다른 기울기의 고리를 걸었으나 바깥 단추가 덮개 안으로 숨었다. v5는 가죽의 겉면을 맞춰 두 단추가 보인다. 정면, 오른쪽, 뒤, 오른쪽 뒤 아래에서 봤다. 고리 두 개씩이 띠와 덮개, 가방에 각각 닿고 허리판과 주머니의 교차가 사라졌다. 판을 넘는 쪽이 더 벌어진다. 망토와의 간섭은 망토 재단에서 재검수한다.

### 망토 등판과 자락 v11 · 통과

[편집 원본](../../../art/rebuild/parts/cloak-v11.blend) · [새 조형 코드](../../../tools/art/rebuild/cloak.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/cloak-v11.png). [망토 보완 시트](../r1/cloak-v3.json)와 [전신 뒤·뒤 오른쪽](../r1/fighter-v5.json), [질주](../../concept-art/saber-sprint.jpeg)에서 본 어깨에서 길게 뻗는 주름을 맞췄다. [전신 v1](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/neutral-v1.png)에서 주머니가 드러난 v6을 철회했다. v7에서 어깨와 주머니를 피해 목깃 아래에 자락을 거니 허리가 지나치게 잘록했다. v8–9에서 오른쪽의 골을 펴고 반대편으로 기운 접힘 아래에 긴 갈래를 남겼다. v10에서 펼친 천의 폭에 맞춰 모직의 실 간격을 맞추고 v11의 찢어진 끝은 더 가는 단위로 잘랐다. [밑단과 올](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/cloak-v11-hem.png)은 아래로 꺾여 내려가고 마찰로 염색이 벗겨지는 부분은 `Wear` 정점색에 기록했다. 목깃 안쪽에서만 겹치며, 등 뒤 사선에서 V와 긴 접힘을 함께 볼 수 있다. 안쪽을 여미는 쪽은 시트보다 좁다. 움직일 때의 모양은 별도 판정이다.

### 몸통과 목 v6 · 통과

[편집 원본](../../../art/rebuild/parts/body-v6.blend) · [새 조형 코드](../../../tools/art/rebuild/body.py) · [검수 렌더](body-v6.png). [흉갑 시트의 옆모습과 허리 접힘](../r1/cuirass-v1.json)에 비해 [첫 전신](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/neutral-v1.png)의 복부판 아래가 떠 있었다. 높이 1.298 m, 정중앙에서 왼쪽으로 2 mm인 세로선에서 옷과 판 안쪽 간격이 18.5 mm였다. v4의 덧댄 안감이 띠를 비집고 나와 v5에서 옆구리를 누르고 허리의 접힘을 위로 당겼다. 이에 따라 v6의 소매 둘레 봉제선도 다시 붙였다. 정면·왼쪽·뒤·두 사선에서 볼 때 팔둘레 솔기와 허리에서 올라가는 접힘이 끊기지 않는다. 같은 지점에서 간격은 약 3.2 mm다. 멜빵과 옷은 양쪽에서 닿고 뒤판 아래 숨은 등뼈 쪽 천에는 압착이 있다.

### 골반과 양다리의 바탕 천 v5 · 통과

[편집 원본](../../../art/rebuild/parts/trousers-v5.blend) · [새 조형 코드](../../../tools/art/rebuild/trousers.py) · [검수 렌더](trousers-v5.png). [허리·다리](../r1/lower-v2.json)와 [질주](../../concept-art/saber-sprint.jpeg)의 안쪽 허벅지는 판금과 무릎 사이에서 짧게 접힌다. [하체 v1](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/lower-v1.png)의 바지가 정면에서 평평해 보여 승인을 철회했다. v4는 허리선에서 대퇴 안쪽으로 내려가는 접힘과 무릎 안쪽의 짧은 눌림을 교차시켰다. v5는 버클, 가동판, 무릎 뒤에서 감기는 두께를 줄였다. 정면·왼쪽·뒤·두 사선으로 재검수했다. 선 자세에서는 뒷무릎의 접힘이 가장 크다. 주름을 따라 움직일 때는 별도로 검수한다.

### 골반 양옆의 겹판 v4 · 통과

[편집 원본](../../../art/rebuild/parts/tasset-v4.blend) · [새 조형 코드](../../../tools/art/rebuild/tasset.py) · [검수 렌더](tasset-v4.png). [하체 v1](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/lower-v1.png)에서 [다리 시트](../r1/lower-v2.json)보다 아래판이 크게 벌어지고 뒷모서리는 대퇴판을 뚫었다. v4는 앞끝을 말아 들이고 뒤는 대퇴판 위에 닿을 부분만 살짝 들어 냈다. 왼쪽 정면·옆·뒤와 두 사선에서 윗판 아래로 들어가는 아래판·핀을 다시 봤다. 안쪽 연결핀 둘은 두 판에 닿고 두 판끼리의 최소 여유는 약 1.1 mm다. 대퇴판 v2의 윗말이와 약 1.7 mm의 틈이 있다. 띠 안에 걸리는 위쪽은 옷과 가죽 속으로 들어간다.

### 대퇴 바깥판 v4 · 통과

[편집 원본](../../../art/rebuild/parts/cuisse-v4.blend) · [새 조형 코드](../../../tools/art/rebuild/cuisse.py) · [검수 렌더](cuisse-v4.png). [다리의 바깥면과 색선](../r1/lower-v2.json)을 [첫 하체](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/lower-v1.png)와 나란히 봤다. v2의 대퇴판 안쪽이 허벅지에서 10–25 mm가량 떠 있어 지지할 곳이 없다. v3에서 바지의 단면을 따라 가죽 받침을 덧댔고, v4에서 뒷사선으로 튀어나오던 안감 끝을 안으로 접었다. 정면·왼쪽·등·사선 두 방향에서 아래 끝과 꺾인 색선을 확인했다. 양쪽 모두 받침의 네 테두리는 판금 안쪽에 물리고, 안감은 허벅지에 눌린다. 허리 아래판과 판금 사이에 약 3.5 mm가 남는다.

### 정강이와 종아리 뒤판 v4 · 통과

[편집 원본](../../../art/rebuild/parts/greave-v4.blend) · [새 조형 코드](../../../tools/art/rebuild/greave.py) · [검수 렌더](greave-v4.png). [하체 정면과 옆면](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/lower-v1.png)에서 [무릎 시트](../r1/lower-v2.json)의 두 번째 가동판을 잘랐다. v3은 정강이 위를 V로 낮추고 발목은 고리가 들어가도록 능선을 낮췄지만 가운데 능선이 떨어져 보였다. v4는 앞선이 윗단에서 바로 내려오며 겹치는 옆단과 뒤 덮개 안에 가죽 연결편이 들어간다. 두께가 있는 앞·뒤판과 윗덮개가 겹쳐 보이되 금속 표면끼리 교차하지 않는다. 정면·왼쪽·뒤·양쪽 사선에서 살폈다. 장화의 가죽은 안쪽으로 끼우고 단단한 발목 띠와는 간격을 둔다.

### 양 장화와 밑창 v6 · 통과

[편집 원본](../../../art/rebuild/parts/boot-v6.blend) · [새 조형 코드](../../../tools/art/rebuild/boot.py) · [검수 렌더](boot-v6.png). [다리와 장화](../r1/lower-v2.json), [질주하는 뒷발](../../concept-art/saber-sprint.jpeg), [하체 v1](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/lower-v1.png)의 앞·옆에서 앞코가 높고 발등판 두 장이 한 덩어리로 보였다. v5는 앞코를 낮추고 밑창의 모서리를 둥글게 해 전후의 홈이 서로 다른 방향으로 굽게 했다. v6은 겹치는 발등판 한 장을 들어 안쪽의 간섭을 해소했다. 신발 앞·옆·뒤·앞사선 위·밑면을 확인했다. 각 발에서 앞꿈치와 뒤꿈치의 고무는 모두 높이 0 m에 닿는다. 발목 가죽은 정강이 안쪽에 압착되며 금속 띠는 정강이 앞뒤 판을 관통하지 않는다. 시트에서 보이는 마모는 실제 장화보다 짙다.

### 팔꿈치 바깥판 v4 · 통과

[편집 원본](../../../art/rebuild/parts/couter-v4.blend) · [새 조형 코드](../../../tools/art/rebuild/couter.py) · [검수 렌더](couter-v4.png). [팔꿈치 시트](../r1/arm-v1.json)의 옆과 앞 사선에 맞춰 연결판이 아래로 좁아지며 전완 바깥을 덮도록 했다. [첫 상체](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/upper-v1.png)에서는 전완 윗면이 연결판을 뚫고 지나간다. v4는 팔 바깥 중심을 따라 비대칭으로 휘게 만들었다. 측면에서 드러나는 아래판의 폭이 균일해지고 뒤에서 아래로 갈수록 두 장이 가깝게 포개진다. 안쪽 가죽 받침이 두 파츠에 모두 물리며 가장 가까운 전완판과 연결판 사이에는 약 0.68 mm가 남는다. 위쪽은 팔오금 쪽의 천에 닿는다. 구부린 팔 안쪽의 주름과 판의 분리는 조립 자세에서 본다.

### 목깃 v4 · 통과

[편집 원본](../../../art/rebuild/parts/cowl-v4.blend) · [새 조형 코드](../../../tools/art/rebuild/cowl.py) · [검수 렌더](cowl-v4.png). [전신의 왼쪽 옆모습](../r1/fighter-v5.json)에 비해 [전신 두 번째 조립](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r3/neutral-v2.png)에서 앞의 늘어진 끝이 위로 들린다. [가슴 위의 목깃](../r1/cloak-v3.json)과 대조해 아래로 말려 들어오는 안쪽 끝을 늘이고 앞쪽만 낮췄다. 앞의 가장 낮은 곳은 흉갑 중앙 능선에 눌리고 양옆은 멜빵에 닿는다. 등 쪽에서 내려오는 두꺼운 겹과 목에 감기는 속단은 유지했다. 오른쪽 사선에서 안쪽 구멍을 볼 수 있다.

### #373 · 연결판과 등판 v2 · 개별 통과

[편집 원본](../../../art/rebuild/parts/dorsal-v2.blend) · [등판](../../../tools/art/rebuild/dorsal.py) · [새 판금 도구](../../../tools/art/rebuild/laminate.py) · [조명과 무조명 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/dorsal-v2.png). [후면과 상세 v3](../r1/rear-v3.json)를 따라 목 아래 접은 연결판, 두 가죽 귀와 얕은 등마루, 한 줄의 V, 허리로 좁아지는 두 장을 별도로 조형했다. 앞·옆·뒤와 후방 144°·216°에서 비교했다. v1에서는 허리 두 장 사이에 연결이 빠졌다. v2는 위판 아래의 핀이 다음 판까지 닿는다. 좌우의 밝은 모서리와 중앙의 어두운 면, 가죽 귀와 금속 고정쇠가 구별된다. 목깃과 접하는 깊이와 몸을 비틀 때의 판 사이 간격은 조합과 리그에서 확인한다.

### #373 · 견갑 뒷전 v2 · 개별 통과

[편집 원본](../../../art/rebuild/parts/wings-v2.blend) · [새 조형](../../../tools/art/rebuild/wings.py) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/wings-v2.png). [후면 보완 시트](../r1/rear-v3.json)의 굽은 덮개와 어두운 홈 두 줄, 가동판의 짧은 반사와 고정핀을 왼쪽의 앞·옆·뒤·양 사선에서 확인했다. v1에서는 중간 판 윗전이 바깥 덮개를 가로질렀다. v2는 중간 판 위를 낮추고 덮개의 굽힘을 깊게 해 세 판의 면이 서로 뚫지 않는다. 기존 앞 견갑은 따로 유지한다. 위에서부터 Clavicle, Outer, Inner에 각각 맞춘다. 실제로 팔을 내밀 때의 반응과 목의 여유는 조립 뒤에 본다.

### #373 · 허리 고리와 뒷골반판 v3 · 개별 통과

[편집 원본](../../../art/rebuild/parts/fauld-v3.blend) · [새 조형](../../../tools/art/rebuild/fauld.py) · [조명과 무조명 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/fauld-v3.png). [보완 시트](../r1/rear-v3.json)의 왼쪽은 봉제한 가죽 고리와 짧은 죔쇠로 받치고 오른쪽 위에는 기존 장구가 들어갈 공간을 냈다. v1에서 오른쪽 아래판이 위판을 뚫었다. v2에서는 외측이 수평으로 급히 꺾여 v3에서 각도를 낮추고 핀 아래로 판을 이어 댔다. 앞·옆·뒤와 양 사선에서 중앙 덮개와 좌우 두 겹이 분리된다. 허리의 덮개는 Waist, 좌우판은 각각 HipFlap에 맞춘다. 움직일 때의 가죽띠와 허리 등판 이음은 조립 뒤에 본다.

### #373 · 등판 v3 · 목깃과 허리의 조립 여유

[편집 원본](../../../art/rebuild/parts/dorsal-v3.blend) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/dorsal-v3.png). v2를 목깃·누비옷과 맞춘 첫 조립에서 목 연결판의 양 귀가 목깃 안으로 파고들었다. v3은 목 아래의 모서리를 낮추고 가죽 귀를 줄였다. 허리 두 장은 옆단을 바깥으로 말아 여유를 뒀다. 앞·옆·뒤와 양 사선에서 V 밑의 어두운 면, 아랫판의 틈과 짧은 금속 반사, 상단 좌우의 가죽과 리벳이 구별된다. 아래 두 판은 한꺼번에 Spine을 따른다. 실제 골반과의 연결은 조립과 움직임에서 본다.

### #373 · 견갑 뒷전 v3 · 기존 덮개에 맞춘 뒤판

[편집 원본](../../../art/rebuild/parts/wings-v3.blend) · [검수 렌더](https://github.com/SaehwanPark/eotbit/blob/f8194f9a37a9c4ff8f17b4a2ae17d35c9dac0355/docs/graphics/r2/wings-v3.png). v2를 덧대니 둥근 기존 덮개가 뒤판을 가로질렀다. 능선을 높이고 안쪽 쇠띠를 새 가장자리에 붙였다. 두 작은 판은 윗전을 낮추고 모서리를 바깥으로 말았다. 앞·옆·뒤와 양 사선에서 세 귀의 경사와 어두운 띠가 읽힌다. 세 장은 아래의 기존 견갑 각 판에 따로 고정하므로 단독으로 보면 틈이 있다. 중립 조합에서 원래 금속판을 뚫는 면은 사라졌으며 핀은 안쪽에 걸린다. 팔을 앞으로 낼 때 소매와 덮개의 관계는 따로 확인한다.

### #373 · 허리 고리와 뒷골반판 v4 · 주머니 밑의 턱

[편집 원본](../../../art/rebuild/parts/fauld-v4.blend) · [검수 렌더](fauld-v4.png). 첫 조립에서 v3의 오른쪽 윗전이 작은 가방 바닥을 뚫고 두 아래판 안쪽에 바지가 닿았다. v4는 오른쪽 가방 밑에 턱을 파고 아래판을 더 깊게 굽혔다. 이제 위판은 허리띠 바로 아래에 걸려 Waist를 따라가고 아래판만 HipFlap과 함께 움직인다. 앞·옆·뒤와 양 사선에서 길이가 다른 두 날개와 왼쪽 고리가 드러난다. 긴 고정핀은 아래판으로 들어가며 두 판의 금속면은 분리된다.

### #373 · 등판 v4 · 회전하는 옆구리

[편집 원본](../../../art/rebuild/parts/dorsal-v4.blend) · [검수 렌더](dorsal-v4.png). v3은 팔을 모은 정지에서는 맞았지만 첫 베기 끝의 정적 조합에서 옆구리판과 부딪혔다. 가드에서는 윗판과 허리판의 구석이 겹쳤다. 허리판 윗전을 짧게 오려 안쪽으로 좁히고 핀을 중앙으로 옮겼다. 옆과 사선에서 짧은 틈이 보이고, 뒤에서는 두 핀이 위판 아래에 걸린다. 좌우로 비틀 공간을 얻으면서 허리 두 판의 Spine 부착과 가슴 윗판의 Rib 부착을 유지했다.

### #373 · 견갑 뒷전 v4 · 팔을 모을 때의 여유

[편집 원본](../../../art/rebuild/parts/wings-v4.blend) · [검수 렌더](wings-v4.png). v3의 가장 아래쪽 판 바깥 모퉁이가 첫 베기 도중 기존 중간 판에 걸렸다. 아래판 바깥쪽 윗전을 7 mm 더 낮췄다. 정면과 뒤, 측면과 양 사선에서 덮개 아래로 물러나는 중간 판, 그 밑에 보이는 작은 판과 고정핀이 분리된다. 단계마다 앞 견갑과 같은 축을 따른다.
