import {
  BoxGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  RingGeometry,
  type Plane,
  type Texture,
  type BufferGeometry,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadModel, part } from '../model';
import type { Minerals } from './mineral';

export async function marker(stone: Minerals, sky: Texture, foreground: Plane) {
  const model = await loadModel(
    'windgap/marker.glb',
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  );
  const body = part(model, 'Doorstone'),
    metal = part(model, 'OldBronze');
  for (const piece of [body, metal]) {
    const m = piece.material;
    piece.castShadow = piece.receiveShadow = true;
    m.clippingPlanes = [foreground];
    m.envMap = sky;
    m.envMapIntensity = piece === body ? 0.561 : 0.824;
    m.normalMap = stone.normal;
    m.normalScale.setScalar(piece === body ? 0.51 : 0.192);
    m.roughnessMap = stone.rind;
  }
  body.material.map = stone.color;
  metal.material.roughness = 0.728;

  // One colour drives the channel, faceted crystal and rest circle. It is
  // still controlled by canRest(), including after a journey is restored.
  const glow = new MeshBasicMaterial({
    side: DoubleSide,
    vertexColors: true,
    clippingPlanes: [foreground],
  });
  function mark(g: BufferGeometry, level: number, facets = false) {
    const n = g.getAttribute('normal');
    const colour: number[] = [];
    for (let i = 0; i < n.count; i++) {
      const tone = level * (facets ? 0.761 + 0.32 * n.getY(i) + 0.31 * n.getX(i) : 1);
      colour.push(tone, tone, tone);
    }
    g.setAttribute('color', new Float32BufferAttribute(colour, 3));
    return new Mesh(g, glow);
  }
  const ring = mark(new RingGeometry(0.98, 1, 96), 0.812);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.022;
  ring.scale.setScalar(1.35);
  const rim = mark(new RingGeometry(0.374, 0.406, 4), 0.749);
  rim.position.set(0, 2.27, 0.087);
  rim.scale.set(0.417, 0.624, 1);
  const line = mark(new BoxGeometry(0.014, 1.59, 0.006), 0.724);
  line.position.set(0, 1.21, 0.23);
  line.rotation.x = -0.028;
  const rear = line.clone();
  rear.position.z = -0.23;
  rear.rotation.x = 0.028;
  const bedding = metal.material.clone();
  bedding.color.setHex(0x212934);
  bedding.normalMap = bedding.roughnessMap = null;
  bedding.vertexColors = false;
  const channel = new Mesh(new BoxGeometry(0.052, 1.605, 0.398), bedding);
  channel.position.y = 1.21;
  const point = mark(new OctahedronGeometry(1), 1.163, true);
  point.scale.set(0.11, 0.154, 0.11);
  point.position.set(0, 2.27, 0.087);
  const root = model.scene;
  root.add(ring, rim, line, rear, channel, point);
  return { root, glow, point };
}
export type Marker = Awaited<ReturnType<typeof marker>>;
