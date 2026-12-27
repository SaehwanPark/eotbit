import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Matrix3,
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
  private readonly normals: number[] = [];
  private readonly normalMatrix = new Matrix3();

  constructor(private readonly keepNormals = false) {}

  triangle(a: Vector3, b: Vector3, c: Vector3, tint: Color) {
    this.positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i++) this.colors.push(tint.r, tint.g, tint.b);
    if (this.keepNormals) {
      const n = this.vertex.subVectors(b, a).cross(c.clone().sub(a)).normalize();
      for (let i = 0; i < 3; i++) this.normals.push(n.x, n.y, n.z);
    }
  }

  stamp(geometry: BufferGeometry, matrix: Matrix4, tint: number, shade = 1) {
    this.color.set(tint).multiplyScalar(shade);
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    if (this.keepNormals) this.normalMatrix.getNormalMatrix(matrix);
    const reflected = this.keepNormals && matrix.determinant() < 0;
    const index = geometry.index;
    const count = index?.count ?? position.count;
    for (let i = 0; i < count; i++) {
      // 좌우 대칭 복제 때도 바깥쪽 면과 법선이 같은 방향을 보게 한다.
      const corner = reflected ? i + 2 - 2 * (i % 3) : i;
      const id = index ? index.getX(corner) : corner;
      this.vertex.fromBufferAttribute(position, id).applyMatrix4(matrix);
      this.positions.push(this.vertex.x, this.vertex.y, this.vertex.z);
      this.colors.push(this.color.r, this.color.g, this.color.b);
      if (this.keepNormals) {
        this.vertex.fromBufferAttribute(normal, id).applyNormalMatrix(this.normalMatrix);
        this.normals.push(this.vertex.x, this.vertex.y, this.vertex.z);
      }
    }
  }

  mesh(
    material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: DoubleSide }),
  ) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    if (this.keepNormals)
      geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    else geometry.computeVertexNormals();
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}
