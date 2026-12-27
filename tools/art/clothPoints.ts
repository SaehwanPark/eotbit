import { type Page } from 'playwright-core';
import { type Mesh, MeshStandardMaterial } from 'three';

// 그림에 쓰는 정점 변형 코드를 WebGL 2에서 그대로 실행해 바람까지 적용한 점을 읽는다.
export async function clothPoints(page: Page, mesh: Mesh) {
  const material = mesh.material;
  if (!(material instanceof MeshStandardMaterial)) throw Error('망토 재질');
  const code = {
    uniforms: {} as Record<string, { value: unknown }>,
    fragmentShader: '',
    vertexShader: `
    void main(){
      vec3 transformed = position;
      #include <begin_vertex>
      result = transformed;
      gl_Position = vec4(result,1.);
    }
  `,
  };
  // 렌더러에서 제공하는 세 필드만 읽는 망토 셰이더를 독립된 위치 검사에 연결한다.
  Reflect.apply(material.onBeforeCompile, material, [code]);
  const vertex =
    '#version 300 es\nprecision highp float; in vec3 position;in vec2 uv;out vec3 result;\n' +
    code.vertexShader.replace('#include <begin_vertex>', '').replaceAll('varying ', 'out ');
  await page.evaluate(
    ({ vertex, position, uv }) => {
      const gl = document.createElement('canvas').getContext('webgl2')!;
      const program = gl.createProgram()!;
      for (const [type, body] of [
        [gl.VERTEX_SHADER, vertex],
        [
          gl.FRAGMENT_SHADER,
          '#version 300 es\nprecision mediump float;out vec4 color;void main(){color=vec4(1.);}',
        ],
      ] as const) {
        const stage = gl.createShader(type)!;
        gl.shaderSource(stage, body);
        gl.compileShader(stage);
        if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS))
          throw Error(gl.getShaderInfoLog(stage) ?? 'compile');
        gl.attachShader(program, stage);
      }
      gl.transformFeedbackVaryings(program, ['result'], gl.INTERLEAVED_ATTRIBS);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        throw Error(gl.getProgramInfoLog(program) ?? 'link');
      gl.useProgram(program);
      for (const [name, size, values] of [
        ['position', 3, position],
        ['uv', 2, uv],
      ] as const) {
        const location = gl.getAttribLocation(program, name);
        if (location < 0) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
      }
      const result = gl.createBuffer();
      const data = new Float32Array(position.length);
      gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, result);
      gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, data.byteLength, gl.DYNAMIC_READ);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, result);
      gl.enable(gl.RASTERIZER_DISCARD);
      window.readCloth = (values: Record<string, number>) => {
        for (const [name, value] of Object.entries(values)) {
          gl.uniform1f(gl.getUniformLocation(program, name), value);
        }
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS, 0, position.length / 3);
        gl.endTransformFeedback();
        gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, data);
        if (gl.getError() !== gl.NO_ERROR || !data.every(Number.isFinite))
          throw Error('자락 좌표 읽기 실패');
        return Array.from(data);
      };
    },
    {
      vertex,
      position: Array.from(mesh.geometry.getAttribute('position').array),
      uv: Array.from(mesh.geometry.getAttribute('uv').array),
    },
  );
  return () => {
    const scalars: Record<string, number> = {};
    for (const [name, uniform] of Object.entries(code.uniforms)) {
      if (!vertex.includes(name)) continue;
      if (typeof uniform.value !== 'number') throw Error('망토 스칼라 파라미터 오류 ' + name);
      scalars[name] = uniform.value;
    }
    return page.evaluate((values) => window.readCloth(values), scalars);
  };
}

declare global {
  interface Window {
    readCloth: (values: Record<string, number>) => number[];
  }
}
