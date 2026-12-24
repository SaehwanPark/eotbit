import { capital } from './capital';
import { snow } from './snow';
import { episodeFloor } from '../../../domain/world/episodeFloor';
import { gorge } from './gorge';
import { coast } from './coast';
import { fractured } from './rift';
import { sky as buildSky } from './sky';
import { createCrossings } from './crossings';
import { createBossCourt } from './bossCourt';
import { ridges } from './ridges';
import {
  BatchedMesh,
  BufferGeometry,
  Color,
  DoubleSide,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  FogExp2,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Scene,
  type Texture,
  type Plane,
  type Vector3,
} from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { tileSize, type Terrain } from '../../../domain/world/terrain';
import type { Field } from '../../../simulation/field/field';
import type { World } from '../../../simulation/worldRuntime';
import { placeRocks, placeGrass } from './vegetation';

function makeTile(terrain: Terrain, left: number, top: number, field: Field) {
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
      const gap =
        (!!field.rift && z < -149 && z > -175 && Math.abs(x) <= 6) ||
        (!!field.clockwork && z < -12 && z > -36 && Math.abs(x) <= 6) ||
        field.traversal.gap({ x, z }) ||
        episodeFloor(field.layout.stageId, { x, z }, 'white') !== null;
      const meadow = field.layout.generatorVersion === 6 && field.layout.stageId === 1;
      const cliff = !meadow && (terrain.edgeDistance(x, z) > 1.5 || gap);
      const cut = cliff ? 12 + Math.sin(x * 4 + z * 7) * 1.9 + Math.cos(z * 1.8 - x * 2.9) : 0;
      const y = gap ? -19 : terrain.getTerrainHeight(x, z) - cut;
      const edge = terrain.edgeDistance(x, z);
      positions.push(
        x,
        meadow && edge > 1.5
          ? Math.sin(x * 0.18 + z * 0.06) * Math.min((edge - 1.5) * 0.36, 1.7) -
              Math.min((edge - 1.5) * 0.12, 1)
          : y,
        z,
      );
      // 경계를 공유하는 정점은 이웃 타일에서도 같은 차분으로 법선을 얻는다.
      const dx = terrain.getTerrainHeight(x - 1, z) - terrain.getTerrainHeight(x + 1, z);
      const dz = terrain.getTerrainHeight(x, z - 1) - terrain.getTerrainHeight(x, z + 1);
      const inv = 1 / Math.hypot(dx, 2, dz);
      normals.push(dx * inv, 2 * inv, dz * inv);
      uv.push(x / 6.6, (-z + (cliff ? y : 0)) / 6.6);
      blend.push(cliff ? -4 : terrain.stoneRatio(x, z) * (meadow ? 0.54 : 1));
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
    roughness: 0.66,
    metalness: 0.12,
    side: DoubleSide,
  });
  material.normalScale.set(0.93, 0.93);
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
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      vec3 rock=texture2D(map,vMapUv).rgb;
      vec3 moss=texture2D(grass,vMapUv*1.41).rgb;
      float stain=texture2D(grass,vMapUv*0.36+vec2(.13,.21)).g;
      float patina=smoothstep(.036,.23,stain);
      float amount=smoothstep(0.10,0.92,slate+(moss.g-rock.r)*0.8);
      vec3 base=mix(moss*vec3(.59,.83,.69),rock*vec3(.53,.70,.84),amount);
      base*=mix(.54,1.22,patina);
      base*=.83+.26*smoothstep(.046,.24,moss.g);
      float face=1.-smoothstep(-1.,0.,slate);
      base=mix(base,rock*vec3(.13,.19,.26),face);
      diffuseColor.rgb*=mix(base,vec3(dot(base,vec3(.23,.64,.13))),.24);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
        #include <roughnessmap_fragment>
        roughnessFactor=mix(.89,.32+.53*patina,amount);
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
  scene.environment = sky;
  scene.environmentIntensity = 0.37;
  scene.fog = new FogExp2(
    new Color(0x859eaf),
    field.layout.generatorVersion === 6 ? 0.005 : 0.0064,
  );
  const material = terrainMaterial(stone, grass, normal);
  const fragments = field.rift ? fractured(scene, field, foreground) : null;
  if (fragments) material.color.setHex(0xadaebc);
  const clouds = field.layout.stageId === 6 ? buildSky(scene, field, foreground) : null;
  if (clouds) {
    scene.fog.color.setHex(0xaaa2ce);
    scene.fog.density = 0.0064;
    material.color.setHex(0xdbccff);
    material.emissive.setHex(0x21183d);
  }
  const city = field.clockwork ? capital(scene, foreground) : null;
  if (city) {
    scene.fog.color.setHex(0x64848b);
    scene.fog.density = 0.007;
    material.color.setHex(0xeac495);
    material.roughness = 0.6;
  }
  const ice = field.layout.stageId === 4 ? snow(scene, foreground) : null;
  if (ice) {
    scene.fog.color.setHex(0xb3c9de);
    scene.fog.density = 0.009;
    material.emissive.setHex(0x6a819a);
    material.color.setRGB(2.1, 2.3, 2.5);
  }
  const mine = field.layout.stageId === 3 ? gorge(scene, foreground) : null;
  if (mine) {
    scene.fog.color.setHex(0x532625);
    scene.fog.density = 0.014;
    material.color.setHex(0xef8a64);
  }
  const shore = field.layout.stageId === 2 ? coast(scene) : null;
  if (shore) {
    scene.fog.color.setHex(0x56778f);
    material.color.setHex(0x8dacc9);
    material.roughness = 0.54;
  }
  const terrain = field.terrain;
  const count = ((terrain.maxX - terrain.minX) * (terrain.maxZ - terrain.minZ)) / tileSize ** 2;
  // 안개 거리와 타일별 시야 판정은 유지하고, 보이는 석판을 한 번에 그린다.
  const floor = new BatchedMesh(
    count,
    count * (tileSize + 1) ** 2,
    count * tileSize ** 2 * 6,
    material,
  );
  floor.receiveShadow = true;
  floor.sortObjects = false;
  const centers: Vector3[] = [];
  for (let x = terrain.minX; x < terrain.maxX; x += tileSize)
    for (let z = terrain.minZ; z < terrain.maxZ; z += tileSize) {
      const tile = makeTile(terrain, x, z, field);
      const id = floor.addInstance(floor.addGeometry(tile));
      centers[id] = tile.boundingSphere!.center;
    }
  scene.add(floor);
  if (!clouds) scene.add(ridges(field, grass));
  placeRocks(scene, field, foreground, grass);
  const platforms = createCrossings(scene, field, stone);
  const wind = clouds || mine || ice || city ? null : placeGrass(scene, field);
  const court = createBossCourt(scene, field, field.monolith, foreground);
  const end = createBossCourt(scene, field, field.eclipse, foreground);
  return (world: World) => {
    for (let i = 0; i < centers.length; i++) {
      const center = centers[i]!;
      floor.setVisibleAt(i, (center.x - world.x) ** 2 + (center.z - world.z) ** 2 < 214 * 214);
    }
    fragments?.(world);
    clouds?.(world);
    city?.(world);
    shore?.(world);
    mine?.(world);
    ice?.(world);
    platforms(world);
    wind?.(world);
    court(world.z);
    end(world.z);
  };
}
