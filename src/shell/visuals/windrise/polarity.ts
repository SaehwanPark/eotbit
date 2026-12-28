import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  RingGeometry,
  SphereGeometry,
} from 'three';
import type { World } from '../../../simulation/worldRuntime';
import { emitLight } from '../../engine/bloom';
import { createSlashEffect } from '../slashEffect';
import { rest } from './fitData';
import type { Pose } from './pose';
import { spill } from './spill';
import type { WindSkin } from './skin';

export function luminous(skin: WindSkin, root: Group) {
  const { meshes, blade } = skin;
  function light(name: string) {
    const mesh = meshes.get('Wind.' + name)!;
    mesh.castShadow = mesh.receiveShadow = false;
    if (!(mesh.material instanceof MeshStandardMaterial)) throw Error('발광부 재질 누락');
    mesh.material.dispose();
    const shader = new MeshBasicMaterial();
    mesh.material = shader;
    return { mesh, shader };
  }
  const heart = light('Snow'),
    rim = light('Ice');
  const illuminate = spill(blade, rim.shader);
  const seams = ['Inlay', 'Polarity'].map((name) => {
    const mesh = meshes.get('Wind.' + name)!;
    if (!(mesh.material instanceof MeshStandardMaterial)) throw Error('속성광 누락');
    return mesh.material;
  });
  const beam = new Object3D();
  beam.name = 'WindriseReflection';
  const spark = new Mesh(
    new SphereGeometry(1, 14, 8),
    new MeshBasicMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  blade.add(beam, spark);
  emitLight(spark);
  const accent = new Color();
  const call = new Mesh(
    new RingGeometry(0.87, 0.92, 64),
    new MeshBasicMaterial({
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      forceSinglePass: true,
    }),
  );
  const silk = { value: false };
  call.material.customProgramCacheKey = () => 'Rhythm';
  call.material.onBeforeCompile = (s) => {
    s.uniforms['silk'] = silk;
    s.vertexShader =
      'varying vec2 band;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nband=position.xy;',
      );
    s.fragmentShader =
      'varying vec2 band; uniform bool silk;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      if(silk){
        float v=(length(band)-.8942)/.025;
        float g=exp(-v*v*28.);
        float ripple=.73+.243*sin(band.y*21.+sin(band.x*16.));
        diffuseColor.a*=.81*g+.233*ripple*exp(-v*v*2.3);
      }
      #include <opaque_fragment>
    `,
      );
  };
  call.position.y = 0.035;
  call.rotation.x = -Math.PI / 2;
  root.add(call);
  const release = createSlashEffect(root);
  function update(world: World, p: Pose, danger: boolean, lumen = false) {
    const f = world.fighter;
    const dark = f.polarity === 'black';
    const alive = f.hp > 0;
    accent.set(dark ? 0xff3145 : 0x5cdcff);
    const lit = p.power * (danger ? 0.75 : 1);
    const heat = dark ? 0.95 : 1.63;
    const amount = alive ? 1 : Math.min(1, p.power / 0.38);
    if (dark) {
      seams[0]!.color.setRGB(0.44, 0.011, 0.005);
      seams[1]!.color.setRGB(0.82, 0.019, 0.007);
    } else {
      seams[0]!.color.setRGB(0.006, 0.335, 0.51);
      seams[1]!.color.setRGB(0.011, 0.59, 0.81);
    }
    for (const [i, mat] of seams.entries()) {
      mat.emissive.copy(mat.color);
      mat.emissiveIntensity = (i === 0 ? 0.95 : 1.88) * amount;
      mat.color.multiplyScalar(amount);
    }
    heart.shader.color.set(dark ? 0x130c18 : 0xe5fcff).multiplyScalar(dark ? 1 : 1.15 + lit * heat);
    rim.shader.color.copy(accent).multiplyScalar((dark ? 1.01 : 0.68) + lit * heat);
    rim.shader.opacity = 1;
    release(f, rim.shader, lumen);
    rim.shader.color.multiplyScalar(rim.shader.opacity);
    rim.shader.opacity = 1;
    beam.position.y = rest.mouth + 0.5 * rest.length * p.length;
    beam.scale.y = p.length;
    heart.mesh.visible = rim.mesh.visible = beam.visible = amount > 0;
    illuminate(dark, p.length, lit, beam.visible);
    const elapsed = f.now - f.lastSwitch;
    const rhythm = f.lastRhythm === f.lastSwitch;
    const ignition = elapsed / (rhythm ? 3 : 4);
    spark.visible = alive && ignition < 1 && f.action.kind !== 'GUARD';
    if (spark.visible) {
      spark.material.color.copy(accent).multiplyScalar(1.85);
      spark.material.opacity = 1 - ignition * 0.84;
      const r = (rhythm ? 0.087 : 0.063) * (1 - ignition * 0.55);
      spark.scale.set(r, 1.47 * r, r);
      spark.position.y = rest.mouth + p.length * rest.length;
    }
    const flash = rhythm && elapsed < 8;
    const cue = f.rhythmCueReady;
    silk.value = lumen;
    call.position.y = lumen ? 0.056 : 0.035;
    const cast = f.action.kind === 'RELEASE_RANGED' ? f.age / (f.action.end - f.started) : null;
    call.visible = alive && (cue || flash || cast !== null);
    if (call.visible) {
      call.material.color.copy(accent);
      if (cue) call.material.color.set(0xffffff);
      call.scale.setScalar(cast !== null ? 1 + cast * 1.8 : cue ? 0.93 : 0.71 + elapsed / 13);
      call.material.opacity = cast !== null ? 1 - cast : cue ? 0.88 : 0.86 * (1 - elapsed / 8);
    }
  }
  return { beam, update, accent };
}
