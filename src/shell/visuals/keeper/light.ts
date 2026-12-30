import {
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointLight,
  SphereGeometry,
  Vector2,
  type Group,
  type Scene,
} from 'three';
import { contactDepth } from '../../../simulation/enemyRuntime';
import { emitLight } from '../../engine/bloom';
import { opening } from '../windrise/overcast';
import type { StoneCue } from './score';

const azure = new Color(0.061, 0.668, 1);
const snow = new Color(0.54, 0.973, 1);
const garnet = new Color(1, 0.008, 0.032);
const ink = new Color(0.0018, 0.002, 0.004);

// These are the actual closed Blender strokes. Allow a narrow filter
// footprint at grazing distances so that the band cannot break into dots.
function lettering(m: MeshStandardMaterial, width: number) {
  const viewport = new Vector2();
  const pixels = { value: 720 };
  m.onBeforeRender = (renderer) => {
    pixels.value = renderer.getDrawingBufferSize(viewport).y;
  };
  m.customProgramCacheKey = () => 'KeeperOrbit' + width;
  m.onBeforeCompile = (shader) => {
    shader.uniforms['pictureHeight'] = pixels;
    shader.vertexShader =
      'uniform float pictureHeight;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float zEye=-(modelViewMatrix*vec4(position,1.)).z;
      float pixel=2.*zEye/(projectionMatrix[1][1]*pictureHeight);
      float reach=clamp(1.08*pixel-${width},0.,.015);
      transformed+=objectNormal*reach;
      `,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float slope=abs(dot(normal,normalize(vViewPosition)));
      diffuseColor.a*=smoothstep(.03,.955,slope);
      #include <opaque_fragment>
      `,
    );
  };
}

// The broken cloud lights the high east-facing facets. Modulate only the
// daylight already reaching the stone. The idle aperture remains unlit.
function relief(m: MeshStandardMaterial, approach: { value: number }) {
  m.customProgramCacheKey = () => 'KeeperRelief';
  m.onBeforeCompile = (shader) => {
    shader.uniforms['approach'] = approach;
    shader.fragmentShader =
      'uniform float approach;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 slope = normal * mat3(viewMatrix);
      float exposed = smoothstep(.18,.83,dot(slope,normalize(vec3(.79,.59,.17))));
      outgoingLight += approach * mix(-.52, 2.65, exposed) *
        (reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular);
      #include <opaque_fragment>
      `,
      );
  };
}

function surfaces(root: Group, approach: { value: number }) {
  const sets = new Map<string, Set<MeshStandardMaterial>>();
  const sky = opening();
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const m = o.material;
    if (!(m instanceof MeshStandardMaterial)) throw new Error('선돌지기 재질 오류 ' + o.name);
    const key = m.name.replace(/^Gate\./, '');
    const items = sets.get(key) ?? new Set<MeshStandardMaterial>();
    items.add(m);
    sets.set(key, items);
    if (key === 'Basalt' || key === 'Sill') {
      o.castShadow = o.receiveShadow = true;
      m.envMap = sky;
      relief(m, approach);
      m.envMapIntensity = key === 'Basalt' ? 0.37 : 0.48;
      for (const texture of [m.map, m.normalMap, m.roughnessMap])
        if (texture) texture.anisotropy = 4;
      return;
    }
    if (key === 'Veil' || key === 'Letters') {
      m.transparent = true;
      m.depthWrite = false;
      m.color.copy(ink);
      m.opacity = 0;
      lettering(m, key === 'Letters' ? 0.0125 : 0.0105);
      return;
    }
    if (key === 'Eye' || key === 'Bottom') m.color.copy(ink);
    if (key === 'Eye' || key === 'Lip' || key === 'Trace' || key === 'Arc' || key === 'Pair')
      emitLight(o);
  });
  return (name: string, color: Color, amount: number, opacity = 1) => {
    for (const m of sets.get(name)!) {
      m.emissive.copy(color);
      m.emissiveIntensity = amount;
      m.opacity = opacity;
    }
  };
}

export function aperture(root: Group, scene: Scene) {
  const approach = { value: 0 };
  const illuminate = surfaces(root, approach);
  const halo = root.getObjectByName('Halo')!;
  const apertureLight = new PointLight(0xffffff, 0, 2.62, 2);
  const mouth = root.getObjectByName('BeamOrigin')!;
  const contact = new PointLight(0xd4e7f3, 0, 1.25, 2);
  const fanLight = new PointLight(0x73ddff, 0, 1.74, 2);
  const bud = new Mesh(new SphereGeometry(1, 32, 20), new MeshBasicMaterial());
  const fan = root.getObjectByName('FanOrigin')!;
  // The first sight of the keeper must not change the lighting shader
  // on every stone of the road. Keep the lights registered and use the
  // original ports for their world transforms, even after a rush.
  scene.add(fanLight, contact, apertureLight);
  fan.add(bud);
  emitLight(bud);

  return (c: StoneCue | null) => {
    if (!c) {
      fanLight.intensity = contact.intensity = apertureLight.intensity = 0;
      return;
    }
    approach.value = c.spread;
    // As the ring closes the bore catches the inner bevels first. Keep
    // the core, beam and moving fan anchored to their original ports.
    const focus = c.opening && c.beam && !c.night ? c.force * (1 - c.brace) : 0;
    apertureLight.distance = 2.62 - 0.89 * focus;
    mouth.localToWorld(apertureLight.position.set(0, 0, -0.558 + 0.151 * focus));
    fan.getWorldPosition(fanLight.position);
    const { night, force, armed, hit, brace, broken } = c;
    const shade = night ? garnet : azure;
    const active = broken || !c.active ? 0 : 1;
    const calm = active * (1 - brace);
    // Keep a small steady pupil above the lower, flashing launch port.
    // Neither the beam axis nor the fan origin follows an opening plate.
    const core = calm * (1 - (c.opening ? 0.231 : 0.76) * c.fan);
    const light = night ? 0 : Math.max(core * 0.36, force, Number(armed));
    const ring = night ? active * (0.86 + 0.6 * force) : light;
    const fired = Number(armed);
    const vent = light * (0.75 + 0.25 * Math.cos(c.tick * 0.125));
    // Let the contacted relief catch the flash. A shared emissive change
    // would light the fragments on the ground and the back of the gate.
    contact.position.set(-c.shear, 0, c.impact);
    if (contact.position.lengthSq() < 1e-8) contact.position.z = -1;
    contact.position.setLength(contactDepth + 0.059);
    contact.position.y = -0.77 * c.drop;
    root.localToWorld(contact.position);
    contact.intensity = 2.87 * hit * hit;
    const pearl = c.opening && !c.beam ? c.fan * 0.414 : 0;
    illuminate('Eye', snow, light * (1.32 + force + 1.19 * fired) + pearl);
    illuminate('Lip', azure, light * (0.87 + force));
    illuminate('Reticle', azure, vent * 0.61);
    illuminate('Trace', shade, ring * (night ? 3.47 : 1.21));
    illuminate('Arc', shade, night ? 0.26 * ring : light * (0.95 + force * 0.41));
    illuminate('Line', shade, night ? 0.052 * force : 0.54 * force + 0.43 * c.strike);
    illuminate('Stitch', shade, night ? 0.12 * force : 0.82 * force + 0.196 * c.fan);
    illuminate('Pair', garnet, 1.18 * c.cross + 2.51 * c.pair);
    halo.visible = force * calm > 0.003;
    const fade = (night ? 0.44 : 0.57) * calm * force;
    illuminate('Letters', shade, 1.47, fade);
    illuminate('Veil', shade, 1.35, 0.916 * fade);

    apertureLight.color.copy(shade);
    apertureLight.intensity = night ? 0.144 * ring : (light + 0.26 * c.kick) * 2.31;
    fanLight.intensity = c.fan * (c.opening ? 0.478 : 0.19) + c.strike * 1.18;
    bud.visible = c.fan > 0.18;
    bud.scale.setScalar((c.opening ? 0.065 : 0.042) * c.fan + 0.072 * c.strike);
    bud.material.color.copy(snow).multiplyScalar(c.fan * 0.826 + c.strike * 1.63);
  };
}
