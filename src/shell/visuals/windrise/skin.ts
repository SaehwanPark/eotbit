import { Bone, Group, Matrix4, MeshStandardMaterial, SkinnedMesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { loadModel } from '../model';
import type { Frames } from './joints';
import { rest } from './fitData';
import { sides, sidePoint, type Side } from './pose';

// Windrise metres to Three metres. This rotation is its own inverse.
export const axes = new Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
const identity = new Matrix4();
const jointCount = 38;
export function inGame(m: Matrix4) {
  return axes.clone().multiply(m).multiply(axes);
}
type Link = { bone: Bone; parent?: Link; bind: Matrix4; inverse: Matrix4; world: Matrix4 };

export async function loadSkin() {
  const gltf = await loadModel(
    'windrise-armour.glb',
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  );
  const joints = new Map<string, Link>();
  const meshes = new Map<string, SkinnedMesh>();
  gltf.scene.traverse((child) => {
    if (child instanceof Bone) {
      const name = child.userData['windJoint'];
      const bind = child.userData['windBind'];
      if (
        typeof name !== 'string' ||
        !Array.isArray(bind) ||
        bind.length !== 16 ||
        joints.has(name)
      )
        throw Error('바람마루 관절 오류 ' + child.name);
      const link: Link = {
        bone: child,
        bind: new Matrix4().fromArray(bind),
        inverse: new Matrix4(),
        world: new Matrix4(),
      };
      const parent = child.parent;
      if (parent instanceof Bone) {
        const holder = joints.get(parent.userData['windJoint']);
        if (!holder) throw Error('바람마루 관절 계층 오류 ' + name);
        link.parent = holder;
      }
      child.matrixAutoUpdate = false;
      link.inverse.copy(link.bind).invert();
      joints.set(name, link);
    }
    if (child instanceof SkinnedMesh) {
      const m = child.material;
      if (
        !(m instanceof MeshStandardMaterial) ||
        !child.geometry.getAttribute('normal') ||
        !child.geometry.getAttribute('uv') ||
        child.skeleton.bones.length !== jointCount
      )
        throw Error('바람마루 표면 오류 ' + child.name);
      child.frustumCulled = false;
      child.castShadow = child.receiveShadow = true;
      meshes.set(m.name, child);
    }
  });
  if (
    joints.size !== jointCount ||
    !joints.has('Skirt.L') ||
    !joints.has('Skirt.R') ||
    !joints.has('Sword') ||
    meshes.size !== 17 ||
    !meshes.has('Wind.Inlay') ||
    !meshes.has('Wind.Polarity') ||
    gltf.animations.length !== 9
  )
    throw Error('바람마루 검사 데이터 누락');
  const chest = new Group(),
    blade = new Group();
  chest.name = 'WindriseChest';
  blade.name = 'WindriseGrip';
  chest.add(blade);

  function apply(frames: Frames) {
    // Compute desired absolute transforms first. glTF's inverse binds may
    // include decompression of position data. Use the authored rest axes.
    for (const [name, link] of joints) {
      const matrix = frames.get(name) ?? identity;
      link.world.copy(axes).multiply(matrix).multiply(axes).multiply(link.bind);
      const local = link.bone.matrix;
      if (link.parent) local.copy(link.parent.world).invert().multiply(link.world);
      else local.copy(link.world);
      link.bone.matrixWorldNeedsUpdate = true;
    }
    // Shoulder and hilt frames for effects in the surrounding play scene.
    const torso = inGame(frames.get('Rib')!);
    torso.decompose(chest.position, chest.quaternion, chest.scale);
    torso
      .invert()
      .multiply(inGame(frames.get('Sword')!))
      .decompose(blade.position, blade.quaternion, blade.scale);
  }

  function surface(name: string, at: Vector3) {
    const joint = joints.get(name)!;
    return at.applyMatrix4(axes).applyMatrix4(joint.inverse).applyMatrix4(joint.bone.matrixWorld);
  }

  function leg({ sign, id }: Side) {
    const ankle = sidePoint(rest.ankle, sign);
    return {
      hip: surface('Thigh.' + id, sidePoint(rest.hip, sign)),
      knee: surface('Shin.' + id, sidePoint(rest.knee, sign)),
      ankle: surface('Foot.' + id, ankle.clone()),
      heel: surface('Foot.' + id, ankle.clone().add(new Vector3(0, 0.073, -0.16))),
      toe: surface('Foot.' + id, ankle.clone().add(new Vector3(0, -0.215, -0.157))),
    };
  }
  function probe() {
    const wrist = (s: Side) => surface('Forearm.' + s.id, sidePoint(rest.wrist, s.sign));
    return {
      left: leg(sides[0]),
      right: leg(sides[1]),
      wrist: { left: wrist(sides[0]), right: wrist(sides[1]) },
    };
  }
  return { scene: gltf.scene, meshes, chest, blade, apply, probe };
}
export type WindSkin = Awaited<ReturnType<typeof loadSkin>>;
