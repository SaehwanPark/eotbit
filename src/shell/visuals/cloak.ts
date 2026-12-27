import { weather } from './grain';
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
  const cloth = new PlaneGeometry(1, 1, 60, 38);
  const points = cloth.getAttribute('position');
  const colors: number[] = [];
  const shade = new Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      v = 0.5 - points.getY(i);
    // 어깨의 촘촘한 주름이 아래서 큰 두 굽이로 풀리고, 닳은 자락에는 깊이가 다른 두 갈래만 남긴다.
    const u = x + 0.086 * Math.sin(4.2 * v + x * 5) * v;
    const fold =
      0.68 * Math.cos(14.5 * u + 1.5 * v) +
      0.33 * Math.sin(26 * u - v * 3.1) +
      (1 - v) * 0.19 * Math.sin(46 * u + v * 6);
    const nick = (at: number, width: number) => Math.max(0, 1 - Math.abs(x - at) / width) ** 1.7;
    const wear =
      0.16 * nick(-0.26, 0.063) +
      0.195 * nick(0.09, 0.12) +
      0.037 * nick(0.31, 0.04) +
      0.012 * Math.sin(93 * x + 0.6 * Math.cos(x * 13));
    const hem = 0.2 * x + 0.145 * x * x + 0.046 * Math.sin(7 * x) + v ** 7 * wear;
    points.setXYZ(
      i,
      x * (0.435 + 0.347 * v) - 0.324 * v ** 1.63,
      -v * (0.931 - hem),
      0.145 + v * 0.363 + fold * (0.02 + 0.074 * v),
    );
    shade.setHex(0x234457);
    shade.multiplyScalar((1.07 - 0.34 * v) * (0.84 + 0.26 * fold));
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
      float binding = abs(abs(cloakUv.x-.5)-.463);
      float thread = 1. - smoothstep(.002,.003+fwidth(binding),binding);
      float vStitch = abs((1.-cloakUv.y) + abs(cloakUv.x-.5)*.45 - .246);
      thread += (1.-smoothstep(.002,.004+fwidth(vStitch),vStitch)) *
        (1.-smoothstep(.14,.24,abs(cloakUv.x-.5)));
      outgoingLight += vec3(.064,.096,.092)*thread;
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
      float tail=1.-uv.y;
      float flutter=sin(phase*1.45+position.x*4.8-tail*6.2);
      transformed.x+=tail*tail*(.082*sin(phase*.75-tail*2.)-.134*wind);
      transformed.z+=tail*(.049*flutter+wind*.138);
      transformed.y+=tail*tail*(.043*flutter+wind*.153);
    `,
      );
  };
  weather(material, 'cloth');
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
  return (
    time: number,
    motion: number,
    sideways: number,
    fallen: number,
    world: World,
    entryTurn: number,
  ) => {
    cape.scale.z = 1 - 0.71 * fallen;
    phase.value = time * 3.19;
    const { action, age } = world.fighter;
    // 제동 뒤에는 손이 왼편을 벗어날 때까지 옷자락을 늦게 내린다.
    const flare =
      action.kind === 'ATTACK' && !action.aerial
        ? Math.min(1, age / 6, (action.end - world.tick) / 14)
        : 0;
    wind.value = motion + 0.78 * flare;
    if (last !== world.fighter || lastTick !== world.tick) {
      const reset = last !== world.fighter || world.tick - lastTick !== 1;
      // 조준축이 한 번에 바뀌어도 천은 실제로 돈 골반을 따라간다.
      const heading = world.facing - entryTurn;
      const turn = heading - facing;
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
      facing = heading;
      const follow = reset ? 1 : 0.22;
      pitch += (body.rotation.x * 0.28 - pitch) * follow;
      angle += ((body.rotation.y - entryTurn) * 0.22 - angle) * follow;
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
      entryTurn + angle - sway + lag - Math.min(0.16, motion * 0.075),
      lean - 0.103 - 0.09 * flare + 0.052 * Math.sin(time * 2.1),
    );
    // 목깃은 흉갑에 고정한다. 몸이 돌아설 때 회전 잔량은 천 쪽에서만 한 번 반영한다.
    orientation.setFromEuler(target);
    cape.quaternion.copy(body.quaternion).invert().multiply(orientation);
    offset.set(0, 0, knotDepth * cape.scale.z).applyQuaternion(cape.quaternion);
    cape.position.set(-offset.x, 1.492 - offset.y, 0.23 - offset.z);
  };
}
