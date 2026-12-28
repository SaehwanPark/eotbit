import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Mesh,
  PlaneGeometry,
  PointLight,
  ShaderMaterial,
  type MeshBasicMaterial,
} from 'three';
import { rest } from './fitData';

// The edge in the source is three millimetres outside the heart. Retain
// its physical taper and add a few millimetres of light to the inside-out
// surface, after dequantisation and skinning, in metres.
export function spill(blade: Group, rim: MeshBasicMaterial) {
  rim.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <skinning_vertex>',
      `
      #include <skinning_vertex>
      transformed -= normalize(objectNormal) * .0051;
    `,
    );
  };
  const uniforms = { light: { value: new Color() }, amount: { value: 0 }, lengthM: { value: 1 } };
  const glint = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms,
      depthWrite: false,
      transparent: true,
      side: DoubleSide,
      forceSinglePass: true,
      blending: AdditiveBlending,
      vertexShader: `
      varying vec2 strip;
      uniform float lengthM;
      void main(){
        vec3 start=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;
        vec3 axis=normalize(modelViewMatrix[1].xyz);
        vec3 wing=cross(axis,normalize(-start));
        float cosWidth=length(wing);
        wing/=max(cosWidth,.0001);
        float radius=.154;
        float t=uv.y*(lengthM+2.*radius)-radius;
        strip=vec2(position.x*radius*2.,t);
        vec3 p=start+axis*t+wing*strip.x;
        gl_Position=projectionMatrix*vec4(p,1.);
      }`,
      fragmentShader: `
      uniform vec3 light; uniform float amount,lengthM;
      varying vec2 strip;
      void main(){
        float t=clamp(strip.y/max(.001,lengthM),0.,1.);
        float scatter=mix(1.,.57,smoothstep(.81,1.,t));
        float d=length(vec2(strip.x,strip.y-t*lengthM))/scatter;
        float halo=.19*exp(-d*54.)+.052*exp(-d*22.);
        float start=smoothstep(-.083,.105,strip.y);
        gl_FragColor=vec4(light,amount*halo*start*(1.-smoothstep(.102,.154,d)));
        #include <colorspace_fragment>
      }`,
    }),
  );
  glint.position.y = rest.mouth;
  glint.frustumCulled = false;
  const lamp = new PointLight(0xffffff, 0, 1.02, 2);
  blade.add(glint, lamp);
  return (dark: boolean, length: number, light: number, visible: boolean) => {
    uniforms.light.value.set(dark ? 0xff334d : 0x63dcff);
    uniforms.amount.value = (dark ? 1.44 : 1.69) * (0.53 + light * 0.74);
    uniforms.lengthM.value = length * rest.length;
    glint.visible = visible;
    lamp.position.y = rest.mouth + 0.145 * length;
    lamp.color.copy(uniforms.light.value);
    lamp.intensity = visible ? (dark ? 0.075 : 0.114) * (0.36 + light * 0.82) : 0;
  };
}
