import {
  AdditiveBlending,
  DoubleSide,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
  type Camera,
  type Object3D,
  type Scene,
} from 'three';
import type { World } from '../../simulation/worldRuntime';
import { floorAt } from './bladeFloor';
import { bladeLength } from './bladeTrail';

// 검신의 수평 투영을 따라 손 쪽은 가늘고 칼끝 쪽은 넓게 퍼지는 빛을 그린다.
export function createWetReflection(scene: Scene, world: World, beam: Object3D, camera: Camera) {
  const geometry = new PlaneGeometry();
  geometry.rotateX(-Math.PI / 2);
  const uniforms = {
    color: { value: new Vector3() },
    fringe: { value: new Vector3() },
    strength: { value: 0 },
  };
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms,
    vertexShader: `
      varying vec2 local;
      varying vec2 worldSurface;
      void main(){
        local=uv*2.-1.;
        worldSurface=(modelMatrix*vec4(position,1.)).xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 local;
      varying vec2 worldSurface;
      uniform vec3 color,fringe;
      uniform float strength;
      float hash(vec2 p){
        p=fract(p*vec2(123.34,456.21));
        p+=dot(p,p+34.45);
        return fract(p.x*p.y);
      }
      float noise(vec2 p){
        vec2 cell=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(
          mix(hash(cell),hash(cell+vec2(1.,0.)),f.x),
          mix(hash(cell+vec2(0.,1.)),hash(cell+vec2(1.,1.)),f.x),f.y);
      }
      void main(){
        float axis=local.x*.5+.5;
        float scattered=smoothstep(.22,.9,axis);
        float surfaceNoise=noise(worldSurface*vec2(.58,.43));
        float clearProfile=1.-smoothstep(.045,.15,abs(local.y));
        float spreadWidth=.16+.32*scattered;
        float brokenProfile=1.-smoothstep(spreadWidth,spreadWidth+.17,abs(local.y));
        float profile=mix(clearProfile,brokenProfile,scattered*.86);
        float ends=smoothstep(.04,.18,axis)*(1.-smoothstep(.82,1.,axis));
        float mottled=.64+.36*surfaceNoise;
        float alpha=profile*ends*mottled*strength;
        vec3 tint=mix(color,fringe,scattered*.42*(.45+.55*surfaceNoise));
        gl_FragColor=vec4(tint,alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  material.forceSinglePass = true;
  const reflection = new Mesh(geometry, material);
  reflection.frustumCulled = false;
  reflection.visible = false;
  scene.add(reflection);

  const center = new Vector3();
  const end = new Vector3();
  const direction = new Vector3();
  const ground = new Vector3();
  const toCamera = new Vector3();
  const flatView = new Vector3();
  return (replaced = false) => {
    reflection.visible = false;
    if (replaced || !beam.visible) return;
    beam.getWorldPosition(center);
    direction.set(0, 1, 0).transformDirection(beam.matrixWorld);
    const fullLength = bladeLength * beam.scale.y;
    const horizontalLength = Math.hypot(direction.x, direction.z);
    if (horizontalLength < 0.001) return;

    // 칼끝과 가드가 서로 다른 층에 있거나 발판을 벗어나면 빛으로 틈을 잇지 않는다.
    const centerFloor = floorAt(world, center.x, center.z);
    if (!Number.isFinite(centerFloor)) return;
    for (let sign = -1; sign <= 1; sign += 2) {
      end.copy(center).addScaledVector(direction, sign * fullLength * 0.5);
      const floor = floorAt(world, end.x, end.z);
      if (!Number.isFinite(floor) || Math.abs(centerFloor - floor) > 0.78) return;
    }

    direction.y = 0;
    direction.normalize();
    ground.set(center.x, centerFloor + 0.052, center.z);
    toCamera.subVectors(camera.position, ground);
    const cameraDistance = toCamera.length();
    if (cameraDistance < 0.001) return;
    flatView.set(toCamera.x, 0, toCamera.z).normalize();
    const grazing = 1 - Math.min(1, Math.abs(toCamera.y) / cameraDistance);
    const mirrorAngle = 1 - Math.abs(flatView.dot(direction));
    const viewLength = 0.52 + grazing * 0.32 + mirrorAngle * 0.18;
    const heightFade = 1 - Math.min(1, Math.max(0, center.y - centerFloor - 0.35) / 1.8);
    const nearFade = 1 - Math.min(1, Math.max(0, cameraDistance - 18) / 34);
    const dark = world.fighter.polarity === 'black';
    const fieldGain = world.field ? 0.88 : 1;
    reflection.position.copy(ground);
    reflection.rotation.y = Math.atan2(-direction.z, direction.x);
    reflection.scale.set(fullLength * horizontalLength * viewLength, 1, 0.34 + grazing * 0.2);
    uniforms.color.value.set(dark ? 2.05 : 0.18, dark ? 0.025 : 0.79, dark ? 0.2 : 1.02);
    uniforms.fringe.value.set(dark ? 0.52 : 0.08, dark ? 0.012 : 0.39, dark ? 0.14 : 0.62);
    uniforms.strength.value =
      (dark ? 0.15 : 0.14) * fieldGain * (0.72 + grazing * 0.28) * heightFade * nearFade;
    reflection.visible = uniforms.strength.value > 0.002;
  };
}
