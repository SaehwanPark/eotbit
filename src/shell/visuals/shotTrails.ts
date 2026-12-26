import {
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
import type { World } from '../../simulation/worldRuntime';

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

  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `
      attribute vec4 origin;
      attribute vec4 velocity;
      varying vec3 uvLayer;
      varying float dark;
      varying float opacity;
      void main(){
        float r=abs(origin.w);
        dark=1.-step(0.,origin.w);
        uvLayer=position;
        vec4 p=viewMatrix*vec4(origin.xyz,1.);
        opacity=1.;
        if(position.z<.5){
          p.xy+=position.xy*r*2.45;
        }else if(position.z<1.5){
          vec3 v=mat3(viewMatrix)*velocity.xyz;
          float back=position.y*.5+.5;
          vec2 across=vec2(-v.y,v.x)/max(.01,length(v.xy));
          p.xyz-=v*.113*back;
          p.xy+=across*position.x*r*(1.-.76*back);
        }else{
          float h=origin.y-velocity.w;
          p=viewMatrix*vec4(origin.x+position.x*r*3.5,velocity.w+.084,origin.z+position.y*r*3.5,1.);
          opacity=1.-smoothstep(1.1,3.,h);
        }
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 uvLayer;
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
        }else{
          brightness=.27*pow(max(0.,1.-d),2.4);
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
  const warning = new Mesh(
    arrowShape,
    new MeshBasicMaterial({ color: 0xffedbe, side: DoubleSide }),
  );
  if (import.meta.env?.DEV) warning.name = 'ReturnArrows';
  warning.frustumCulled = false;
  scene.add(warning);
  let last = -1;
  return () => {
    if (world.tick === last) return;
    last = world.tick;
    mesh.visible = shots.count > 0;
    warning.visible = false;
    let n = 0;
    if (!mesh.visible) return;
    shape.instanceCount = shots.count;
    for (let i = 0; i < shots.count; i++) {
      const x = shots.x[i]!,
        z = shots.z[i]!;
      const ground = world.field?.terrain.getTerrainHeight(x, z) ?? 0;
      if (shots.pause[i]) {
        const yaw = Math.atan2(-shots.vx[i]!, shots.vz[i]!);
        const y = shots.y[i]! + 0.34;
        for (const a of [0, 2.52, -2.52]) {
          const r = a === 0 ? 1.25 : 0.55;
          arrows.setXYZ(n++, x + Math.sin(yaw + a) * r, y, z - Math.cos(yaw + a) * r);
        }
      }
      centers.setXYZW(i, x, shots.y[i]!, z, shots.black[i] ? -shots.radius[i]! : shots.radius[i]!);
      velocities.setXYZW(i, shots.vx[i]!, shots.vy[i]!, shots.vz[i]!, ground);
    }
    warning.visible = n > 0;
    arrowShape.setDrawRange(0, n);
    arrows.needsUpdate = true;
    centers.needsUpdate = velocities.needsUpdate = true;
  };
}
