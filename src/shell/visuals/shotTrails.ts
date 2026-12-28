import {
  Vector3,
  BufferGeometry,
  MeshBasicMaterial,
  AdditiveBlending,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  ShaderMaterial,
  type Scene,
} from 'three';
import { hazards } from '../../domain/combat/constants';
import type { World } from '../../simulation/worldRuntime';
import { approachingShot } from '../approach';

// 탄의 본체와 별도로 한 번에 그리는 속도 방향 잔광·발밑 반사광이다.
export function createShotTrails(scene: Scene, world: World) {
  const shots = world.barrage.shots;
  const shape = new InstancedBufferGeometry();
  const quad = [];
  for (let layer = 0; layer < 3; layer++) {
    quad.push(-1, -1, layer, 1, -1, layer, 1, 1, layer, -1, -1, layer, 1, 1, layer, -1, 1, layer);
  }
  const centers = new InstancedBufferAttribute(new Float32Array(shots.capacity * 4), 4).setUsage(
    DynamicDrawUsage,
  );
  const velocities = new InstancedBufferAttribute(new Float32Array(shots.capacity * 4), 4).setUsage(
    DynamicDrawUsage,
  );
  shape.setAttribute('position', new Float32BufferAttribute(quad, 3));
  shape.setAttribute('origin', centers);
  shape.setAttribute('velocity', velocities);

  const uniforms = { incoming: { value: -1 }, proximity: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `
      attribute vec4 origin;
      attribute vec4 velocity;
      uniform int incoming;
      uniform float proximity;
      varying vec3 uvLayer;
      varying float approach;
      varying float dark;
      varying float opacity;
      void main(){
        float r=abs(origin.w);
        dark=1.-step(0.,origin.w);
        approach=gl_InstanceID==incoming ? proximity : 0.;
        uvLayer=position;
        vec4 p=viewMatrix*vec4(origin.xyz,1.);
        opacity=1.;
        if(position.z<.5){
          p.xy+=position.xy*r*2.45;
        }else if(position.z<1.5){
          vec3 v=mat3(viewMatrix)*velocity.xyz;
          float back=position.y*.5+.5;
          // 정면 탄은 원근 투영된 진행 방향으로만 짧게 꼬리를 드러낸다.
          vec2 projected=v.xy;
          if(approach>0.) projected-=p.xy*v.z/min(-.01,p.z);
          vec2 flight=projected/max(.01,length(projected));
          vec2 across=vec2(-flight.y,flight.x);
          p.xyz-=v*.113*back;
          p.xy-=flight*back*approach*clamp(2.9*r-.113*length(projected),0.,1.45*r);
          p.xy+=across*position.x*r*(1.-.76*back);
        }else{
          float h=origin.y-velocity.w;
          vec2 ground=position.xy*3.5;
          if(approach>0. && length(velocity.xz)>.01){
            vec2 ahead=normalize(velocity.xz);
            vec2 side=vec2(ahead.y,-ahead.x);
            ground=side*position.x*(3.5-1.9*approach)+ahead*(position.y*(3.5+.3*approach)-.44*approach);
          }
          p=viewMatrix*vec4(origin.x+ground.x*r,velocity.w+.084,origin.z+ground.y*r,1.);
          opacity=1.-smoothstep(1.1,3.,h);
        }
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 uvLayer;
      varying float approach;
      varying float dark,opacity;
      void main(){
        vec3 hue=mix(vec3(.15,.79,1.),vec3(1.,.025,.13),dark);
        float d=length(uvLayer.xy);
        float brightness;
        if(uvLayer.z<.5){
          brightness=pow(max(0.,1.-d),3.)*.9;
        }else if(uvLayer.z<1.5){
          float back=.5+.5*uvLayer.y;
          float center=1.-smoothstep(.0,1.,abs(uvLayer.x));
          brightness=(center*.36+pow(center,7.)*.54)*pow(1.-back,1.35);
          if(dark>.5)brightness*=mix(.21,1.,smoothstep(.08,.35,abs(uvLayer.x)));
          float seam=1.-smoothstep(.04,.28,abs(abs(uvLayer.x)-.48));
          brightness=mix(brightness,(.16*center+.65*seam)*(1.-back*back),approach);
        }else{
          brightness=(.27+.12*approach)*pow(max(0.,1.-d),2.4);
        }
        gl_FragColor=vec4(hue,opacity*brightness);
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new Mesh(shape, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const arrowShape = new BufferGeometry();
  const arrows = new Float32BufferAttribute(new Float32Array(shots.capacity * 9), 3);
  arrowShape.setAttribute('position', arrows);
  const coast = world.field?.layout.stageId === 2;
  const direction = new Vector3(),
    wing = new Vector3();
  function coastArrow(index: number, n: number) {
    const x = shots.x[index]!,
      z = shots.z[index]!,
      y = shots.y[index]! + 0.7;
    const wait = shots.pause[index]!;
    // 수평 귀환축 둘레로 날개를 펴서, 해수면을 나란히 볼 때도 옆면이 접히지 않는다.
    direction.set(-shots.vx[index]!, 0, -shots.vz[index]!).normalize();
    wing.set(world.view.x - x, world.view.y - y, world.view.z - z).cross(direction);
    if (wing.lengthSq() < 0.0001) wing.set(-direction.z, 0, direction.x);
    // 대기 마지막 틱까지 빠르게 좁아지며 되돌아갈 쪽으로 길어진다.
    const ready = ((hazards.tidePauseTicks - wait) / (hazards.tidePauseTicks - 1)) ** 2;
    wing.setLength(0.23 - ready * 0.04);
    const back = 0.04 + 0.14 * ready;
    const tip = 0.78 + 0.42 * ready;
    const bx = x + direction.x * back,
      bz = z + direction.z * back;
    arrows.setXYZ(n, x + direction.x * tip, y, z + direction.z * tip);
    arrows.setXYZ(n + 1, bx + wing.x, y + wing.y, bz + wing.z);
    arrows.setXYZ(n + 2, bx - wing.x, y - wing.y, bz - wing.z);
  }
  const warning = new Mesh(
    arrowShape,
    new MeshBasicMaterial({ color: coast ? 0xffc553 : 0xffedbe, side: DoubleSide }),
  );
  if (import.meta.env?.DEV) warning.name = 'ReturnArrows';
  warning.frustumCulled = false;
  scene.add(warning);
  let last = -1;
  return (replaced = false) => {
    if (world.tick === last) return;
    last = world.tick;
    mesh.visible = !replaced && shots.count > 0;
    warning.visible = false;
    let n = 0;
    if (!mesh.visible) return;
    const shot = approachingShot(world);
    uniforms.incoming.value = shot?.index ?? -1;
    uniforms.proximity.value = shot?.near ?? 0;
    shape.instanceCount = shots.count;
    for (let i = 0; i < shots.count; i++) {
      const x = shots.x[i]!,
        z = shots.z[i]!;
      const ground = world.field?.terrain.getTerrainHeight(x, z) ?? 0;
      const stopped = coast && shots.pause[i]! > 0;
      if (stopped) {
        coastArrow(i, n);
        n += 3;
      } else if (shots.pause[i]) {
        const yaw = Math.atan2(-shots.vx[i]!, shots.vz[i]!);
        const y = shots.y[i]! + 0.34;
        for (const a of [0, 2.52, -2.52]) {
          const r = a === 0 ? 1.25 : 0.55;
          arrows.setXYZ(n++, x + Math.sin(yaw + a) * r, y, z - Math.cos(yaw + a) * r);
        }
      }
      centers.setXYZW(i, x, shots.y[i]!, z, shots.black[i] ? -shots.radius[i]! : shots.radius[i]!);
      // 대기 중에도 판정용 속도는 남아 있다. 화면에만 이전 진행 방향의 꼬리를 지운다.
      if (stopped) velocities.setXYZW(i, 0, 0, 0, ground);
      else velocities.setXYZW(i, shots.vx[i]!, shots.vy[i]!, shots.vz[i]!, ground);
    }
    warning.visible = n > 0;
    arrowShape.setDrawRange(0, n);
    arrows.needsUpdate = true;
    centers.needsUpdate = velocities.needsUpdate = true;
  };
}
