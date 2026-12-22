import {
  DynamicDrawUsage,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  OctahedronGeometry,
  ShaderMaterial,
  type Scene,
} from 'three';
import type { ProjectilePool } from '../../simulation/projectilePool';

function createBatch(black: boolean, capacity: number) {
  const geometry = black ? new OctahedronGeometry(1) : new IcosahedronGeometry(1, 1);
  const count = geometry.getAttribute('position').count;
  const edges = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) edges[i * 3 + (i % 3)] = 1;
  geometry.setAttribute('barycentric', new Float32BufferAttribute(edges, 3));

  // 선을 따로 그리지 않고 팔면체 삼각형의 무게중심 좌표로 모서리의 빛을 낸다.
  const material = new ShaderMaterial({
    defines: black ? { DARK_SHOT: 1 } : {},
    vertexShader: `
      attribute vec3 barycentric;
      varying vec3 edge;
      varying float facing;
      void main() {
        edge=barycentric;
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.0);
        vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        facing=max(dot(n,normalize(-mv.xyz)),0.0);
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader: `
      varying vec3 edge;
      varying float facing;
      void main() {
        #ifdef DARK_SHOT
          float rim = 1.0-smoothstep(0.0,0.14,min(edge.x,min(edge.y,edge.z)));
          vec3 tint=mix(vec3(0.008,0.003,0.024)+0.045*facing,vec3(1.0,0.018,0.18),rim);
        #else
          vec3 tint=mix(vec3(0.015,0.62,1.0),vec3(1.0),smoothstep(0.32,0.9,facing));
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

export function createProjectiles(scene: Scene, shots: ProjectilePool) {
  const white = createBatch(false, shots.capacity);
  const black = createBatch(true, shots.capacity);
  scene.add(white, black);
  const matrix = new Matrix4();

  return () => {
    white.count = black.count = 0;
    // 활성 구간은 투사체 풀이 보장한다. 같은 두 행렬 버퍼를 프레임마다 다시 채운다.
    for (let i = 0; i < shots.count; i++) {
      const mesh = shots.black[i] ? black : white;
      const radius = shots.radius[i]!;
      matrix.makeScale(radius, radius, radius);
      matrix.setPosition(shots.x[i]!, shots.y[i]!, shots.z[i]!);
      mesh.setMatrixAt(mesh.count++, matrix);
    }
    white.visible = white.count > 0;
    black.visible = black.count > 0;
    if (white.visible) white.instanceMatrix.needsUpdate = true;
    if (black.visible) black.instanceMatrix.needsUpdate = true;
  };
}
