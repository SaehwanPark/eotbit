import {
  type Box3,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  type Matrix4,
  MeshStandardMaterial,
  Object3D,
  type Texture,
  Vector3,
  Vector4,
} from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import type { Terrain } from '../../../domain/world/terrain';
import { brokenCourses, grade, north, onset, paving, south, sward } from './banks';
import { centreZ, noiseField, ramp, turn } from './range';
import type { Fragment } from './remains';
import type { FlagBed, shelter } from './roots';
import { addInstanceBatches } from './instanceBatches';
import { tuft } from './tuft';
import { northBank } from './mist';

const axis = new Vector3();

// In leaves(), uv.x is in [0, 1] and gust never exceeds .66 + .211 + .16 + .127.
// Each local displacement is a dot product with a column of instanceMatrix,
// divided by the X column length. Include non-uniform height and yaw.
export function allowForWind(bounds: Box3, pose: Matrix4) {
  const scaleX = axis.setFromMatrixColumn(pose, 0).length();
  const maxMove = 0.474 * 1.158 * bounds.max.y * (pose.getMaxScaleOnAxis() / scaleX);
  bounds.expandByScalar(maxMove + 0.02);
}

function leaves(sky: Texture) {
  const time = { value: 0 };
  // xy holds the last grounded point. zw relaxes in place, never following
  // a lifted shoe. The paving samples already exclude air and missing floors.
  const marks = Array.from({ length: 4 }, () => new Vector4(0, 0, 0, 0));
  let previous = -Infinity;
  function press(tick: number, feet: readonly [Vector3, Vector3, Vector3, Vector3]) {
    const elapsed = tick - previous;
    previous = tick;
    for (const [i, p] of feet.entries()) {
      const m = marks[i]!;
      const heel = feet[i & ~1]!,
        toe = feet[i | 1]!;
      const dx = toe.x - heel.x,
        dz = toe.z - heel.z;
      const length = Math.hypot(dx, dz);
      const load = 1 - MathUtils.smoothstep(p.y, 0.005, 0.028);
      const recovery = elapsed < 0 ? 0 : Math.max(0, Math.hypot(m.z, m.w) - elapsed / 8);
      if (load > recovery && length > 0.04) {
        m.set(p.x, p.z, (dx * load) / length, (dz * load) / length);
      } else {
        const fade = recovery / Math.max(0.0001, Math.hypot(m.z, m.w));
        m.z *= fade;
        m.w *= fade;
      }
    }
  }
  const m = new MeshStandardMaterial({
    vertexColors: true,
    side: DoubleSide,
    roughness: 0.69,
    envMap: sky,
    envMapIntensity: 0.35,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms['breeze'] = time;
    shader.uniforms['footPress'] = { value: marks };
    const data = 'varying vec2 leaf;\n';
    shader.vertexShader =
      data +
      'uniform float breeze;\n' +
      'attribute vec2 stem; uniform vec4 footPress[4];\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      leaf=uv;
      vec3 root=instanceMatrix[3].xyz;
      // Wind moves through the bunches in world space. No root translation.
      float t=dot(root.xz,vec2(.771,.317))+breeze*2.16;
      float gust=.66+.211*sin(t)+.16*sin(1.81*t+1.7*root.z)+.127*cos(2.74*t+root.x);
      float move=uv.x*max(0.,position.y)*gust;
      transformed+=vec3(-.427,-.089,.182)*mat3(instanceMatrix)*move/length(instanceMatrix[0].xyz);
      vec2 base=(instanceMatrix*vec4(stem.x,0.,stem.y,1.)).xz;
      vec2 bend=vec2(0.);
      for (int i=0;i<4;i++) {
        vec4 mark=footPress[i];
        vec2 delta=base-mark.xy;
        vec2 push=mark.zw*(1.-smoothstep(.004,.052,dot(delta,delta)));
        if(dot(push,push)>dot(bend,bend)) bend=push;
      }
      // Fold about the fixed root, keeping lateral travel inside the gust envelope.
      float lever=smoothstep(0.,.78,uv.x);
      vec3 down=vec3(bend.x,0.,bend.y)*mat3(instanceMatrix)/length(instanceMatrix[0].xyz);
      transformed.xz=mix(transformed.xz,position.xz,length(bend)*lever)
                   +down.xz*.51*max(0.,position.y)*lever;
      transformed.y*=1.-.84*length(bend)*lever;
    `,
      );
    shader.fragmentShader =
      data +
      shader.fragmentShader
        .replace('#include <fog_fragment>', northBank)
        .replace(
          '#include <normal_fragment_begin>',
          `
      #include <normal_fragment_begin>
      normal*=faceDirection;
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      float high=smoothstep(.28,.931,leaf.x);
      float rim=1.-abs(dot(normal,normalize(vViewPosition)));
      float farBank=smoothstep(6.,38.,length(vViewPosition));
      outgoingLight*=(.396+.351*high)*(1.-.377*farBank);
      outgoingLight+=vec3(.023,.023,.017)*high*rim*(.588+leaf.y)*(1.-.414*farBank);
      // A small wet bead at the tips. It catches the east light only
      // near the half vector and never outshines a white projectile.
      vec3 sun=mat3(viewMatrix)*normalize(vec3(10.,15.,-17.));
      vec3 halfway=normalize(sun+normalize(vViewPosition));
      float pearl=pow(max(dot(halfway,normal),0.),102.)*smoothstep(.592,.947,leaf.x);
      outgoingLight+=vec3(.399,.43,.46)*(1.-farBank)*pearl;
      #include <opaque_fragment>
    `,
        );
  };
  return { m, time, press };
}

interface Bunch {
  x: number;
  z: number;
  y: number;
  hue: number;
  size: number;
}

function seed(terrain: Terrain, rocks: Fragment[], bed: FlagBed) {
  const roots: Bunch[][] = [[], [], []];
  const next = mulberry32(80172);
  const cloud = noiseField(187),
    variation = noiseField(331);
  function clump(x: number, z: number, scale: number, broken = false) {
    const edge = terrain.edgeDistance(x, z);
    if (edge > 2.47 || (!broken && (onset(z) < 0.057 || paving(x, z) < -1.337))) return;
    const hue = cloud(x * 0.276, z * 0.419);
    const yard = ramp(26, 18, Math.hypot(x, z - centreZ));
    const windCut = ramp(
      -0.34,
      0.49,
      cloud(x * 0.526, z * 0.32) + 0.324 * hue + 0.231 * variation(x * 1.773, z * 1.175),
    );
    const boundary = ramp(0.054, 0.397, Math.abs(Math.hypot(x, z - centreZ) - 21.4));
    const size =
      scale *
      (0.829 + next() * 0.31) *
      (0.67 + 0.427 * windCut) *
      (1 - yard * (0.83 - 0.756 * windCut)) *
      boundary;
    if (size < 0.28 || !bed.free(x, z, size * 0.156)) return;
    const y = grade(terrain, x, z) - 0.011;
    roots[next() < 0.47 ? 1 : 0]!.push({ x, y, z, hue, size });
    if (next() < 0.058 + 0.103 * hue)
      roots[2]!.push({ x, y, z, hue, size: size * (0.683 + 0.374 * next()) });
  }
  for (let i = 0; i < 389 * (south - north); i++) {
    const x = (next() - 0.5) * 52,
      z = north + next() * (south - north);
    const edge = terrain.edgeDistance(x, z);
    if (edge > 2.15) continue;
    const wet = sward(x, z);
    const cleft = ramp(-0.927, 0.537, paving(x, z));
    const thicket = variation(x * 1.78, z * 1.993);
    const k = 0.66 * wet + 0.425 * cleft + 0.216 * thicket * cleft;
    if (next() > k * onset(z)) continue;
    const count = 1 + Math.floor(next() * (1.39 + 2.836 * wet));
    for (let j = 0; j < count; j++) {
      const d = 0.37 * next(),
        a = next() * turn;
      clump(
        x + d * Math.cos(a),
        z + d * Math.sin(a),
        (0.693 + 0.467 * wet + 0.327 * next()) * (0.79 + 0.341 * cleft),
      );
    }
  }
  // Denser at the damp base of rock, including the irregular stones
  // that interrupt a verge. Leave the centres of the fitted flags bare.
  for (const p of rocks) {
    if (p.radius < 0.283 || p.y < -2.21) continue;
    const start = turn * next();
    for (let j = 0; j < 14 * p.radius; j++) {
      const angle = start + next() * 4.5,
        r = p.radius * (0.77 + next() * 0.723);
      clump(p.x + r * Math.cos(angle), p.z + r * Math.sin(angle), 0.615 + 0.526 * next());
    }
  }
  for (const start of brokenCourses)
    for (let i = 0; i < 1626; i++) {
      const x = (next() - 0.5) * 22;
      const z = start - 1 - next() * 15.1;
      const patch = variation(x * 0.543 + z * 0.38, z * 0.871) + 0.27 * cloud(x * 2.1, z * 1.73);
      if (patch < 0.073 || Math.abs(x) < 0.67) continue;
      const size = (0.278 + 0.443 * patch) * ramp(0.687, 3.3, Math.abs(x));
      clump(x, z, size, true);
      clump(x + 0.153, z - 0.107, size * 0.785, true);
    }
  return roots;
}

export function meadow(
  terrain: Terrain,
  rocks: Fragment[],
  sky: Texture,
  soil: { bed: FlagBed; shade: ReturnType<typeof shelter> },
) {
  const { m, time, press } = leaves(sky);
  const next = mulberry32(975834),
    pose = new Object3D(),
    color = new Color();
  const plants = new Group();
  for (const [k, bunches] of seed(terrain, rocks, soil.bed).entries()) {
    const layer = new InstancedMesh(tuft(k), m, bunches.length);
    layer.receiveShadow = true;
    for (const [i, p] of bunches.entries()) {
      const r = p.size;
      pose.position.set(p.x, p.y, p.z);
      pose.rotation.y = next() * turn;
      pose.scale.set(r, r * (0.862 + 0.239 * next()), r);
      pose.updateMatrix();
      layer.setMatrixAt(i, pose.matrix);
      const dry = p.hue;
      layer.setColorAt(
        i,
        color
          .setRGB(0.826 + 0.26 * dry, 0.841 + 0.124 * dry, 0.813 - 0.152 * dry)
          .multiplyScalar((0.64 + 0.574 * next()) * soil.shade(p.x, p.z)),
      );
    }
    addInstanceBatches(plants, layer, 8, { expand: allowForWind, maxFraction: 0.6 });
  }
  return {
    plants,
    press,
    update(tick: number) {
      time.value = tick / 60;
    },
  };
}
