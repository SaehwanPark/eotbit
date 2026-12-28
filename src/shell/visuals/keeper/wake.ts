import {
  AdditiveBlending,
  DoubleSide,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Object3D,
  type Scene,
} from 'three';
import { hazards } from '../../../domain/combat/constants';
import { HZ } from '../../../simulation/fixedLoop';

const span = Math.round((4 * HZ) / hazards.chargeSpeed);

// Join actual positions of a passing wedge. Both ribbons end at the
// parry or the end of the rush, just like the original charge cue.
function trail(scene: Scene, node: Object3D) {
  const shape = new BufferGeometry();
  const index: number[] = [],
    path: number[] = [];
  const verts = new Float32BufferAttribute(new Float32Array((span + 1) * 6), 3);
  for (let i = 0; i <= span; i++) {
    const k = i * 2;
    path.push(i / span, -1, i / span, 1);
    if (i) index.push(k - 2, k, k + 1, k - 2, k + 1, k - 1);
  }
  shape.setIndex(index);
  shape.setAttribute('position', verts);
  shape.setAttribute('uv', new Float32BufferAttribute(path, 2));
  const ribbon = new Mesh(
    shape,
    new ShaderMaterial({
      transparent: true,
      side: DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
    varying vec2 mark;
    void main(){
      vec4 centre=modelViewMatrix*vec4(position,1.);
      centre.y+=uv.y*(.016+.042*(1.-uv.x));
      mark=uv;
      gl_Position=projectionMatrix*centre;
    }`,
      fragmentShader: `
    varying vec2 mark;
    void main(){
      float v=abs(mark.y);
      float soft=exp(-v*v*6.);
      float core=exp(-v*v*63.);
      float fade=pow(max(0.,1.-mark.x),1.45);
      vec3 radiance=mix(vec3(.92,.32,.058),vec3(1.27,.84,.29),core);
      gl_FragColor=vec4(radiance,(.45*soft+.51*core)*fade);
      #include <colorspace_fragment>
    }`,
    }),
  );
  ribbon.frustumCulled = false;
  ribbon.visible = false;
  scene.add(ribbon);
  const head = new Vector3();
  const points: Vector3[] = [];
  return (show: boolean) => {
    ribbon.visible = show;
    if (!show) {
      points.length = 0;
      return;
    }
    node.getWorldPosition(head);
    if (points.length > span) points.pop();
    points.unshift(head.clone());
    for (let i = 0; i <= span; i++) {
      const { x, y, z } = points[Math.min(i, points.length - 1)]!;
      verts.setXYZ(2 * i, x, y, z);
      verts.setXYZ(2 * i + 1, x, y, z);
    }
    verts.needsUpdate = true;
  };
}

export function wake(scene: Scene, root: Object3D) {
  const sides = ['CheekEast', 'CheekWest'].map((name) => trail(scene, root.getObjectByName(name)!));
  return (show: boolean) => {
    for (const side of sides) side(show);
  };
}
