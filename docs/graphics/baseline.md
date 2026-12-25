# G02 · 화면 비교를 위한 로컬 실측

게임 780f122, 측정 도구 ec646cd. Apple M3 Max 40코어 GPU, 내장 Liquid Retina XDR, Chrome 159.0.8154.113 (ANGLE Metal), 전원·창·디스플레이 설정 변경 없이 직렬로 실행했다. DPR 1, 기본 PCF 그림자와 선택적 Bloom·FXAA, 시드 2026. OS의 가변 주사율을 고정했다고 가정하지 않는다. 워밍업 60개 requestAnimationFrame 간격의 중앙값을 역수로 바꿔 주기를 확인한다. 다른 기기나 배포 파일 전송 성능으로 일반화하지 않는다.

## 같은 조건에서 재기

```sh
pnpm install --frozen-lockfile
for height in 720 1080; do
  export EOTBIT_HEIGHT=$height
  for round in 1 2 3; do
    pnpm run profile 30 shots
    pnpm run profile 30 duel
    pnpm run profile 30 field main-route
    pnpm run profile:saber saber-monolith
  done
done
unset EOTBIT_HEIGHT
```

- [profile](../../tools/play/profile.ts)은 예열 5초 뒤 30초를 잰다. 300발은 정면 두 레인, duel은 회복 보상 두 번 이후 [600틱 막기·유도탄 반복](../../tools/play/profileInput.ts)이다. 이 부하만으로 근접 공방을 판단하기 어려워 선돌지기 반격을 따로 잰다. field는 본선 첫 30초만 포함한다. 시작 전 그림은 scene.png, 필드 종료는 last.png, 원시 간격과 GC·자원은 콘솔에 표시한 .playtest/profile-…/result.json에 있다.
- [profile:saber](../../tools/play/saberProfile.ts)는 저장과 입력으로 3451틱까지 진행한 뒤 350ms 대기하고 3811까지 빔·돌격·쳐내기·근접 3격을 잰다. 효과음 검사를 병행하며 한 실행에 한 줄의 JSON을 남긴다. V8 추적은 이 구간에 포함하지 않는다. [정지 화면 및 이벤트](../20-graphics-evidence.md)를 같은 틱으로 대조한다.
- readyMs는 로컬 개발 서버 탐색 시작부터 제어기가 렌더를 한 번 이상 확인한 시각이다. 다운로드 전용 시간이나 GPU 완료 시간은 아니다. [CDP](../../tools/play/trace.ts)의 V8 사용 힙은 5초 간격 및 시작과 끝을 표본으로 삼아 실제 순간 최고치보다 작을 수 있다. Three.js의 텍스처와 지오메트리는 객체 수다. 통합 메모리에서 VRAM 바이트는 분리하지 않는다. framesOver100은 **드로콜** 100 초과 수다.

## 후보 제작 전 허용치

동일 기기와 해상도에서 세 번 모두 평균 60fps 이상, p95 ≤16.7ms, 25ms 초과는 프레임의 0.5% 이하, 드로콜 100 이하. 300탄 유지, 화면 숨김·페이지 오류 없음, 경고와 판정 보존이 필수다. 동일 설정의 직전 채택본에 비해 세 실행 중앙값 기준 기동 +250ms, 힙 표본 최고 +12MiB를 한도로 둔다. 선돌지기는 힙 대신 반복 진입 시 객체 수와 필드 힙을 함께 확인한다. 메모리 증가가 계속되면 절대값에 관계없이 탈락이다.

| 장면 | 최대 드로콜 | 끝 텍스처 | 끝 지오메트리 |
|---|---:|---:|---:|
| 300탄 | 60 | 32 | 64 |
| 훈련장 교전 | 70 | 32 | 64 |
| 본선 이동 | 100 | 52 | 100 |
| 선돌지기 | 90 | 52 | 100 |

화면은 같은 초기 저장·카메라·입력·틱의 Chrome 재생으로, 속도는 창 모드로 구분한다. 좁은 구간 비교에는 같은 구간을 세 번 재생한다. 30초 비교와 다른 길이의 결과는 따로 표시한다.
