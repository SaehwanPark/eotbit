import {
  BackSide,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  FogExp2,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type WebGLRenderer,
} from 'three';
import { mulberry32 } from '../../domain/shared/prng';
import { Masonry } from './field/masonry';

const ease = (v: number) =>
  Math.min(1, Math.max(0, v)) ** 2 * (3 - 2 * Math.min(1, Math.max(0, v)));

// 재열람할 때도 현재 장의 월드나 적 상태를 교체하지 않는다.
export function morning() {
  const scene = new Scene(),
    camera = new PerspectiveCamera(49, 1, 0.05, 260);
  const random = mulberry32(151);
  const night = new Color(0x11142c),
    haze = new Color(0xffc38f);
  const fog = new FogExp2(0x11142c, 0.012);
  scene.fog = fog;
  const phase = { value: 0 };
  const dome = new Mesh(
    new SphereGeometry(178, 44, 20),
    new ShaderMaterial({
      side: BackSide,
      uniforms: { dawn: phase },
      vertexShader: `varying vec3 direction;
    void main(){direction=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float dawn; varying vec3 direction;
      void main(){
        vec3 n=normalize(direction);
        vec3 sunset=mix(vec3(1.,.65,.31),vec3(.22,.52,.87),smoothstep(0.,.6,n.y));
        vec3 dark=mix(vec3(.05,.09,.17),vec3(.001,.003,.013),smoothstep(-.15,.55,n.y));
        float glow=dot(n,normalize(vec3(.23,-.14+.37*dawn,-1.)));
        vec3 sun=vec3(1.,.71,.32)*pow(max(0.,glow),46.)+vec3(1.,.91,.74)*smoothstep(.9981,.9985,glow);
        gl_FragColor=vec4(mix(dark,sunset+sun,dawn),1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  const positions = [];
  for (let i = 0; i < 450; i++) {
    const a = random() * 2 * Math.PI,
      r = 90;
    positions.push(Math.sin(a) * r, random() * 80 + 6, Math.cos(a) * r);
  }
  const stars = new Points(
    new BufferGeometry(),
    new PointsMaterial({ color: 0xfff0cb, size: 0.34, transparent: true, fog: false }),
  );
  stars.geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  const horizon = new Masonry(),
    round = new SphereGeometry(1, 26, 15);
  for (let i = 0; i < 30; i++) {
    const d = 23 + random() * 54;
    horizon.block(
      random() * 160 - 80,
      -4,
      -d,
      18 + random() * 21,
      7 + random() * 7,
      17,
      i % 3 ? 0x497549 : 0x275448,
      0,
      0,
      round,
    );
  }
  horizon.block(0, -2.45, 0, 53, 2.45, 46, 0x819e4e, 0, 0, round);
  // 선돌과 멀리 서 있는 종루.
  for (let i = 0; i < 6; i++) {
    const x = -6.6 - i * 0.62,
      z = -4 - i * 4,
      y = i === 0 ? 5.5 : 1 + random() * 2;
    horizon.block(x, y / 2 - 0.55, z, 1.46, y + 0.3, 1.38, 0x445762, 0.13);
    horizon.block(x - 0.15, y * 0.53, z + 0.72, 0.19, 1.5, 0.05, 0xd7b65f, 0.13);
  }
  horizon.block(13, 3, -21, 3.5, 7.8, 3.9, 0x634e45);
  for (const side of [-1, 1]) {
    horizon.block(13 + side * 1.44, 7.4, -21, 0.37, 3.1, 0.37, 0x462f26);
    horizon.block(13 + side * 1.25, 9.32, -21, 3.1, 0.43, 5.4, 0x30313b, -side * 0.53);
  }
  horizon.block(13, 8, -21, 0.89, 1.27, 0.98, 0x9e764c);
  for (let i = 0; i < 20; i++)
    horizon.block(
      random() * 48 - 24,
      0.62,
      -20 - random() * 10,
      3,
      3.8,
      4.9,
      0x667f4e,
      0,
      0,
      round,
    );
  const grass = new Masonry();
  for (let i = 0; i < 4600; i++) {
    const x = random() * 36 - 18,
      z = 9 - random() * 29;
    const h = 0.21 + random() * 0.5;
    if (Math.abs(x - 3.8 - Math.sin(z * 0.2) * 3.5) < 1.16) continue;
    grass.block(
      x,
      h * 0.36 - 0.00063 * x * x - 0.00075 * z * z,
      z,
      0.06,
      h,
      0.032,
      [0x809c39, 0xb4bd59, 0x607d39, 0xc3bc62][i % 4]!,
      random() * 0.5 - 0.35,
      random() * 3,
    );
    if (i % 17 === 0)
      grass.block(x, h - 0.17, z, 0.15, 0.13, 0.14, i % 2 ? 0xffdd88 : 0xf6eece, 0.2);
  }
  const land = horizon.mesh(),
    meadow = grass.mesh();
  const sun = new DirectionalLight(0xffd7a1, 0),
    ambient = new HemisphereLight(0xfff2de, 0x504632, 0.2);
  sun.position.set(8, 4, -11);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, far: 65 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024, 1024);
  land.castShadow = true;
  scene.add(dome, land, meadow, sun, ambient, stars);
  return (renderer: WebGLRenderer, aspect: number, t: number) => {
    const sunrise = ease((t - 157) / 359);
    phase.value = sunrise;
    fog.color.copy(night).lerp(haze, sunrise);
    stars.material.opacity = 1 - sunrise;
    stars.geometry.setDrawRange(0, Math.min(450, Math.floor(t * 3)));
    ambient.intensity = 0.12 + sunrise * 1.6;
    sun.intensity = sunrise * 3;
    meadow.position.x = 0.05 * Math.sin(t * 0.08);
    camera.aspect = aspect;
    camera.position.set(-1.38 + t * 0.002, 1.22, 7.1 - 0.004 * t);
    camera.lookAt(0, 1.68 + 10 * (1 - ease((t - 58) / 308)), -8);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };
}
