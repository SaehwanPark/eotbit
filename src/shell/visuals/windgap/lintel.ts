import {
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Path,
  Shape,
  type Plane,
  type Texture,
} from 'three';
import type { Minerals } from './mineral';

function bezel(radius: number, hole: number, depth: number, edge: number) {
  function outline(loop: Path, r: number) {
    loop.moveTo(0, r * 1.44);
    loop.lineTo(r, 0);
    loop.lineTo(0, -r * 1.44);
    loop.lineTo(-r, 0);
    loop.closePath();
  }
  const rim = new Shape();
  outline(rim, radius);
  if (hole > 0) {
    const opening = new Path();
    outline(opening, hole);
    rim.holes.push(opening);
  }
  return new ExtrudeGeometry(rim, {
    depth,
    bevelThickness: edge,
    bevelSize: edge,
    bevelSegments: 4,
  }).translate(0, 0, -depth / 2);
}

// Keep the distant navigation lozenge at its original bearing and datum.
// Underneath it, the two surviving stones leave the entire skyline open.
export function lintel(stone: Minerals, light: Texture, plane: Plane) {
  const dark = new MeshStandardMaterial({
    map: stone.color,
    normalMap: stone.normal,
    roughnessMap: stone.rind,
    color: 0x96a2a6,
    envMap: light,
    envMapIntensity: 0.46,
    clippingPlanes: [plane],
  });
  const vein = new MeshStandardMaterial({
    color: 0xadd0d1,
    roughness: 0.324,
    metalness: 0.69,
    envMap: light,
    envMapIntensity: 0.74,
    emissive: 0x4c777c,
    emissiveIntensity: 0.641,
    clippingPlanes: [plane],
  });
  const plaque = new Group();
  const shell = new Mesh(bezel(0.924, 0.526, 0.437, 0.048), dark);
  const inlay = new Mesh(bezel(0.738, 0.673, 0.548, 0.013), vein);
  const tip = new Mesh(bezel(0.248, 0, 0.266, 0.013), vein);
  plaque.add(shell, inlay, tip);
  for (const piece of plaque.children) piece.position.y = 9.16;
  return plaque;
}
