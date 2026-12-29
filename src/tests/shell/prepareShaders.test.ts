import { Pass } from 'postprocessing';
import { Color, Group, InstancedMesh, Mesh, Scene, WebGLRenderTarget } from 'three';
import { expect, it, vi } from 'vitest';
import { prepareInstanceColor, preparePasses } from '../../shell/engine/prepareShaders';

it('빈 풀은 비워 둔 채 첫 색상부터 같은 인스턴스 버퍼를 쓴다', () => {
  const source = new Mesh();
  const pool = new InstancedMesh(source.geometry, source.material, 2);
  pool.count = 0;
  prepareInstanceColor(pool);
  const colors = pool.instanceColor;
  expect(colors?.count).toBe(2);
  expect(pool.count).toBe(0);
  const color = new Color();
  pool.getColorAt(1, color);
  expect(color.getHex()).toBe(0xffffff);
  pool.setColorAt(0, color.set(0xff2463));
  prepareInstanceColor(pool);
  pool.getColorAt(0, color);
  expect(color.getHex()).toBe(0xff2463);
  expect(pool.instanceColor).toBe(colors);
});

it.each([false, true])(
  '화면 밖 준비 후 공유 범위와 출력·정렬·그림자를 복구한다 (오류 %s)',
  (fail) => {
    const scene = new Scene();
    const group = new Group();
    const caster = new Mesh();
    const sibling = new Mesh(caster.geometry, caster.material);
    group.visible = sibling.visible = false;
    sibling.frustumCulled = false;
    caster.castShadow = true;
    const before = vi.fn();
    caster.onBeforeShadow = before;
    caster.geometry.setDrawRange(3, 12);
    group.add(caster, sibling);
    scene.add(group);
    const output = new Pass();
    output.renderToScreen = true;
    const target = new WebGLRenderTarget();
    const renderer = {
      sortObjects: true,
      getRenderTarget: () => target,
      setRenderTarget: vi.fn(),
    };
    const render = vi.fn(() => {
      expect([group.visible, sibling.visible]).toEqual([true, true]);
      expect(caster.frustumCulled).toBe(false);
      expect(caster.geometry.drawRange).toEqual({ start: 3, count: 0 });
      expect(output.renderToScreen).toBe(false);
      expect(renderer.sortObjects).toBe(false);
      expect(caster.onBeforeShadow).not.toBe(before);
      if (fail) throw Error('shader error');
    });
    const prepare = () => preparePasses(renderer, scene, { passes: [output], render });
    if (fail) expect(prepare).toThrow('shader error');
    else prepare();
    expect(render).toHaveBeenCalledExactlyOnceWith(0);
    expect(group.visible).toBe(false);
    expect(sibling.visible).toBe(false);
    expect(caster.visible).toBe(true);
    expect(sibling.frustumCulled).toBe(false);
    expect(caster.frustumCulled).toBe(true);
    expect(caster.geometry.drawRange).toEqual({ start: 3, count: 12 });
    expect(caster.onBeforeShadow).toBe(before);
    expect(output.renderToScreen).toBe(true);
    expect(renderer.sortObjects).toBe(true);
    expect(renderer.setRenderTarget).toHaveBeenCalledExactlyOnceWith(target);
  },
);
