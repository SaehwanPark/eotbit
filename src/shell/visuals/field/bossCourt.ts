import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  SphereGeometry,
  Group,
  Vector3,
  type Plane,
  type Scene,
} from 'three';
import { bossDoor, plainVersion } from '../../../domain/progression/journey';
import type { Boss } from '../../../simulation/bosses/boss';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';
import { Facets } from '../facets';

function paving(radius: number) {
  const marks = new Facets();
  const box = new BoxGeometry();
  const pose = new Object3D();
  const inset = 0x293e46,
    edge = 0xb3c5c1;
  function ring(r: number, width: number, tint: number) {
    marks.stamp(
      new RingGeometry(r - width, r, 144),
      new Matrix4().makeRotationX(-Math.PI / 2),
      tint,
    );
  }
  for (const r of [2.2, 5.8, 10.9, 16, radius - 0.6]) {
    ring(r, 0.075, inset);
    ring(r + 0.14, 0.028, edge);
  }
  for (let i = 0; i < 64; i++) {
    const angle = (Math.PI * i) / 32;
    const x = Math.sin(angle),
      z = Math.cos(angle);
    const main = i % 8 === 0;
    const major = i % 4 === 0;
    pose.rotation.y = angle;
    for (const r of [5.8, 10.9, 16]) {
      const length = main ? 1.23 : major ? 0.52 : 0.18;
      pose.position.set(x * (r - 0.17 - length / 2), 0, z * (r - 0.17 - length / 2));
      pose.scale.set(main ? 0.17 : 0.065, 0.005, length);
      pose.updateMatrix();
      marks.stamp(box, pose.matrix, major ? edge : inset);
    }
    if (main) {
      pose.position.set(x * 8.15, 0, z * 8.15);
      pose.rotation.y = angle + Math.PI / 4;
      pose.scale.set(0.8, 0.007, 0.8);
      pose.updateMatrix();
      marks.stamp(box, pose.matrix, inset);
      pose.scale.set(0.52, 0.009, 0.52);
      pose.updateMatrix();
      marks.stamp(box, pose.matrix, edge);
    }
  }
  return marks.mesh();
}

function gate() {
  const parts = new Facets();
  const box = new BoxGeometry();
  const pose = new Object3D();
  function piece(
    x: number,
    y: number,
    width: number,
    height: number,
    depth: number,
    color: number,
    angle = 0,
  ) {
    pose.position.set(x, y, 0);
    pose.rotation.z = angle;
    pose.scale.set(width, height, depth);
    pose.updateMatrix();
    parts.stamp(box, pose.matrix, color);
  }
  for (const side of [-1, 1]) {
    const x = side * 5.9;
    piece(x, 0.25, 2.1, 4, 1.84, 0x324b58);
    piece(x, 2.28, 1.84, 0.18, 1.68, 0x7c979f);
    piece(x, 4.92, 1.36, 5.14, 1.2, 0x526b75);
    piece(x, 5.42, 0.08, 4, 1.22, 0x9bd5da);
    piece(x, 7.51, 1.46, 0.17, 1.26, 0x7c979f);
    piece(side * 4.8, 7.86, 4.7, 0.57, 1.35, 0x2c4759, side * -0.07);
    piece(side * 3.8, 8.49, 4.62, 0.46, 1.1, 0x66848b, side * -0.07);
  }
  piece(0, 8.8, 1.14, 1.14, 0.48, 0x324b58, Math.PI / 4);
  piece(0, 8.8, 0.7, 0.7, 0.5, 0x73babe, Math.PI / 4);
  return parts.mesh();
}

function revealBoots(material: MeshBasicMaterial) {
  const shins = new Vector3();
  material.onBeforeCompile = (shader) => {
    shader.uniforms['shins'] = { value: shins };
    // 시선과의 거리를 면 안에서 구해야 원통의 성긴 꼭짓점 사이에서도 양발이 드러난다.
    const varying = 'varying vec3 vSightOffset; varying vec2 frontier;\n';
    shader.vertexShader =
      varying +
      'uniform vec3 shins;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec3 offset = (modelMatrix * vec4(position, 1.)).xyz - shins;
        frontier=vec2(length(offset.xz),position.y+.445);
        vSightOffset = cross(normalize(cameraPosition - shins), offset);`,
      );
    // 원통 바깥에서 보는 앞면만 걷는다. 안쪽에서 보는 경계와 별도 바닥 선은 그대로 둔다.
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (gl_FrontFacing) diffuseColor.a *= smoothstep(.52, 1.35, length(vSightOffset));
        // Leave the playable radius on the ground. Only the part of the
        // boundary within reach should rise above it like a curtain.
        float nearEdge = 1.-smoothstep(2.7,12.7,frontier.x);
        float air = smoothstep(.05,.89,frontier.y);
        float wake=exp(-frontier.y*9.1);
        diffuseColor.a *= mix(.434*wake,1.-.49*air,nearEdge);`,
      );
  };
  return shins;
}

export function createBossCourt(
  scene: Scene,
  field: Field,
  boss: Boss,
  foreground: Plane,
  crest?: Group,
) {
  const { arena } = boss;
  const entry = bossDoor(field.layout.graph, arena);
  const windgap = field.layout.generatorVersion === plainVersion && field.layout.stageId === 1;
  const firstGate = windgap && boss.kind === 'monolith';
  if (firstGate && !crest) throw Error('[model] 바람마루 선돌지기 문 누락');
  const pillars = crest ?? gate();
  const angle = Math.atan2(entry.x - arena.x, entry.z - arena.z);
  pillars.position.set(entry.x, arena.elevation, entry.z);
  pillars.rotation.y = angle;
  if (pillars instanceof Mesh) pillars.material.clippingPlanes = [foreground];
  // The dressed stone carries the interior joints. Keep the actual combat edge.
  const bareEdge = !!crest || (windgap && boss.kind === 'eclipse');
  const edge = arena.flatRadius - 0.6;
  const marks = bareEdge
    ? new Mesh(
        new RingGeometry(edge - 0.054, edge + 0.027, 256).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ color: 0xafcfda }),
      )
    : paving(arena.flatRadius);
  marks.position.set(arena.x, arena.elevation + (bareEdge ? 0.031 : 0.014), arena.z);
  if (field.layout.stageId === 2) {
    if (boss.kind === 'eclipse') marks.rotation.z = Math.atan(0.028);
    else marks.position.y = -1;
  }
  marks.material.transparent = true;
  marks.material.forceSinglePass = true;
  marks.material.opacity = 0.52;
  marks.material.depthWrite = false;
  const boundary = new Mesh(
    new CylinderGeometry(edge, edge, 0.89, 96, 1, true),
    new MeshBasicMaterial({
      color: 0xb7e8ff,
      transparent: true,
      depthWrite: false,
      opacity: 0.14,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  );
  boundary.position.set(arena.x, arena.elevation + 0.43, arena.z);
  const shins = firstGate ? revealBoots(boundary.material) : null;
  scene.add(pillars, marks, boundary);
  // 들머리에서 봤던 일식이 정상의 문 바로 위에 남는다.
  if (boss.kind === 'eclipse' && field.layout.stageId === 1) {
    const sun = new Group();
    const shadow = new Mesh(
      new SphereGeometry(5, 32, 24),
      new MeshBasicMaterial({ color: 0x162332 }),
    );
    const corona = new MeshBasicMaterial({ color: 0xffedbf, side: DoubleSide });
    sun.add(shadow, new Mesh(new RingGeometry(5.05, 5.48, 96), corona));
    for (let i = 0; i < 4; i++)
      sun.add(new Mesh(new RingGeometry(6.4, 6.54, 96, 1, (i * Math.PI) / 2, 1.33), corona));
    sun.position.set(arena.x - 10, arena.elevation + 37, arena.z);
    sun.lookAt(0, 0, 0);
    scene.add(sun);
  }
  return ({ x, ground, z }: World) => {
    boundary.visible =
      (boss.active && boss.arena === arena) || (boss.kind === 'eclipse' && !!field.night?.active);
    if (boundary.visible) shins?.set(x, ground + 0.32, z);
    marks.visible = Math.abs(z - arena.z) < 105;
    if (bareEdge) marks.material.opacity = boundary.visible ? 0.55 : 0.194;
    pillars.visible =
      marks.visible || (field.layout.generatorVersion === 6 && Math.abs(z - arena.z) < 225);
  };
}
