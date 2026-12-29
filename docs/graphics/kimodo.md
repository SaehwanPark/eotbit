# 검사 전신 모션 · 옆걸음 한 걸음과 정지

2026-12-29 · 기준 `dce7a8c` · [로드맵](../03_roadmap-and-implementation-notes.md) · [조작과 동작](absolute-rebuild.md#조작과-동작의-우선순위) · [성능 이력](../performance.md)

**감사 결과** · 리그 왕복 검증부터 가능하다. Kimodo 생성과 배포는 미확인이다. 이번 감사는 공개 문서·코드·메타데이터와 로컬 환경·배포 GLB를 읽었다. 설치, 추론, 리타기팅, 플레이 및 채택은 하지 않았다. Dot 검수 뒤 별도 Astra 세션에서 [#398 오프라인 검증](https://github.com/SaehwanPark/eotbit/issues/398) → [#399 실게임 비교](https://github.com/SaehwanPark/eotbit/issues/399) 순으로 진행한다. 초기 원화와 파생 시트는 디자인과 분위기에만 사용한다. 기존 모션은 비교용이며 자세나 제작 원본으로 쓰지 않는다.

## 사용과 배포를 나눠 확인한다

| 구성 | 공개 근거와 판정 |
| --- | --- |
| 제작 코드 | [Kimodo](https://github.com/nv-tlabs/kimodo/blob/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/LICENSE)와 [SOMA-X](https://github.com/NVlabs/SOMA-X#license) 코드는 Apache-2.0이다. 재배포 시 라이선스·고지·변경 표시를 검토한다. 선택 의존성과 별도 신체 모델·메시·데이터 권리는 분리한다. 이 작업은 자체 캐릭터만 사용한다. |
| 동작 가중치 | [NVIDIA 카드](https://huggingface.co/nvidia/Kimodo-SOMA-RP-v1.2)에서 상용 사용 가능, 공개 메타데이터상 비게이트다. [Open Model License §1–3](https://www.nvidia.com/en-us/agreements/enterprise-software/nvidia-open-model-license/)상 출력은 파생 모델에서 제외되며 NVIDIA는 출력 소유권을 주장하지 않는다. 이용자에게 후속 사용 책임이 있다. 모델 재배포 조건을 출력에 자동 적용하지 않는다. 학습 데이터·예제나 다른 모델의 허가로 확대하지 않는다. |
| 인코더 | [기본 로더](https://github.com/nv-tlabs/kimodo/blob/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/kimodo/model/load_model.py)의 McGill LLM2Vec [MNTP](https://huggingface.co/McGill-NLP/LLM2Vec-Meta-Llama-3-8B-Instruct-mntp)와 [supervised](https://huggingface.co/McGill-NLP/LLM2Vec-Meta-Llama-3-8B-Instruct-mntp-supervised) 카드 표기는 각각 MIT다. [Meta-Llama-3-8B-Instruct](https://huggingface.co/meta-llama/Meta-Llama-3-8B-Instruct)는 별도 승인과 Llama 3 Community License·허용 사용 정책이 필요하다. 자료·파생물이나 이를 사용하는 제품/서비스 제공 시 계약·표시(Built with Meta Llama 3)와 자료 사본의 Notice 조건, 대규모 사업자 조건, 타 LLM 개선 제한을 확인한다. 기존 계정 승인과 오프라인 베이크만 포함하는 게임의 표시 의무는 미확인이다. |
| 선택 확장 | [kimodo_motion 2.0.0](https://github.com/atticus-lv/kimodo_motion/blob/main/blender_manifest.toml)은 GPL-3.0-or-later, [런타임 포크](https://github.com/atticus-lv/kimodo/blob/598fee96ca39bff9403db652d756d9046f089fc3/LICENSE)는 Apache-2.0이다. 확장 배포 시 GPL 소스 제공 등 별도 검토가 필요하다. 확장·스크립트를 게임에 포함하지 않는다. |

출하 후보는 자체 리그용 변환 트랙뿐이다. 모델·인코더·임베딩·외부 리그·코드·원본 NPZ를 번들에 넣지 않는다. 고정 리비전별 조건, 출처, 입력 권리, 수정 과정, 최종 파일 해시와 필요한 크레딧을 기록한다. 접근·사용 근거가 없으면 생성 전, 출력 권리·표시가 불명확하면 공유·통합 전에 중단한다. 토큰 요청·검색·저장·공유·로그, 신규 로그인·권한 요청·약관 수락, 비공식 미러, 원자료 업로드, 다른 머신·클라우드·결제는 금지한다.

## 로컬 가능성

- Apple M3 Max arm64, macOS 27.3, 통합 메모리 64 GiB, 감사 시 디스크 가용 346 GiB. Blender 5.3.1, uv, 기본 Python 3.13.3(torch 모듈 없음), 별도 3.11·3.12 확인. PATH에 cmake 없음. [공식 설치](https://research.nvidia.com/labs/sil/projects/kimodo/docs/getting_started/installation.html)는 Linux 중심, Python 3.10 예시다. [빌드](https://github.com/nv-tlabs/kimodo/blob/main/setup.py)의 MotionCorrection 네이티브 확장도 확인 대상이다.
- [공식 안내](https://github.com/nv-tlabs/kimodo)는 GPU 전체 약 17 GB VRAM, 인코더 CPU 배치 시 GPU 3 GB 미만을 제시한다. [모델 저장소](https://huggingface.co/api/models/nvidia/Kimodo-SOMA-RP-v1.2) 약 1.13 GB와 [인코더 약 16 GB](https://github.com/atticus-lv/kimodo_motion)는 크기 참고값이다. 캐시·빌드·중간 텐서·Blender까지 포함한 피크와 통합 메모리 적합성은 실측 전 미정이다.
- [공식 CLI](https://github.com/nv-tlabs/kimodo/blob/e1c219c99b4b94ba48be1fb6a1cbc64ecee4c954/kimodo/scripts/generate.py)는 CUDA 또는 CPU를 고른다. [비공식 포크 CLI](https://github.com/atticus-lv/kimodo/blob/598fee96ca39bff9403db652d756d9046f089fc3/kimodo/scripts/generate.py)는 MPS 선택이 가능하지만 [등록 목록](https://github.com/atticus-lv/kimodo/blob/598fee96ca39bff9403db652d756d9046f089fc3/kimodo/model/registry.py)은 SOMA-RP v1·v1.1까지다. Blender 5.0+와 권장 32 GB를 충족해도 v1.2 호환을 보장하지 않는다. 원클릭 설치·자동 버전 대체는 사용하지 않는다.

## #398 · 오프라인에서 한 걸음 검증

1. **첫 구현은 바인드 왕복이다.** [편집 원본](../../art/rebuild/fighter/windrise-armour-v2.blend)의 작업 복사본과 [장면 목록](../../src/shell/visuals/sceneFiles.json)의 fighter인 [배포 GLB](../../public/assets/windrise-armour.glb)를 대조한다. 배포 JSON은 스킨 1개, 관절 38개, 애니메이션 9개다. 이름이 아닌 고유 `windJoint`와 `windBind`로 대응표를 만들고 합성 T자 → 오른발만 들기 → 양발 정지를 내보내 다시 읽는다. [제작 좌표](../../src/shell/visuals/windrise/pose.ts)는 m, +X 왼쪽, −Y 전방, +Z 위다. Three 변환은 (−x,z,y)다. 바인드·좌우·스케일·정면·검 소켓과 고정한 왼발이 수치 오차 내에서 보존돼야 한다. 이 검증은 접근 권한과 독립적이다.
2. **실행 경로를 증명한다.** 권한과 설치 범위 확인 후 격리 환경에서 [공식 모델 목록](https://github.com/nv-tlabs/kimodo/blob/main/kimodo/model/registry.py)과 정확한 `nvidia/Kimodo-SOMA-RP-v1.2` 리비전 `0e3c89024d896064b6851201373f7834784a386b`을 고정한다. [설정](https://huggingface.co/nvidia/Kimodo-SOMA-RP-v1.2/blob/main/config.yaml)은 30 fps다. torch.backends.mps의 is_built·is_available과 소형 텐서 연산부터 확인한다. 공식 API에서 명시적 MPS 장치 전달 가능 여부, 로컬 CPU 인코더, 제약 추론 1개, 후처리와 NPZ 저장까지 실제 장치·폴백·메모리 압력·유한값을 기록한다. MPS 실패 시 같은 Mac의 공식 CPU 경로만 별도 판정한다. 접근 불가·버전 불일치·메모리 압박·후처리 실패면 중단한다. 독립 수작업 키프레임은 별도 대안이며 Kimodo 성공으로 세지 않는다.
3. **오른쪽으로 한 걸음만 만든다.** 시작·끝 양발 지지 자세를 새로 잡고 왼발 하중 → 오른발 이지·착지 → 오른쪽 하중 수용 → 왼발 회수와 제동 → 잔동작 순으로 만든다. 예시 프롬프트는 “Face forward, hold a two-handed sword low to your right, take one controlled sidestep right and settle.” 시작·끝 전신, 손발 위치·회전과 수평 경로를 제약한다. 이동 거리는 같은 D 입력의 게임 변위를 사용한다. 시드·길이·제약·모델 해시와 접촉 구간을 로컬에 남긴다.
4. **시간과 하중을 옮긴다.** [공식 출력](https://research.nvidia.com/labs/sil/projects/kimodo/docs/user_guide/output_formats.html)은 내부 SOMA 30관절에서 NPZ 77관절(T자, m)로 확장한다. 기본 BVH는 BONES-SEED 자세와 cm라 혼용하지 않는다. 부모 기준 휴식 회전 차를 보정하고 골반→Pelvis, 척추→Waist/Spine/Rib, 머리→Head, 다리→Thigh/Shin/Foot, 어깨·팔→Clavicle/Sleeve/Forearm의 목표를 잡는다. 손목·발끝은 제약점으로 쓰고 장갑·갑주 보조 관절은 현행 맞춤을 따른다. 초 단위로 위치 보간·최단 회전 SLERP를 적용해 60 Hz로 샘플링한다. 길이와 접촉 경계 오차는 한 틱 이내로 제안한다.
5. **루트와 접촉을 분리한다.** 월드 수평 궤적과 진행 방위를 별도 보관하고 WindRoot에서 제거한다. 골반의 상대 흔들림·높이·비틀림은 보존한다. 월드 변위를 한 번 복원해 지지 구간 발뒤꿈치·앞꿈치의 고정점을 잡고 발 구름에 맞춰 전환한다. 다리 길이와 무릎 방향을 유지하며 골반을 먼저 보정한다. Sword 로컬 Y의 Hand_R +0.0825 m(날 쪽), Hand_L −0.0825 m(폼멜 쪽), Blade +0.204 m를 유지한다. 손은 Sword 자식이다. 검 하나를 기준으로 양팔 IK와 팔꿈치 방향을 풀고 손목을 꺾어 도달 거리를 메우지 않는다.
6. **베이크 후 다시 검사한다.** 별도 GLB 클립을 재수입해 매 틱 소켓 위치 오차, 지지점 최대 수평 이동·바닥 관통과 끝의 잔류 변위를 기록한다. 초기 제안 한계는 각각 손 5 mm, 고정 지지점 10 mm, 관통 5 mm, 루트 누적 이동 0이다. 발 구름 중에는 실제 고정점만 잰다. 원속도에서 골반→흉곽→어깨 하중, 정지·이동 검끝 우하, 장갑 접촉과 제동을 본다. 수치 안에서도 떠 보임·미끄러짐·팔꿈치 뒤집힘·갑주 관통·끝 튐이 보이면 보정한다. 미확인 상태로 다음 단계에 넘기지 않는다.

## #399 · 플레이어가 보는 화면에서 판정

[World](../../src/simulation/worldRuntime.ts)가 이동과 정면을 정한다. [actor](../../src/shell/visuals/windrise/actor.ts)는 world.x/ground/z와 −face를 루트에 적용한다. [WindMotion.step](../../src/shell/visuals/windrise/motion.ts)은 같은 틱 결과를 재사용하고 [skin.apply](../../src/shell/visuals/windrise/skin.ts)는 matrixAutoUpdate를 끈 뼈에 매번 행렬을 쓴다. 독립 AnimationMixer를 덧붙이면 덮어쓰기 위험이 있다.

- Three.js에서 베이크 트랙을 틱별로 읽어 지상 LOCOMOTION의 해당 방향 한 걸음과 제동에만 `steps.pose` 결과와 같은 Pose로 변환한다. seat/hips/ribs/look, feet, grip/sword와 팔 목표를 연결한다. support → groundFeet → settle → [fit](../../src/shell/visuals/windrise/fit.ts)과 [팔 보정](../../src/shell/visuals/windrise/arms.ts)을 거쳐 최종 Frames를 한 번 적용한다. 접지·IK 중복 보정은 최종 관절 잔차로 검출한다. Rib/Sword 이펙트·발소리·피격·공격 시점은 보존한다. 반대 방향은 현행을 유지하고 손까지 좌우 반전하지 않는다.
- [표준 플레이](../contributing/engineering.md#표준-플레이) 하나만 사용한다. Playwright 창 없는 Chromium, 물리 출력 음소거, 1280×720 DPR 1 High로 `EOTBIT_HEIGHT=720`을 지정한다. [공통 장면](../contributing/current-assets.md)의 새 프로필 → / → 새 게임 → 보통 → 바람마루에서 windgap과 현재 장비를 확인한다. 애셋·로더 변경 시 `pnpm run test:models`로 파일 계약도 확인한다. 성능 수치는 비차단이며 청취는 미확인이다.
- 예시 입력은 시드 2026, 조작 가능 후 대기 30틱 → D 6틱 → 해제 60틱이다. 실제 한 걸음 길이에 맞춰 비교 전 입력을 확정한다. 동일 빌드 조건·입력·후방 카메라에서 현행과 후보의 원속도 영상을 동기화한다. A/D 반전·연속 보폭·급해제·표적 고정 전환·사이드 대시 도중 시점 변경·막기·점프·첫 베기와 회수로 중단 경계를 확인한다. 자유 이동 정면은 시점, 고정은 표적, 대시 궤적은 발동각을 따른다.
- 같은 틱의 위치·정면·전투 판정·이벤트가 일치하고 #398의 접촉과 검선이 유지돼야 한다. 진입·착지·제동·회수별로 현행과 후보의 차이를 기록한다. 원속도에서 체중 이동과 멈춤이 분명히 자연스러워질 때만 채택한다. 동률·회귀·미확인이면 현행을 유지한다. 추가 동작 확대와 #303·#311 절대 미감 인수는 별도다. W 5 m/s 조깅은 걷기 증거가 아니다.
