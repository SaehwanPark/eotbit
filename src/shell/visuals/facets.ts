import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
// 여러 재질의 정적 조형물은 한 번만 빚어 정적인 삼각형 묶음으로 올린다.
export class Facets {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly color = new Color();
  private readonly vertex = new Vector3();

  triangle(a: Vector3, b: Vector3, c: Vector3, tint: Color) {
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i++) this.colors.push(tint.r, tint.g, tint.b);
  }

  stamp(geometry: BufferGeometry, matrix: Matrix4, tint: number, shade = 1) {
    this.color.set(tint).multiplyScalar(shade);
    const position = geometry.getAttribute('position');
    const index = geometry.index;
    const count = index?.count ?? position.count;
    for (let i = 0; i < count; i++) {
      this.vertex.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
      this.positions.push(this.vertex.x, this.vertex.y, this.vertex.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
    }
  }

  mesh(
    material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: DoubleSide }),
  ) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}
