import {
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Line3,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Group,
} from 'three';
import { release } from '../../../domain/combat/constants';
import type { World } from '../../../simulation/worldRuntime';
import type { Receiver } from './entry';
import type { Radiance } from './radiance';
import { noise, spectrum } from './spectrum';

const across = 10,
  steps = 56;
const vertexShader = `
  varying vec2 st;
  varying float r;
  uniform vec3 pivot;
  void main(){
    st=uv;
    r=distance(pivot,position);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const fragmentShader = `
  ${noise}
  ${spectrum}
  varying vec2 st;
  varying float r;
  uniform bool night,fanned;
  uniform float force,age;
  void main(){
    // Torn strands extend back along the path. Keep the red edge
    // much narrower than the opaque black crescent beneath it.
    float t=st.x, edge=1.-st.y;
    float taper=smoothstep(.0,.32,t)*(1.-smoothstep(.947,1.,t)*.221);
    float sweep=smoothstep(.0,.286,t)*(1.-smoothstep(.967,1.,t));
    vec3 q=vec3(t*7.146-age*.144,edge*11.5,age*.091);
    float curl=field(q);
    float smoothness=field(vec3(t*3.7-age*.217,edge*27.,1.972));
    float hair=field(vec3(t*5.7,edge*59.+curl*3.61,age*.183));
    float distanceToRim=edge-.117-.062*(curl-.49);
    float crest=fineLine(distanceToRim,night?.008:.012);
    float fringe=fineLine(distanceToRim-.072*(2.*curl-1.)-.171*(hair-.513),.008);
    float jag=field(vec3(t*68.,edge*3.1,age*.145))*.053;
    float loose=fineLine(distanceToRim+.055*cos(t*27.)+jag-.087,.005);
    float strip=falloff(distanceToRim,162.);
    float f=smoothstep(.223,.74,hair+.232*curl);
    float cutThrough=smoothstep(.51,.74,smoothness+.336*hair-.412*curl);
    float torn=field(vec3(t*12.38,edge*29.+2.*curl,age*.061));
    float solid=(1.-smoothstep(.239,.542+(curl-.49)*.43,edge))*
        smoothstep(.068,.159,edge)*smoothstep(.21,.369,taper+.36*hair);
    float shards=(1.-smoothstep(.33,.874,edge))*
        smoothstep(.407,.714,smoothness+hair*.32-edge*.649)*step(.161,edge);
    float ring=max(crest,max(fringe*f,loose*smoothness));
    solid*=1.-smoothstep(.207,.419,edge)*cutThrough;
    vec3 color;
    float alpha;
    if(night){
      vec3 ink=mix(obsidian,wine,.014+.077*curl);
      color=mix(ink,carmine,clamp(1.02*ring+.221*strip+.056*shards*hair,.0,1.));
      color=mix(color,ember,crest*.71);
      alpha=max(max(solid,shards*.902*torn),max(ring,strip*.836));
    }else{
      color=mix(hoar,snow,clamp(.359*strip+ring+.316*hair,0.,1.));
      alpha=.31*solid+.25*shards+.711*ring+strip*.431;
    }
    float inside=smoothstep(.461,.858,r);
    float haze=falloff(edge-.139,18.)*.132;
    alpha=clamp(alpha+haze,.0,1.)*(.69*taper+.31*sweep);
    alpha*=inside*force*(fanned?1.:.893);
    gl_FragColor=vec4(color,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }
`;

function ribbon(root: Group) {
  const g = new BufferGeometry();
  const ids: number[] = [],
    uv: number[] = [];
  for (let i = 0; i <= steps; i++)
    for (let j = 0; j <= across; j++) {
      const k = uv.length / 2;
      uv.push(i / steps, j / across);
      if (i && j) ids.push(k - across - 2, k - across - 1, k, k, k - 1, k - across - 2);
    }
  const coords = new Float32BufferAttribute(new Float32Array(uv.length * 1.5), 3).setUsage(
    DynamicDrawUsage,
  );
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setAttribute('position', coords);
  g.setIndex(ids);
  const uniforms = {
    night: { value: false },
    fanned: { value: false },
    force: { value: 0 },
    age: { value: 0 },
    pivot: { value: new Vector3() },
  };
  const mesh = new Mesh(
    g,
    new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    }),
  );
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.name = 'WindriseCut';
  root.add(mesh);
  return { coords, uniforms, mesh };
}

type Frame = { at: number; hilt: Vector3; tip: Vector3; crest: Vector3 };
type Point = 'hilt' | 'tip' | 'crest';
function hermite(knots: Frame[], u: number, key: Point, out: Vector3) {
  const k = Math.min(Math.floor(u), knots.length - 2),
    s = u - k;
  const a = knots[Math.max(0, k - 1)]![key],
    b = knots[k]![key];
  const c = knots[k + 1]![key],
    d = knots[Math.min(knots.length - 1, k + 2)]![key];
  const h = s * s * (3 - 2 * s),
    left = s * (s - 1) * (s - 1) * 0.421,
    right = s * s * (s - 1) * 0.421;
  out
    .copy(b)
    .multiplyScalar(1 - h - right)
    .addScaledVector(c, h + left)
    .addScaledVector(a, -left)
    .addScaledVector(d, right);
}

// Store the two ends only after the wrists, ground and victim have
// corrected the rig. For a free release, continue to the current angular
// reach of the actual combat sweep. A lock never creates that sector.
export function bladeWake(root: Group) {
  const { mesh, coords, uniforms } = ribbon(root);
  const knots: Frame[] = [];
  const hilt = new Vector3(),
    tip = new Vector3(),
    crest = new Vector3(),
    p = new Vector3();
  let stroke = -Infinity,
    previous = -Infinity;
  return (w: World, r: Receiver) => {
    mesh.visible = false;
    const f = w.fighter;
    const { action, started, now } = f;
    if (
      (action.kind !== 'ATTACK' && action.kind !== 'RELEASE_MELEE') ||
      f.lastSwitch > started ||
      f.hp <= 0
    ) {
      knots.length = 0;
      return;
    }
    if (stroke !== started || previous !== now - 1) knots.length = 0;
    previous = now;
    stroke = started;
    const releaseCut = action.kind === 'RELEASE_MELEE';
    const fan = releaseCut && !action.target;
    const t = now - action.activeAt;
    const weight = releaseCut || action.comboStep === 3;
    const danger =
      !releaseCut &&
      (w.barrage.shots.count > 0 ||
        w.barrage.beams.some((b) => b.active) ||
        w.field?.boss?.charge === 'warning' ||
        w.field?.boss?.charge === 'rush');
    const trail = fan ? 9 : danger ? 3 : weight ? 6 : 5;
    const end = releaseCut && action.target ? action.activeAt + 3 : action.recoveryAt;
    const fade = 1 - Math.max(0, now - end) / (fan ? 6 : 3);
    if (t < (fan ? 0 : -3) || fade <= 0 || (danger && now >= end)) return;
    const edge = r.tip.clone();
    if (fan && t >= 0) {
      const step = Math.min(1, t / (action.recoveryAt - action.activeAt - 1));
      const angle = action.angle + (step * 2 - 1) * release.slashHalfAngle;
      edge.set(
        w.x + release.slashReach * Math.sin(angle),
        r.tip.y,
        w.z - release.slashReach * Math.cos(angle),
      );
    }
    if (now < end) knots.push({ at: now, hilt: r.base.clone(), tip: r.tip.clone(), crest: edge });
    while (knots.length > trail + 1) knots.shift();
    if (t < 0 || knots.length < 2) return;
    const count = knots.length - 1;
    for (let i = 0; i <= steps; i++) {
      const s = (i / steps) * count;
      hermite(knots, s, 'hilt', hilt);
      hermite(knots, s, 'tip', tip);
      hermite(knots, s, 'crest', crest);
      if (fan) {
        const along = i / steps;
        const crestWeight = 1 - Math.pow(along, 5.7);
        crest.lerp(tip, 1 - crestWeight);
        crest.y += (0.147 + 0.48 * (1 - along)) * Math.sin(Math.PI * along);
      }
      for (let j = 0; j <= across; j++) {
        const q = j / across;
        const foot = fan ? 0.361 : 0.24;
        const length = foot + ((1 - foot) * q) / 0.883;
        p.lerpVectors(hilt, tip, length);
        const arc = fan ? Math.max(0, (q - 0.272) / 0.611) : 0;
        p.addScaledVector(crest, arc).addScaledVector(tip, -arc);
        coords.setXYZ(i * (across + 1) + j, p.x, p.y, p.z);
      }
    }
    coords.needsUpdate = true;
    mesh.visible = true;
    uniforms.pivot.value.set(w.x, w.ground + 1.13, w.z);
    uniforms.night.value = (releaseCut ? action.castPolarity : f.polarity) === 'black';
    uniforms.fanned.value = fan;
    uniforms.force.value = fade * (fan ? 1.166 : danger ? 0.624 : weight ? 0.941 : 0.867);
    uniforms.age.value = t;
  };
}

// A locked release leaves one short incision at the recorded impact.
// The stripe is fixed in space even if the hand swings away next tick.
export function incision(root: Group, light: Radiance) {
  const shape = new BufferGeometry();
  shape.setAttribute(
    'position',
    new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  shape.setIndex([0, 1, 2, 0, 2, 3]);
  const uniforms = { dark: { value: false }, age: { value: 0 } };
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      uniforms,
      side: DoubleSide,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
      vertexShader: `varying vec2 point;
    void main(){
      vec3 c=(modelViewMatrix*vec4(0.,position.y,0.,1.)).xyz;
      vec3 arm=cross(normalize(modelViewMatrix[1].xyz),normalize(c));
      c+=arm*position.x*.13;
      gl_Position=projectionMatrix*vec4(c,1.);
      point=position.xy;
    }`,
      fragmentShader: `${spectrum}
    varying vec2 point;uniform bool dark;uniform float age;
    void main(){
      float r=point.x/max(.013,1.-point.y*point.y);
      vec3 color=mix(tint(dark),dark?ember:snow,falloff(r,52.));
      gl_FragColor=vec4(color,(1.-age)*(.773*falloff(r,21.)+.394*falloff(r,4.)));
      #include <colorspace_fragment>
    }`,
    }),
  );
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.name = 'LockedCut';
  mesh.renderOrder = 5;
  root.add(mesh);
  const from = new Vector3(),
    to = new Vector3(),
    along = new Vector3(),
    up = new Vector3(0, 1, 0);
  const line = new Line3();
  let at = -Infinity;
  return {
    step(w: World, r: Receiver) {
      const { action, strike, now } = w.fighter;
      mesh.visible = false;
      if (action.kind !== 'RELEASE_MELEE' || !action.target || !action.hit || !strike?.center)
        return;
      if (strike.tick === now) {
        at = now;
        to.set(strike.x, strike.y, strike.z);
        line.set(r.base, r.tip);
        line.closestPointToPoint(to, true, from);
        if (from.distanceTo(to) > 0.476) from.copy(to);
        to.set(strike.center.x, strike.y, strike.center.z);
        along.subVectors(to, from);
        mesh.scale.y = 0.5 * along.length();
        mesh.quaternion.setFromUnitVectors(up, along.normalize());
        mesh.position.lerpVectors(from, to, 0.5);
        uniforms.dark.value = action.castPolarity === 'black';
      }
      mesh.visible = strike.tick === at && now - at >= 0 && now - at < 3;
      uniforms.age.value = (now - at) / 3;
    },
    shine() {
      if (mesh.visible)
        light.light(from, uniforms.dark.value, 1.41 * (1 - uniforms.age.value), 0.142, to);
    },
  };
}
