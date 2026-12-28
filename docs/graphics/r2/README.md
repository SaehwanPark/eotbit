# R2 · 검사 파츠의 독립 조형

[총괄 #303](https://github.com/SaehwanPark/eotbit/issues/303) · [파츠 #305](https://github.com/SaehwanPark/eotbit/issues/305) · [R1 시트](../r1/README.md#파츠-제작에-사용할-시트) · [원화 여섯 장](../../05_visual-guide.md)

R1 병합본 `b0cc99c`에서 시작했다. Apple M3 Max의 전역 Blender 5.3.1 (6dba84d904e6)에서 시작 파일을 비운 뒤 장면 객체가 0개임을 확인했다. 원래 검사 소스와 다른 [전용 제작 경로](../../../tools/art/rebuild/)의 곡면을 쓴다. 기존 검사 메시나 기하 함수, 동작 데이터를 읽지 않는다.

## 방향과 크기

- Blender에서 위는 +Z, 앞은 −Y, 인물의 왼쪽은 +X다. 오른쪽 뒤에만 두 주머니가 온다. 검의 가드 가까이는 오른손이 잡는다.
- 전신 v5의 정수리부터 밑창까지 약 668 px를 장비를 입은 키 1.90 m로 정했다. 키는 원화에 없는 보완 치수다. 투구의 정수리에서 턱끝까지 약 0.24 m가 된다. 게임의 플레이어 중심 높이 1.1 m와 기존 충돌 판정은 그대로 둔다.
- 개별 원본은 `art/rebuild/parts/`, 직접 만든 표면 자료는 `art/rebuild/surfaces/`에 분리한다. 시트의 픽셀을 재질로 옮기지 않는다. 정적 조립과 애니메이션은 별도 단계다.

## 파츠별 검수

첫 파츠는 [투구](../r1/helm-v1.json)다. 정면의 이마와 턱, 왼쪽 옆면의 돌출과 관자판, 뒤판의 두 단과 좁은 홈을 확인한다. 재질은 [질주](../../concept-art/saber-sprint.jpeg)와 [극성 시트](../r1/palette-v1.json)의 금속 끝단과 목 주위의 명암 대비를 따른다. 검수 전인 파츠는 통과로 처리하지 않는다.

## 보관본과 대조 절차

[원본과 렌더의 SHA-256](parts.sha256) · [재질 지도 SHA-256](surfaces.sha256). 위는 세 면광원 아래의 Cycles 재질, 아래는 조명·그림자·표면 무늬를 제거한 같은 투영의 기본색이다. 무조명은 판끼리 뚫린 곳이나 뜻하지 않은 끝점을 찾아내는 용도다. [검수 장면](../../../tools/art/rebuild/studio.py)의 카메라와 광원, 복제본은 편집 원본에 저장하지 않는다. 도판 크기는 브라우저 설정과 무관하다.

저장소 루트에서 전역 Blender를 쓴다. 다음은 투구의 예다. 각 원본은 독립된 파일이다. 아래 재생 명령은 기존 파일을 덮어쓰지 않는다. 작업용 이미지 경로가 이미 있다면 새로운 리비전 번호를 사용한다.

```sh
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" --background --factory-startup art/rebuild/parts/helm-v5.blend --python-exit-code 1 --python tools/art/rebuild/source_check.py
"$BLENDER" --background --factory-startup --python-exit-code 1 --python tools/art/rebuild/part.py -- helm 5
```

두 번째 명령은 `.playtest/rebuild/r2/helm-v5.png`를 쓴다. 재질은 [절차식](../../../tools/art/rebuild/surfaces.py)과 함께 보존한다. 한 타일이 0.22 m다. 색은 sRGB, 거칠기와 금속도는 선형 G·B, 접선 법선은 선형 RGB다. 지도가 없는 빈 제작 경로에서는 같은 시드로 생성한다. 시각 검수 후 새 리비전에만 `--source`를 붙여 편집 원본을 만든다. 다시 열어 외부 참조 경로, 좌표와 법선, UV의 유효성, 독립 컬렉션과 편집 기준점을 확인한다. 게임용 GLB와 웨이트 검수는 후속 단계다.

### 투구 v5 · 통과

[편집 원본](../../../art/rebuild/parts/helm-v5.blend) · [새 조형 코드](../../../tools/art/rebuild/helm.py) · [다섯 방향 렌더](helm-v5.png). 폭 0.176 m, 깊이 0.235 m, 높이 0.240 m. 정면, 왼쪽, 뒤, 왼쪽 앞 사선, 오른쪽 뒤 아래에서 차례로 본다. 넓어진 정수리 판이 좁아져 이마에서 접히고 아래의 검은 V가 가리개 앞에 남는다. 닳은 관자판의 두 면과 턱을 타고 내려가는 날, 뒤쪽의 겹판 두 단, 그 아래 작은 발광 틈이 구분된다.

첫 렌더에서 안감이 위쪽을 뚫고 목덜미 홈이 떠 있었다. 안감과 홈을 붙인 v2에서도 얼굴판이 이마판을 뚫어 검은 틈을 냈다. v3에서 가리개의 위 폭을 줄이고 좁은 반사와 낡은 강철 결을 살렸다. v4에서 뒤쪽 윗판이 관자 위로 튀어나오는 부분을 걷어냈고, v5에서 관자 받침과 턱 안쪽 덧판을 연결했다. 뒤에서 보이는 아래쪽 빈 곳은 목 자리다. 원화의 질주처럼 몸을 낮췄을 때 목깃이 작은 색선을 가리거나 턱 안쪽과 겹치는지는 R3에서 확인한다.
