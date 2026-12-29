import { prepareInstanceColor } from '../engine/prepareShaders';
import { emitLight } from '../engine/bloom';
import {
  Color,
  ConeGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  OctahedronGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type Scene,
} from 'three';
import type { ProjectilePool } from '../../simulation/projectilePool';

const whiteLight = { plain: {}, snow: { SNOW: 1 }, highland: { HIGHLAND: 1 } };
type Light = keyof typeof whiteLight;

export const fanSpreadDistance = 1.4;

export function createProjectileBatch(black: boolean, capacity: number, light: Light = 'plain') {
  const geometry = black ? new OctahedronGeometry(1) : new IcosahedronGeometry(1, 1);
  const count = geometry.getAttribute('position').count;
  const edges = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) edges[i * 3 + (i % 3)] = 1;
  geometry.setAttribute('barycentric', new Float32BufferAttribute(edges, 3));

  // 선을 따로 그리지 않고 팔면체 삼각형의 무게중심 좌표로 모서리의 빛을 낸다.
  const material = new ShaderMaterial({
    defines: black ? { DARK_SHOT: 1 } : whiteLight[light],
    vertexShader: `
      attribute vec3 barycentric;
      varying vec3 edge;
      varying float facing;
      #ifdef HIGHLAND
        varying float nearShot;
      #endif
      void main() {
        edge=barycentric;
        vec4 mv=modelViewMatrix*(instanceMatrix*vec4(position,1.0));
        vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        facing=max(dot(n,normalize(-mv.xyz)),0.0);
        #ifdef HIGHLAND
          // 화면 높이에 대한 지름의 비율. 같은 거리에 있는 탄은 창 크기가 달라도 같은 색이다.
          float depth=-(modelViewMatrix*instanceMatrix[3]).z;
          float diameter=projectionMatrix[1][1]*instanceMatrix[0][0]/max(.001,depth);
          nearShot=smoothstep(.042,.059,diameter);
        #endif
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: `
      varying vec3 edge;
      varying float facing;
      #ifdef HIGHLAND
        varying float nearShot;
      #endif
      void main() {
        #ifdef DARK_SHOT
          // 저사양에서도 흑탄의 검은 면과 파편 사이에 심홍 경계가 남는다.
          float rim = 1.0-smoothstep(0.0,0.18,min(edge.x,min(edge.y,edge.z)));
          vec3 ink=mix(vec3(0.006,0.002,0.018),vec3(0.035,0.05,0.085),facing*.42);
          vec3 edgeTint=mix(vec3(2.38,0.014,0.24),vec3(2.9,0.022,0.34),1.0-facing);
          vec3 tint=mix(ink,edgeTint,rim);
        #else
          vec3 tint=mix(vec3(0.025,0.84,2.3),vec3(1.2,1.62,1.82),smoothstep(0.32,0.9,facing));
          #ifdef HIGHLAND
            // 맞닿은 백탄의 앞면은 흰색으로 두고 옆면을 청색으로 구분한다.
            float rim=1.0-smoothstep(.16,.61,facing);
            tint=mix(tint,vec3(.012,.59,1.62),nearShot*rim);
          #elif defined(SNOW)
            tint=mix(vec3(0.008,0.016,0.084),tint,smoothstep(.31,.52,facing));
          #endif
        #endif
        gl_FragColor=vec4(tint,1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

export function createProjectiles(
  scene: Scene,
  hostile: ProjectilePool,
  homing: ProjectilePool,
  light: Light,
  fanTravel: ((index: number) => number) | null,
) {
  const pools = [hostile, homing];
  const capacity = hostile.capacity + homing.capacity;
  const white = createProjectileBatch(false, capacity, light);
  const black = createProjectileBatch(true, capacity);
  emitLight(white, black);
  // 아군 유도탄만 속도 방향으로 가늘어지는 꼬리를 붙인다.
  const streaks = new InstancedMesh(
    new ConeGeometry(0.13, 1.2, 8).rotateZ(Math.PI).translate(0, -0.6, 0),
    new MeshBasicMaterial({ transparent: true, opacity: 0.78, depthWrite: false }),
    homing.capacity,
  );
  if (import.meta.env?.DEV) streaks.name = 'HomingStreaks';
  prepareInstanceColor(streaks);
  streaks.frustumCulled = false;
  streaks.instanceMatrix.setUsage(DynamicDrawUsage);
  const tint = new Color();
  const direction = new Vector3(),
    up = new Vector3(0, 1, 0);
  const rotation = new Quaternion();
  scene.add(white, black, streaks);
  const matrix = new Matrix4();

  return (replaceHostile = false) => {
    white.count = black.count = 0;
    // 활성 구간은 투사체 풀이 보장한다. 같은 두 행렬 버퍼를 프레임마다 다시 채운다.
    for (const shots of pools) {
      if (replaceHostile && shots === hostile) continue;
      for (let i = 0; i < shots.count; i++) {
        const mesh = shots.black[i] ? black : white;
        const radius = shots.radius[i]!;
        const travel = shots === hostile && fanTravel ? fanTravel(i) : 0;
        if (travel > 0 && travel < fanSpreadDistance) {
          // 같은 점에서 겹쳐 나오는 다섯 발은 판정 구의 진행 방향 끝에 탄두를 맞춘다.
          // 검은 면이 흰 구에 파묻히지 않게 먼저 키우고, 퍼지면 원래 반경까지 채운다.
          const head = Math.min(radius, (travel + radius) * (shots.black[i] ? 0.218 : 0.152));
          const size = MathUtils.lerp(
            head,
            radius,
            MathUtils.smoothstep(travel, 0.6, fanSpreadDistance),
          );
          direction.set(shots.vx[i]!, shots.vy[i]!, shots.vz[i]!).setLength(radius - size);
          matrix.makeScale(size, size, size);
          matrix.setPosition(
            shots.x[i]! + direction.x,
            shots.y[i]! + direction.y,
            shots.z[i]! + direction.z,
          );
        } else {
          matrix.makeScale(radius, radius, radius);
          matrix.setPosition(shots.x[i]!, shots.y[i]!, shots.z[i]!);
        }
        mesh.setMatrixAt(mesh.count++, matrix);
      }
    }
    streaks.visible = homing.count > 0;
    if (streaks.visible) {
      streaks.count = homing.count;
      for (let i = 0; i < homing.count; i++) {
        direction.set(homing.vx[i]!, homing.vy[i]!, homing.vz[i]!).normalize();
        matrix.makeRotationFromQuaternion(rotation.setFromUnitVectors(up, direction));
        matrix.setPosition(homing.x[i]!, homing.y[i]!, homing.z[i]!);
        streaks.setMatrixAt(i, matrix);
        streaks.setColorAt(i, tint.set(homing.black[i] ? 0xff2463 : 0x60eeff));
      }
      streaks.instanceMatrix.needsUpdate = true;
      if (streaks.instanceColor) streaks.instanceColor.needsUpdate = true;
    }
    white.visible = white.count > 0;
    black.visible = black.count > 0;
    if (white.visible) white.instanceMatrix.needsUpdate = true;
    if (black.visible) black.instanceMatrix.needsUpdate = true;
  };
}
