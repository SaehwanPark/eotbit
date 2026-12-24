import { BoxGeometry, Object3D, type BufferGeometry } from 'three';
import { Facets } from '../facets';

// 정적 구조물을 색이 있는 단일 메시로 묶는다.
export class Masonry extends Facets {
  private readonly pose = new Object3D();
  private readonly cube = new BoxGeometry();

  block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: number,
    roll = 0,
    yaw = 0,
    geo: BufferGeometry = this.cube,
  ) {
    this.pose.position.set(x, y, z);
    this.pose.scale.set(w, h, d);
    this.pose.rotation.set(0, yaw, roll, 'YXZ');
    this.pose.updateMatrix();
    this.stamp(geo, this.pose.matrix, tint);
  }
}
