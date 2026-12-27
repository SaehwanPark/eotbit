// 시작 반경과 수명 동안의 이동량을 접촉점 기준으로 둔다. 음수이면 검으로 모인다.
type RaySeed = {
  x: number;
  y: number;
  z: number;
  radius: number;
  travel: number;
  scale: number;
};

const mirrorPairs = (right: readonly RaySeed[]): readonly RaySeed[] =>
  right.flatMap((seed) => [{ ...seed, x: -seed.x }, seed]);
const wings = mirrorPairs([
  { x: 0.66, y: -0.24, z: -0.34, radius: 0.54, travel: -0.4, scale: 1 },
  { x: 0.66, y: -0.12, z: -0.34, radius: 0.52, travel: -0.38, scale: 0.9 },
  { x: 0.66, y: 0, z: -0.34, radius: 0.5, travel: -0.36, scale: 0.82 },
  { x: 0.66, y: 0.12, z: -0.34, radius: 0.48, travel: -0.34, scale: 0.76 },
  { x: 0.66, y: 0.24, z: -0.34, radius: 0.46, travel: -0.32, scale: 0.7 },
]);

// 완벽 막기와 쳐내기는 같은 축을 쓴다. 백검의 주 광선 셋만 순백을 더한다.
export const starRays: readonly (RaySeed & { highlight?: boolean })[] = [
  { highlight: true, x: 1, y: 0, z: 0, radius: 0.5, travel: -0.32, scale: 1 },
  { highlight: true, x: 0.5, y: 0.866, z: 0.08, radius: 0.5, travel: -0.32, scale: 1 },
  { highlight: true, x: -0.5, y: 0.866, z: -0.08, radius: 0.5, travel: -0.32, scale: 1 },
  { x: -1, y: 0, z: 0, radius: 0.5, travel: -0.32, scale: 1 },
  { x: -0.5, y: -0.866, z: 0.08, radius: 0.5, travel: -0.32, scale: 1 },
  { x: 0.5, y: -0.866, z: -0.08, radius: 0.5, travel: -0.32, scale: 1 },
  { x: 0.866, y: 0.5, z: 0, radius: 0.4, travel: -0.28, scale: 0.48 },
  { x: -0.866, y: -0.5, z: 0, radius: 0.4, travel: -0.28, scale: 0.48 },
  { x: -0.866, y: 0.5, z: 0, radius: 0.4, travel: -0.28, scale: 0.42 },
  { x: 0.866, y: -0.5, z: 0, radius: 0.4, travel: -0.28, scale: 0.42 },
];
const sparkPairs = mirrorPairs([
  { x: 0.62, y: -0.12, z: -0.18, radius: 0.4, travel: 0.24, scale: 1 },
  { x: 0.72, y: -0.06, z: -0.12, radius: 0.42, travel: 0.23, scale: 0.92 },
  { x: 0.82, y: 0, z: -0.06, radius: 0.44, travel: 0.22, scale: 0.86 },
  { x: 0.62, y: 0.08, z: 0, radius: 0.4, travel: 0.21, scale: 0.78 },
  { x: 0.78, y: 0.14, z: 0.06, radius: 0.42, travel: 0.2, scale: 0.7 },
]);
const cuts = mirrorPairs([
  { x: 0.82, y: -0.08, z: -0.24, radius: 0.12, travel: 0.3, scale: 1 },
  { x: 0.9, y: 0, z: -0.2, radius: 0.2, travel: 0.28, scale: 0.9 },
  { x: 0.78, y: 0.08, z: -0.16, radius: 0.28, travel: 0.26, scale: 0.82 },
  { x: 0.96, y: 0.14, z: -0.12, radius: 0.36, travel: 0.24, scale: 0.72 },
  { x: 0.7, y: -0.16, z: -0.08, radius: 0.24, travel: 0.22, scale: 0.64 },
]);

export type ContactPattern = {
  seeds: readonly RaySeed[];
  duration: number;
  width: number;
  height: number;
  depth: number;
  fadeRate: number;
  brightness: number;
};
export const absorbPattern: ContactPattern = {
  seeds: wings,
  duration: 14,
  width: 0.024,
  height: 0.26,
  depth: 0.018,
  fadeRate: 0.78,
  brightness: 2.45,
};
export const sparkPattern: ContactPattern = {
  seeds: sparkPairs,
  duration: 8,
  width: 0.024,
  height: 0.27,
  depth: 0.017,
  fadeRate: 1,
  brightness: 2.7,
};
// 단발은 맞은 면을 따라 두 갈래로 깨지고, 다음 탄이 닿기 전에 걷힌다.
export const fracturePattern: ContactPattern = {
  seeds: mirrorPairs([
    { x: 1, y: 0.08, z: -0.16, radius: 0.23, travel: 0.46, scale: 1 },
    { x: 0.62, y: 0.55, z: -0.45, radius: 0.15, travel: 0.34, scale: 0.66 },
    { x: 0.68, y: -0.44, z: -0.28, radius: 0.14, travel: 0.38, scale: 0.54 },
  ]),
  duration: 8,
  width: 0.044,
  height: 0.24,
  depth: 0.029,
  fadeRate: 1,
  brightness: 2.35,
};
export const slashPattern: ContactPattern = {
  seeds: cuts,
  duration: 8,
  width: 0.025,
  height: 0.5,
  depth: 0.016,
  fadeRate: 1,
  brightness: 2.7,
};
export const redSlashPattern: ContactPattern = { ...slashPattern, brightness: 2.05 };
