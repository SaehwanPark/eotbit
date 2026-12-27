import { Matrix4, MeshStandardMaterial, Object3D, TorusGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Facets } from './facets';
import { weather } from './grain';

// 발사구의 안지름을 비운 채 고정된 받침 뒤로 가동 날개가 들어간다.
// 하얀 드론도 뿌리는 어둡게 두어 역광에서 얇은 판 두께가 남는다.
export function droneJoint(black: boolean) {
  const mount = new Facets(true),
    plates = new Facets(true);
  const shell = black ? 0x506570 : 0xa1bcc4;
  const lip = black ? 0x8799a3 : 0xe1ece8;
  const cut = new RoundedBoxGeometry(1, 1, 1, 2, 0.16);
  const seat = new TorusGeometry(0.543, 0.064, 12, 48);
  mount.stamp(seat, new Matrix4().makeTranslation(0, 0, 0.108), 0x233643);
  const pose = new Object3D();
  for (let i = 0; i < 4; i++) {
    const angle = ((i + 0.5) * Math.PI) / 2;
    const forward = i === 0 ? 0.055 : i === 2 ? -0.025 : 0;
    function tab(
      part: Facets,
      r: number,
      z: number,
      length: number,
      width: number,
      depth: number,
      color: number,
    ) {
      pose.position.set(r * Math.cos(angle), r * Math.sin(angle), z);
      pose.rotation.z = angle;
      pose.scale.set(length, width, depth);
      pose.updateMatrix();
      part.stamp(cut, pose.matrix, color);
    }
    tab(mount, 0.579, -0.125, 0.183, 0.313, 0.18, 0x324455);
    tab(plates, 0.632, 0.166 + forward, 0.116, 0.369, 0.123, 0x263c49);
    tab(plates, 0.702, 0.16 + forward, 0.065, 0.346, 0.092, shell);
    tab(plates, 0.717, 0.205 + forward, 0.026, 0.316, 0.021, lip);
    for (const side of [-1, 1]) {
      const edge = side * 0.127;
      pose.position.set(
        0.626 * Math.cos(angle) - edge * Math.sin(angle),
        0.626 * Math.sin(angle) + edge * Math.cos(angle),
        0.228 + forward,
      );
      pose.scale.set(0.042, 0.048, 0.018);
      pose.updateMatrix();
      plates.stamp(cut, pose.matrix, 0xbe9762);
    }
  }
  const metal = weather(
    new MeshStandardMaterial({ vertexColors: true, metalness: 0.44, roughness: 0.38 }),
    'iron',
  );
  return { socket: mount.mesh(metal), slider: plates.mesh(metal) };
}
