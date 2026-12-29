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
