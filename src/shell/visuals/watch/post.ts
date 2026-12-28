import {
  Group,
  MathUtils,
  MeshStandardMaterial,
  SkinnedMesh,
  type Object3D,
  type Scene,
  type Camera,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { Field } from '../../../simulation/field/field';
import type { FieldEnemy } from '../../../simulation/field/fieldEnemy';
import type { World } from '../../../simulation/worldRuntime';
import { ibex } from './ibex';
import { iris, type Aim } from './iris';
import { mix, ramp, vector } from './joints';
import { atelier, type Skin } from './skin';
import { Steps } from './steps';
import { cuttingEdge, warden } from './warden';

// Only the two arenas on the direct approach and their near bridge
// posts. The branch, everything past the gate and earlier saves keep
// their own cast. A new seed may change the side of the junction.
export function onApproach(field: Field, enemy: FieldEnemy) {
  if (field.layout.stageId !== 1 || field.layout.generatorVersion !== 6) return false;
  const { site } = enemy.spawn;
  const { main } = field.layout.graph;
  const approach = main.slice(
    1,
    main.findIndex((s) => s.kind === 'monolith'),
  );
  if (site.kind !== 'passage') return approach.includes(site);
  const { from, to } = site.route;
  return (
    (approach.includes(from) || approach.includes(to)) &&
    approach.some((a) => Math.hypot(enemy.spawn.x - a.x, enemy.spawn.z - a.z) < a.flatRadius + 14)
  );
}

function walking(w: World, field: Field, e: FieldEnemy, skin: Skin) {
  const { j, root, light } = skin;
  const beast = e.spawn.role === 'beast';
  let checkedAt = -Infinity;
  const g = new Steps((x, z) => {
    const h = field.terrain.getTerrainHeight(x, z);
    if (field.traversal.deck({ x, z }) > e.ground + 2) return h;
    return Math.max(h, field.traversal.terraceHeight({ x, z }));
  }, beast);
  const at = vector(),
    delta = vector();
  let tick = -Infinity;
  let wind = -Infinity;
  let yaw = 0;
  let charge = 0;
  let stagger = 0;
  function step() {
    const t = w.tick;
    if (t === tick) return;
    const visible = e.hp > 0 && Math.hypot(w.x - e.x, w.z - e.z) <= 46;
    const start = !root.visible || t !== tick + 1;
    tick = t;
    root.visible = visible;
    if (!visible) return;
    const hit = 1 - ramp(t - e.lastHit, 0, 9);
    root.position.set(e.x + e.forceX * hit, e.ground, e.z + e.forceZ * hit);
    delta.set(e.x - at.x, 0, e.z - at.z);
    at.set(e.x, e.ground, e.z);
    if (start || delta.lengthSq() > 0.48 ** 2) {
      delta.setScalar(0);
      g.reset();
      if (start) wind = -Infinity;
      charge = stagger = 0;
    }
    const rushing = e.mode === 'rush';
    const ready = e.mode === 'windup';
    const loading = e.mode === 'warning' || rushing;
    const hurt = t < e.groggyUntil;
    if (ready) {
      wind = e.warningAt;
      checkedAt = -Infinity;
    } else if (loading || hurt || e.mode === 'idle' || e.mode === 'return') wind = -Infinity;
    const age = t - wind;
    charge = mix(charge, loading ? ramp(t - e.warningAt, 0, 29) : 0, start ? 1 : 0.31);
    stagger = mix(stagger, hurt ? 1 : 0, start ? 1 : 0.214);
    const advance = (e.mode === 'idle' || e.mode === 'return') && delta.lengthSq() > 1e-7;
    const aim =
      ready || loading || age <= 34
        ? Math.PI - e.angle
        : advance
          ? Math.atan2(delta.x, delta.z)
          : e.mode === 'idle'
            ? e.look
            : Math.atan2(w.x - e.x, w.z - e.z);
    const angle = Math.atan2(Math.sin(aim - yaw), Math.cos(aim - yaw));
    const maxTurn = ready ? 0.212 : 0.142;
    yaw = start ? aim : yaw + MathUtils.clamp(angle * (ready ? 0.42 : 0.23), -maxTurn, maxTurn);
    root.rotation.y = yaw;
    g.move(at, yaw, delta);
    const action = {
      time: t + e.id * 19,
      wind: age,
      charge,
      rushing,
      hit,
      stagger,
      scan: e.mode === 'idle' ? Math.sin(e.look - yaw) + e.pulse * 0.38 : 0,
    };
    if (beast) ibex(j, g, action);
    else warden(j, g, action, Number.isFinite(wind) && wind === checkedAt);
    light(hit, Math.max(charge, ramp(age, 0, 28) * (1 - ramp(age, 33, 46))));
  }
  return {
    step,
    check() {
      checkedAt = e.warningAt;
      return () => cuttingEdge(j, root);
    },
  };
}

export async function createWatch(scene: Scene, world: World, field: Field) {
  const group = new Group();
  group.name = 'WindriseWatch';
  const fighter = vector();
  const dress = await atelier(fighter);
  const walkers = new Map<FieldEnemy, ReturnType<typeof walking>>();
  const skies = new Map<FieldEnemy, Skin>();
  for (const e of field.enemies) {
    if (!onApproach(field, e)) continue;
    const body = dress(e);
    group.add(body.root);
    if (e.walking) walkers.set(e, walking(world, field, e, body));
    else skies.set(e, body);
  }
  function step() {
    fighter.set(world.x, world.ground + 1.042, world.z);
    for (const walk of walkers.values()) walk.step();
  }
  step();
  scene.add(group);
  return {
    step,
    // BLOCK is emitted synchronously, while the attacking guard is still
    // in windup. Read the posed edge only after the two actors have stepped.
    checkSwing() {
      for (const [e, walk] of walkers) {
        if (
          e.spawn.role === 'blade' &&
          e.mode === 'windup' &&
          world.tick - e.warningAt === 32 &&
          e.hp > 0
        )
          return walk.check();
      }
      return undefined;
    },
    has: (e: FieldEnemy) => walkers.has(e) || skies.has(e),
    async prepare(renderer: WebGLRenderer, camera: Camera) {
      // The first patrol crosses the view limit during the opening dodge.
      // Finish loading the skins before accepting input, not in that step.
      const maps = new Set<Texture>();
      group.traverse((o) => {
        if (!(o instanceof SkinnedMesh) || !(o.material instanceof MeshStandardMaterial)) return;
        const m = o.material;
        for (const texture of [m.map, m.normalMap, m.metalnessMap, m.roughnessMap])
          if (texture) maps.add(texture);
      });
      for (const t of maps) renderer.initTexture(t);
      await renderer.compileAsync(group, camera, scene);
    },
    hideDrones() {
      for (const body of skies.values()) body.root.visible = false;
    },
    fly(e: FieldEnemy, pose: Object3D, shot: Aim) {
      const body = skies.get(e);
      if (!body) return false;
      iris(body, e, pose, shot, world.tick);
      return true;
    },
  };
}
export type Watch = Awaited<ReturnType<typeof createWatch>>;
