import { createBossCourt } from './bossCourt';
import {
  BufferGeometry,
  Color,
  DoubleSide,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  FogExp2,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Scene,
  type Texture,
  type Plane,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { tileSize, type Terrain } from '../../../domain/world/terrain';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';
import { placeRocks, placeGrass } from './vegetation';

function makeTile(terrain: Terrain, left: number, top: number) {
  const geometry = new BufferGeometry();
  const positions = [],
    normals = [],
    uv = [],
    blend = [],
    indices = [];
  const width = tileSize + 1;
  for (let row = 0; row < width; row++)
    for (let col = 0; col < width; col++) {
      const x = left + col,
        z = top + row;
      positions.push(x, terrain.getTerrainHeight(x, z), z);
      // 경계를 공유하는 정점은 이웃 타일에서도 같은 차분으로 법선을 얻는다.
      const dx = terrain.getTerrainHeight(x - 1, z) - terrain.getTerrainHeight(x + 1, z);
      const dz = terrain.getTerrainHeight(x, z - 1) - terrain.getTerrainHeight(x, z + 1);
      const inv = 1 / Math.hypot(dx, 2, dz);
      normals.push(dx * inv, 2 * inv, dz * inv);
      uv.push(x / 5, -z / 5);
      blend.push(terrain.stoneRatio(x, z));
      if (row === tileSize || col === tileSize) continue;
      const i = row * width + col;
      indices.push(i, i + width, i + 1, i + 1, i + width, i + width + 1);
    }
  geometry.setIndex(indices);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('paving', new Float32BufferAttribute(blend, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

function terrainMaterial(stone: Texture, grass: Texture, normal: Texture) {
  for (const texture of [stone, grass, normal]) {
    texture.wrapS = texture.wrapT = RepeatWrapping;
    texture.anisotropy = 4;
  }
  stone.colorSpace = grass.colorSpace = SRGBColorSpace;
  const material = new MeshStandardMaterial({
    map: stone,
    normalMap: normal,
    roughness: 0.84,
    metalness: 0.04,
    side: DoubleSide,
  });
  material.normalScale.set(0.48, 0.48);
  material.onBeforeCompile = (shader) => {
    shader.uniforms['grass'] = { value: grass };
    shader.vertexShader =
      'attribute float paving; varying float slate;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nslate=paving;',
      );
    shader.fragmentShader =
      'uniform sampler2D grass; varying float slate;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec3 rock=texture2D(map,vMapUv).rgb;
      vec3 moss=texture2D(grass,vMapUv*0.6).rgb;
      float amount=smoothstep(0.10,0.92,slate+(moss.g-rock.r)*0.48);
      vec3 base=mix(moss*vec3(0.66,0.86,0.8),rock*vec3(0.72,0.89,1.02),amount);
      diffuseColor.rgb*=mix(base,vec3(dot(base,vec3(0.23,0.64,0.13))),0.35);
    `,
      );
  };
  return material;
}

export async function createLandscape(scene: Scene, field: Field, foreground: Plane) {
  const loader = new TextureLoader().setPath('/highland/');
  const [sky, stone, normal, grass] = await Promise.all([
    new HDRLoader().loadAsync('/highland/overcast_soil_puresky_1k.hdr'),
    loader.loadAsync('stone_tiles_02_diff_1k.jpg'),
    loader.loadAsync('stone_tiles_02_nor_gl_1k.jpg'),
    loader.loadAsync('rocky_terrain_02_diff_1k.jpg'),
  ]);
  sky.mapping = EquirectangularReflectionMapping;
  scene.background = sky;
  scene.backgroundIntensity = 0.6;
  scene.fog = new FogExp2(new Color(0x9bb4c5), 0.015);
  const material = terrainMaterial(stone, grass, normal);
  const terrain = field.terrain;
  const tiles: Mesh[] = [];
  for (let x = terrain.minX; x < terrain.maxX; x += tileSize)
    for (let z = terrain.minZ; z < terrain.maxZ; z += tileSize) {
      const tile = new Mesh(makeTile(terrain, x, z), material);
      tile.receiveShadow = true;
      scene.add(tile);
      tiles.push(tile);
    }
  placeRocks(scene, field, foreground);
  const wind = placeGrass(scene, field);
  const court = createBossCourt(scene, field, field.monolith, foreground);
  const end = createBossCourt(scene, field, field.eclipse, foreground);
  return (world: World) => {
    for (const tile of tiles) {
      const center = tile.geometry.boundingSphere!.center;
      tile.visible = (center.x - world.x) ** 2 + (center.z - world.z) ** 2 < 170 * 170;
    }
    wind(world);
    court(world.z);
    end(world.z);
  };
}
