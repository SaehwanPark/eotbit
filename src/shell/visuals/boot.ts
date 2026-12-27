import { BufferGeometry, Float32BufferAttribute } from 'three';

// 발목 기준, 앞코에서 굽까지의 (깊이, 반폭, 밑면, 윗면). 밑창의 외곽은 지지점 안에 둔다.
type Section = readonly [number, number, number, number];

function shoe(rows: Section[]) {
  const steps = 24;
  const position: number[] = [],
    faces: number[] = [];
  const curve = (n: number) => Math.sign(n) * Math.abs(n) ** 0.58;
  for (const [row, [z, width, bottom, top]] of rows.entries()) {
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * 2 * Math.PI;
      const v = 0.5 + 0.5 * curve(Math.sin(angle));
      position.push(
        width * curve(Math.cos(angle)) * (1 - 0.09 * v),
        bottom + (top - bottom) * v,
        z,
      );
      if (!row) continue;
      const a = (row - 1) * steps + i,
        b = (row - 1) * steps + ((i + 1) % steps);
      faces.push(a, b, b + steps, a, b + steps, a + steps);
    }
  }
  const end = (rows.length - 1) * steps;
  for (let i = 1; i < steps - 1; i++) faces.push(0, i + 1, i, end, end + i, end + i + 1);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(position, 3));
  shape.setIndex(faces);
  shape.computeVertexNormals();
  return shape;
}

export const outsole = shoe([
  [-0.245, 0.025, -0.081, -0.061],
  [-0.233, 0.072, -0.096, -0.055],
  [-0.195, 0.097, -0.099, -0.055],
  [-0.132, 0.106, -0.099, -0.057],
  [-0.079, 0.097, -0.097, -0.057],
  [-0.018, 0.082, -0.081, -0.056],
  [0.008, 0.083, -0.099, -0.055],
  [0.079, 0.088, -0.099, -0.053],
  [0.106, 0.066, -0.098, -0.052],
  [0.115, 0.035, -0.093, -0.055],
]);

export const vamp = shoe([
  [-0.237, 0.035, -0.069, -0.025],
  [-0.213, 0.082, -0.071, 0.024],
  [-0.165, 0.095, -0.073, 0.04],
  [-0.122, 0.096, -0.074, 0.055],
  [-0.074, 0.086, -0.071, 0.119],
  [-0.031, 0.084, -0.064, 0.156],
  [0.05, 0.086, -0.07, 0.137],
  [0.094, 0.075, -0.066, 0.087],
  [0.11, 0.039, -0.064, 0.028],
]);

export const sabaton = shoe([
  [-0.244, 0.03, -0.06, -0.013],
  [-0.228, 0.075, -0.058, 0.027],
  [-0.19, 0.095, -0.055, 0.044],
  [-0.146, 0.1, -0.049, 0.059],
  [-0.138, 0.098, -0.047, 0.062],
  [-0.131, 0.093, -0.042, 0.048],
]);
