# #398 · 오른쪽 한 걸음과 정지

[모션 참조 지침](motion-reference.md)의 M0–M2 기록이다. **A와 B 모두 독립 검수 대기. #399 잠금 유지.** 현행 기준은 v0.129.5 `78ff462ddaf787190c8dcb0fb8c09d81a64a18c0`이다.

## M0 · 참고한 범위

| 출처 | 관찰 구간 | 관찰 | 적용 가설 | 사용·재배포 | 미확인 |
| --- | --- | --- | --- | --- | --- |
| [AdorkaStock](https://www.adorkastock.com/pose/lunging-with-a-two-handed-sword-pose-reference/) | 양손 검 런지 사진 | 양손은 가깝고 팔꿈치의 굽힘은 서로 다르다 | 갑주 옆모습에서 두 팔과 손잡이의 윤곽을 따로 본다 | 포즈 참조만, 사진 공유 시 저작자 표시 등 조건 확인 | 옆걸음의 시간·검선 |
| [Proko](https://www.proko.com/course-lesson/how-to-draw-gesture) | So what exactly is gesture anyway? | 외곽선과 덩어리 사이의 흐름을 구별한다 | 지지발에서 골반과 흉곽으로 이어지는 곡선을 읽는다 | 설명 참조만, 도판 미수록 | 관절 각도 |
| [Anatomy for Sculptors](https://anatomy4sculptors.com/blog/bony-landmarks-of-the-arm/) | Elbow bony landmarks | 보는 각도에 따라 팔꿈치 안팎의 돌출과 패임이 달라진다 | 견갑 장식과 실제 팔꿈치를 구분해 여러 방향에서 확인한다 | 구조 참조만, 도판 미수록 | 장갑 내부 압력 |
| [CMU 83 변환본](https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871/data/083) | 83_66 · 0–5.59초 | 시작은 거의 정지. 3.3–3.9초 오른발 이동, 4.2초 왼발 상승, 4.8초 양발이 자리 잡은 뒤에도 약 5.4초까지 골반이 더 이동 | 선행발 지지 뒤 반대발을 회수하고 몸통은 늦게 안정 | [배포 안내](https://github.com/una-dinosauria/cmu-mocap/blob/09a07f54f3bbb58797325f009282d0b2048a2871/READMEFIRST.txt)상 연구·상업 사용 허용, 데이터 재배포 없음 | 압력·정확한 접촉 시각 |
| 같은 변환본 | 83_67 · 0–5.62초 | 정지에서 2.4–3.0초 오른발 이동과 골반 하강, 3.3–3.6초 왼발 상승, 3.9초경 양발 안정, 약 4.8초까지 골반 전진 후 작은 변화 | 전진량이 커 순서만 참조 | 위와 동일 | 순수 횡이동·검손 |

[카탈로그](https://motion-database.humanoids.kit.edu/details/motions/1091/)와 구분해 CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu, NSF EIA-0196217)의 Bruce Hahne BVH 변환본을 읽었다. 첫 인공 T 자세 제외 120 Hz 각 672·675개 표본의 양발과 골반 월드 좌표를 시작부터 끝까지 계산했다. 시각은 0.3초 간격과 마지막 표본 기준 근사다. 좌표나 회전을 이식하지 않았다.
