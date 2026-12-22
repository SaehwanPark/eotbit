import {
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type Group,
} from 'three';

export function createCloak(body: Group) {
  const cloth = new PlaneGeometry(1, 1, 28, 19);
  const points = cloth.getAttribute('position');
  const colors: number[] = [];
  const shade = new Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      v = 0.5 - points.getY(i);
    const fold = Math.cos(x * 21 + 2.2 * v) + 0.37 * Math.sin(x * 43 - v * 4.22);
    const cut = Math.max(0, Math.sin(x * 47) + 0.41 * Math.cos(x * 23));
    const hem = 0.17 * x + v ** 8 * (0.23 * cut + 0.055 * Math.sin(x * 101));
    points.setXYZ(
      i,
      x * (0.47 + 0.56 * v) - 0.23 * v * v,
      -v * (1.196 - hem),
      0.14 + v * 0.403 + fold * (0.021 + 0.065 * v),
    );
    const edge = Math.abs(x) > 0.458;
    const seam = Math.abs(x + 0.08) < 0.024;
    shade.setHex(edge ? 0x3f6570 : seam ? 0x345163 : 0x18354b);
    shade.multiplyScalar((1.06 - v * 0.5) * (0.86 + fold * 0.19));
    colors.push(shade.r, shade.g, shade.b);
  }
  cloth.setAttribute('color', new Float32BufferAttribute(colors, 3));
  cloth.computeVertexNormals();
  const phase = { value: 0 },
    wind = { value: 0 };
  const material = new MeshStandardMaterial({
    vertexColors: true,
    side: DoubleSide,
    roughness: 0.9,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['phase'] = phase;
    shader.uniforms['wind'] = wind;
    shader.vertexShader =
      'uniform float phase,wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float tail=clamp(-position.y,0.,1.);
      float flutter=sin(phase*1.6+position.x*6.-tail*7.);
      transformed.x+=tail*tail*(.102*sin(phase*.75-tail*2.)-.136*wind);
      transformed.z+=tail*(.069*flutter+wind*.18);
      transformed.y+=tail*tail*(.044*flutter+wind*.128);
    `,
      );
  };
  const cape = new Mesh(cloth, material);
  cape.castShadow = cape.receiveShadow = true;
  cape.position.set(0, 1.492, 0.064);
  body.add(cape);
  return (time: number, motion: number, sideways: number, fallen: number) => {
    cape.scale.z = 1 - 0.71 * fallen;
    phase.value = time * 3.19;
    wind.value = motion;
    cape.rotation.y = -0.55 * sideways;
    cape.rotation.x = 0.35 * fallen - (0.102 + motion * 0.14) - 0.04 * Math.sin(time * 4);
    cape.rotation.z = -0.081 + 0.052 * Math.sin(time * 2.1);
  };
}
