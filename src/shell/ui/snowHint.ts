import type { World } from '../../simulation/worldRuntime';

export function snowHint(world: World) {
  const { tick, x, z, field, campaign } = world;
  const snow = field!.snow!,
    data = campaign!.data,
    done = data.seals ?? [];
  if (field!.monolith.active) return '서리종   ·   종의 빛과 같은 칼로 지면파 막기';
  const end = field!.eclipse;
  if (end.active) {
    if (tick - end.mistakeAt < 90 && end.reflectionAt <= end.mistakeAt)
      return '분신이 깨졌습니다   ·   다음 반사를 기다리세요';
    if (end.drones.some((d) => d.hp > 0)) return '거울과 발밑 문양이 같은 검사에게 반격';
    return '';
  }
  if (campaign!.nearby(world) || z < -130) return '';
  if (tick - snow.lastSeal < 85)
    return '봉인 해제   ·   ' + done.length + ' / 3   ·   중앙 종루로 복귀';
  if (tick - snow.lastMistake < 58)
    return x > 70 ? '흰칼로 봉인석을 밝히세요' : '문양이 꺼졌습니다   ·   처음부터';
  const key = snow.nearby(world);
  if (x < -32) {
    if (done.includes('reflection')) return '반사 완료   ·   중앙 종루로';
    if (key === 'reset') return 'Q  ·  손잡이로 두 거울 초기화';
    if (typeof key === 'number') return 'Q  ·  ' + (key + 1) + '번 거울 90° 회전';
    return '광선을 두 번 꺾어 봉인석에 연결   ·   거울 옆에서 Q';
  }
  if (x > 30) {
    if (key === 'switch' && !done.includes('switch')) return 'Q   ·   흰칼로 봉인석 점화';
    return done.includes('switch')
      ? '복귀   ·   검은 다리 → 고정석 → 흰 다리'
      : '흰 다리 → 고정석에서 Shift → 검은 다리';
  }
  if (z > 15) {
    if (done.includes('chime')) return '공명 완료   ·   입구를 지나 중앙 종루로';
    return '○   ◇   ○     비석 옆에서 Q로 검 색 전달   ·   ' + snow.note + ' / 3';
  }
  if (done.length === 3 && data.bosses.monolith) return '신전 문 개방   ·   설벽 길로';
  if (done.length >= 2 && !data.bosses.monolith) return '서리종이 깨어났습니다   ·   중앙 종루로';
  if (z < -85) return '신전 봉인   ·   서리종과 세 유적을 모두 마치세요';
  return (
    '서쪽 반사 ' +
    (done.includes('reflection') ? '◆' : '◇') +
    '     동쪽 전환 ' +
    (done.includes('switch') ? '▲' : '△') +
    '     입구 뒤 공명 ' +
    (done.includes('chime') ? '●' : '○')
  );
}
