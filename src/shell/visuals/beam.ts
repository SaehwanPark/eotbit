import { CylinderGeometry, Mesh, ShaderMaterial, Vector3, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hazards } from '../../domain/combat/constants';
import type { Beam } from '../../simulation/beamRegistry';
import type { World } from '../../simulation/worldRuntime';
import { emitLight } from '../engine/bloom';

export const guardRadius = 1.28;

export function beamRadiusAt(tick: number, firesAt: number) {
  return tick < firesAt ? 0.05 : hazards.beamRadius;
}

// 검, 막, 중심광과 불꽃이 같은 검사 로컬 좌표를 사용한다.
export function contactPoint(out: Vector3, world: World) {
  const age = world.tick - world.barrage.absorbedAt;
  const crush = Math.max(0, 1 - age / 12);
  return out.set(0.84, 1.45 - 0.09 * crush, -1.1 + 0.18 * crush);
}

const up = new Vector3(0, 1, 0);
function beamTarget(out: Vector3, world: World, beam: Beam) {
  if (!beam.blocked) return out.set(beam.endX, beam.endGround + hazards.playerHeight, beam.endZ);
  contactPoint(out, world).applyAxisAngle(up, -world.facing);
  return out.set(out.x + world.x, out.y + world.ground, out.z + world.z);
}

export function beamEndpoint(out: Vector3, world: World, beam: Beam) {
  if (!beam.contact || beam.blocked) return beamTarget(out, world, beam);
  const { x, y, z } = beam.entryNormal;
  const r = hazards.playerRadius;
  return out.set(world.x + r * x, world.ground + hazards.playerHeight + r * y, world.z + r * z);
}

export function beamFx(scene: Scene, beam: Beam) {
  const uniforms = {
    activeBeam: { value: false },
    onBody: { value: false },
    dark: { value: false },
    time: { value: 0 },
    distanceToEnd: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: `
      varying vec2 coord;
      varying float inner;
      varying vec3 surface, eye, axis;
      void main() {
        coord = uv;
        inner=1.-step(.5,length(position.xz));
        vec4 v=modelViewMatrix*vec4(position,1.);
        surface=normalMatrix*normal;
        axis=normalize(modelViewMatrix[1].xyz);
        eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying float inner;
      varying vec3 surface, eye, axis;
      uniform float time, distanceToEnd;
      uniform bool dark, activeBeam, onBody;
      void main() {
        vec3 glow = dark ? vec3(2.1,0.028,0.36) : vec3(0.08,1.13,1.9);
        vec3 core = dark ? vec3(.012,.002,.027) : vec3(1.54,2.1,2.4);
        float along=coord.y*distanceToEnd;
        float a=coord.x*6.2831853;
        float rail=sin(a*3.+along*1.8-time*14.+.46*sin(along*4.-time*8.));
        float helix=smoothstep(.86,1.,rail);
        float sparks=smoothstep(.87,1.,sin(along*8.-time*55.));
        // 측면에서 본 원기둥의 중심선까지 거리로 속성과 외곽을 나눈다.
        vec3 lateral=eye-dot(axis,eye)*axis;
        float facing=clamp(abs(dot(normalize(surface),lateral))/max(.0001,length(lateral)),0.,1.);
        float center=smoothstep(.83,.988,facing);
        if(!activeBeam){
          float pulse=.5+.5*cos(along*3.3-time*15.);
          // 흑색 조준선은 붉은 테두리 안에 어두운 중심을 남겨 석판과 명도로도 구분한다.
          float ink = dark ? .99 * smoothstep(.65,.86,facing) : .32;
          gl_FragColor=vec4(mix(glow,core,ink),.84+.16*pulse);
        } else if(inner>.5) {
          gl_FragColor=vec4(mix(glow,core,smoothstep(.12,.79,facing)),1.);
        } else {
          float outside=1.-smoothstep(.01,.19,facing);
          float strand=.48*helix+.19*outside+.055*sparks;
          if(onBody){
            // 나선을 체표 직전의 짧은 갈라짐으로 모은다. 종점 뒤로 별도 잔광을 남기지 않는다.
            float remaining=distanceToEnd-along;
            float edge=1.-smoothstep(.012,.085,remaining);
            strand=mix(.12+.34*edge,strand,smoothstep(.0,.38,remaining));
          }
          vec3 tint=mix(glow*.52,core,center);
          tint+=glow*strand;
          gl_FragColor=vec4(tint,min(1.,.065+center*.22+strand));
        }
        #include <colorspace_fragment>
      }`,
  });
  const cylinder = new Mesh(
    mergeGeometries([
      new CylinderGeometry(0.245, 0.245, 1, 20),
      new CylinderGeometry(1, 1, 1, 32, 1, true),
    ]),
    material,
  );
  if (import.meta.env?.DEV) cylinder.name = 'BeamTube';
  cylinder.frustumCulled = false;
  scene.add(cylinder);
  emitLight(cylinder);
  const direction = new Vector3(),
    contact = new Vector3();
  return (world: World, replaced = false) => {
    cylinder.visible = beam.active && !replaced;
    if (!cylinder.visible) return;
    const tick = world.tick;
    const source = world.field?.boss;
    const startY = source?.heightAt(tick) ?? beam.ground + hazards.playerHeight;
    cylinder.position.set(beam.x, startY, beam.z);
    beamTarget(direction, world, beam).sub(cylinder.position);
    let span = direction.length();
    direction.normalize();
    const onBody = !!beam.contact && !beam.blocked;
    if (onBody) {
      // 외피가 먼저 닿아도 심은 꺾이지 않는다. 체표를 입사 축에 투영해 두 겹을 함께 자른다.
      beamEndpoint(contact, world, beam).sub(cylinder.position);
      span = Math.max(0, Math.min(span, contact.dot(direction)));
    }
    cylinder.position.addScaledVector(direction, span * 0.5);
    cylinder.quaternion.setFromUnitVectors(up, direction);
    // 공통 반경을 깊이 패스에도 전달해야 Bloom이 조준선 바깥까지 번지지 않는다.
    const r = beamRadiusAt(tick, beam.firesAt);
    cylinder.scale.set(r, span, r);
    uniforms.dark.value = beam.color === 'black';
    uniforms.activeBeam.value = tick >= beam.firesAt;
    uniforms.onBody.value = onBody;
    uniforms.time.value = tick / 60;
    uniforms.distanceToEnd.value = span;
  };
}
