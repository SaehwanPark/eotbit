import { Color, Group, InstancedMesh, Object3D, type Plane, type Texture } from 'three';
import { mulberry32 } from '../../../domain/shared/prng';
import type { Minerals } from './mineral';
import type { Fragment } from './remains';
import { addInstanceBatches } from './instanceBatches';
import { wash } from './rain';
import { northBank, valleyAir, type AirColumn } from './mist';

export function outcrops(
  pieces: Fragment[],
  stone: Minerals,
  sky: Texture,
  foreground: Plane,
  air: AirColumn,
) {
  const next = mulberry32(81931);
  const cliffs = new Group();
  const m = stone.material;
  m.envMap = sky;
  m.envMapIntensity = 0.637;
  m.clippingPlanes = [foreground];
  m.customProgramCacheKey = () => 'WindgapStones';
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air);
    const pos = 'varying vec3 quarryPoint;\n';
    shader.vertexShader =
      pos +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      quarryPoint=(instanceMatrix*vec4(position,1.)).xyz;
    `,
      );
    shader.fragmentShader =
      pos +
      wash +
      valleyAir +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      vec3 p=quarryPoint;
      float cloud=seep(p.xz*.58+p.y*.278);
      float bed=seep(p.xz*2.957+p.y*4.+.913*cloud);
      float vein=texelRoughness.b;
      float lichen=smoothstep(.47,.68,bed*.4+cloud*.26+vein*.29+.154*seep(p.xz*51.+p.y*38.));
      float root=smoothstep(-.037,.33,p.y);
      diffuseColor.rgb*=mix(vec3(.781,.848,.879),vec3(.729,.756,.511),lichen)*(.806+.349*root);
      diffuseColor.rgb*=.72+.424*texelRoughness.r;
      roughnessFactor=clamp(roughnessFactor+.137*lichen-.21*cloud,.254,.94);
    `,
        )
        .replace(
          '#include <fog_fragment>',
          `
      // At the distant lip the base is in the same wet air as the face
      // below. The standard field fog still hides the far clip plane.
      float reach=length(cameraPosition-quarryPoint);
      float rise=smoothstep(21.,81.,reach)*(1.-smoothstep(121.,206.,reach));
      vec3 materialFog=gl_FragColor.rgb;
      ${northBank}
      // Let the rear stones pick up the valley light above the low bank.
      #ifdef USE_FOG
        float farLip=smoothstep(2.,12.,behind)*(1.-smoothstep(23.,40.,behind))
                    *smoothstep(14.,32.,reach)*(1.-smoothstep(10.,24.,acrossBank));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.32*farLip);
      #endif
      if(rise>.001) gl_FragColor.rgb=mix(gl_FragColor.rgb,air(materialFog,quarryPoint),.741*rise);
      `,
        );
  };

  const pose = new Object3D();
  const tint = new Color();
  for (const [key, block] of stone.blocks) {
    const rows = pieces.filter((p) => p.shape === key);
    if (!rows.length) continue;
    const batch = new InstancedMesh(block.geometry, m, rows.length);
    batch.name = key;
    batch.castShadow = key !== 'Chip' && key !== 'Talus';
    batch.receiveShadow = true;
    for (const [i, p] of rows.entries()) {
      pose.position.set(p.x, p.y, p.z);
      pose.rotation.y = p.yaw;
      const scale = p.radius / block.radius;
      pose.scale.set(scale, p.height / block.rise, scale);
      pose.updateMatrix();
      batch.setMatrixAt(i, pose.matrix);
      const earth = next();
      const tone = 0.758 + next() * 0.395;
      batch.setColorAt(
        i,
        tint.setRGB(1.05 - 0.158 * earth, 1, 0.915 + 0.115 * earth).multiplyScalar(tone),
      );
    }
    addInstanceBatches(cliffs, batch, 8);
  }
  return cliffs;
}
