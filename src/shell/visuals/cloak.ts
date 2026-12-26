import {
  Color,
  Euler,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type Group,
} from 'three';
import type { World } from '../../simulation/worldRuntime';

export function createCloak(body: Group) {
  const cloth = new PlaneGeometry(1, 1, 28, 19);
  const points = cloth.getAttribute('position');
  const colors: number[] = [];
  const shade = new Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      v = 0.5 - points.getY(i);
    const fold = Math.cos(x * 21 + 2.2 * v) + 0.37 * Math.sin(x * 43 - v * 4.22);
    const cut = Math.max(0, Math.sin(x * 47) + 0.41 * Math.cos(x * 23));
    const hem = 0.17 * x + v ** 8 * (0.23 * cut + 0.055 * Math.sin(x * 101));
    points.setXYZ(
      i,
      x * (0.47 + 0.56 * v) - 0.23 * v * v,
      -v * (1.196 - hem),
      0.14 + v * 0.403 + fold * (0.021 + 0.065 * v),
    );
    const edge = Math.abs(x) > 0.458;
    const seam = Math.abs(x + 0.08) < 0.024;
    shade.setHex(edge ? 0x5f8587 : seam ? 0x3d6570 : fold > 0 ? 0x2a5160 : 0x172f3d);
    shade.multiplyScalar((1.06 - v * 0.5) * (0.85 + fold * 0.2));
    colors.push(shade.r, shade.g, shade.b);
  }
  cloth.setAttribute('color', new Float32BufferAttribute(colors, 3));
  cloth.computeVertexNormals();
  const phase = { value: 0 },
    wind = { value: 0 };
  const material = new MeshStandardMaterial({
    vertexColors: true,
    side: DoubleSide,
    roughness: 0.9,
    emissive: new Color(0x08222b),
    emissiveIntensity: 0.28,
  });
  // 주름은 시점 왼쪽 위에서 약하게 밝히고 가장자리는 천의 UV에 고정한다.
  const rimDirection = new Vector3(-0.42, 0.56, 0.72).normalize();
  material.onBeforeCompile = (shader) => {
    shader.uniforms['phase'] = phase;
    shader.uniforms['wind'] = wind;
    shader.uniforms['cloakRimDirection'] = { value: rimDirection };
    shader.uniforms['cloakRimColor'] = { value: new Color(0x4f9b9e) };
    shader.fragmentShader =
      'uniform vec3 cloakRimDirection; uniform vec3 cloakRimColor; varying vec2 cloakUv;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float rimFacing=max(dot(normalize(normal),cloakRimDirection),0.);
      float grazingBase=max(0.,1.-abs(dot(normalize(normal),normalize(vViewPosition))));
      float grazing=pow(grazingBase,2.);
      float clothSplit=smoothstep(.12,.6,diffuseColor.g);
      float clothEdge=1.-smoothstep(0.,.075,min(cloakUv.x,1.-cloakUv.x));
      float hemEdge=1.-smoothstep(0.,.12,min(cloakUv.y,1.-cloakUv.y));
      float fabricBand=max(clothEdge,hemEdge*.45);
      outgoingLight+=cloakRimColor*(.035+.055*clothSplit)*rimFacing*grazing;
      outgoingLight+=cloakRimColor*fabricBand*(.018+.035*clothSplit);
      #include <opaque_fragment>
    `,
      );
    shader.vertexShader =
      'uniform float phase,wind; varying vec2 cloakUv;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      cloakUv=uv;
      float tail=clamp(-position.y,0.,1.);
      float flutter=sin(phase*1.6+position.x*6.-tail*7.);
      transformed.x+=tail*tail*(.102*sin(phase*.75-tail*2.)-.136*wind);
      transformed.z+=tail*(.069*flutter+wind*.18);
      transformed.y+=tail*tail*(.044*flutter+wind*.128);
    `,
      );
  };
  const cape = new Mesh(cloth, material);
  cape.name = 'Mantle';
  cape.castShadow = cape.receiveShadow = true;
  body.add(cape);
  const knotDepth = points.getZ(cloth.parameters.widthSegments / 2);
  const orientation = new Quaternion();
  const target = new Euler(0, 0, 0, 'YXZ');
  const offset = new Vector3();
  let last: World['fighter'] | undefined;
  let lastTick = -Infinity;
  let facing = 0;
  let lag = 0;
  let sway = 0;
  let pitch = 0;
  let angle = 0;
  let lean = 0;
  return (time: number, motion: number, sideways: number, fallen: number, world: World) => {
    cape.scale.z = 1 - 0.71 * fallen;
    phase.value = time * 3.19;
    wind.value = motion;
    if (last !== world.fighter || lastTick !== world.tick) {
      const reset = last !== world.fighter || world.tick - lastTick !== 1;
      const turn = world.facing - facing;
      // 멈춰 서면 회전의 여운을 줄여 방어 원 앞을 천이 덮지 않게 한다.
      lag = reset
        ? 0
        : Math.max(
            -0.9,
            Math.min(
              0.9,
              lag + (1 - world.gait.brake * 0.8) * Math.atan2(Math.sin(turn), Math.cos(turn)),
            ),
          ) * 0.84;
      facing = world.facing;
      const follow = reset ? 1 : 0.22;
      pitch += (body.rotation.x * 0.28 - pitch) * follow;
      angle += (body.rotation.y * 0.22 - angle) * follow;
      lean += (body.rotation.z * 0.18 - lean) * follow;
      sway += (sideways * 0.11 - sway) * follow;
      last = world.fighter;
      lastTick = world.tick;
    }
    // 기울기 보정 전 허리 높이를 사용해 낮아진 높이만큼 옷자락을 뒤로 보낸다.
    const crouch = Math.max(0, 0.89 - body.position.y - body.matrix.elements[5]! * 0.89);
    const lift = Math.min(0.52, Math.max(0, crouch - 0.09 * world.gait.brake) * 1.42);
    target.set(
      pitch -
        0.16 -
        Math.min(0.14, motion * 0.072) -
        0.04 * Math.sin(time * 4) +
        0.35 * fallen -
        lift,
      angle - sway + lag,
      lean - 0.081 + 0.052 * Math.sin(time * 2.1),
    );
    // 목깃은 흉갑에 고정한다. 몸이 돌아설 때 회전 잔량은 천 쪽에서만 한 번 반영한다.
    orientation.setFromEuler(target);
    cape.quaternion.copy(body.quaternion).invert().multiply(orientation);
    offset.set(0, 0, knotDepth * cape.scale.z).applyQuaternion(cape.quaternion);
    cape.position.set(-offset.x, 1.492 - offset.y, 0.23 - offset.z);
  };
}
