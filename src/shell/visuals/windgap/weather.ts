import {
  BackSide,
  Mesh,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TextureLoader,
  type WebGLRenderer,
} from 'three';

import { shafts } from './shafts';

// The reflection and visible sky have the same bright fissure. The
// hemispherical response also includes the dark ground and the two banks.
const atmosphere = `
${shafts}
uniform sampler2D front;
uniform float amount, time, probe;
varying vec3 north;

vec3 overcast(vec3 dir) {
  float longitude = atan(dir.x, -dir.z);
  float altitude = asin(clamp(dir.y,-1.,1.));
  float offset = .0067 * sin(.044*time)*smoothstep(.03,.54,dir.y);
  vec2 uv = vec2(.5+longitude/6.2831853+offset, 1.+(altitude-1.57079633)/1.71);
  vec3 s = texture2D(front,uv).rgb;
  s *= s;
  vec3 radiance=.87*s/max(vec3(.002),1.-s);
  float fog=1.-smoothstep(.007,.095,dir.y+.024*(s.g-.39));
  vec3 horizon=vec3(.311,.402,.486)+vec3(.061,.059,.054)*dir.x;
  // A second, higher rent is mostly above the normal field of view.
  // It shows in shallow water at the player's feet.
  vec3 zenith=normalize(vec3(.121,.528,-1.));
  vec3 gap=dir-zenith;
  gap.y+=.14*gap.x+.319*(s.g-.246);
  float rent=exp(-dot(gap*vec3(35.,116.,12.),gap));
  return mix(radiance,horizon,fog*.679)+openings(dir)+vec3(.622,.807,1.)*rent;
}

void main(){
  vec3 d = normalize(north);
  vec3 c = overcast(d);
  if (probe>.5) {
    float wall = .026+.18*pow(abs(d.x),3.)+.024*sin(12.*d.z+8.*d.x);
    float sky = smoothstep(wall-.024,wall+.013,d.y);
    vec3 ground = vec3(.048,.056,.064) * (1.+.68*abs(d.x));
    // A diffuse daylight lobe above the ridge and the slit at the horizon
    // both remain in the radiance convolved for rough materials.
    vec3 east = normalize(vec3(.45,.12,-1.));
    float sun = exp(-72.*(1.-dot(east,d)));
    float slit=exp(-94.*(1.-dot(d,normalize(vec3(.121,.528,-1.)))));
    // The western bank receives side light and returns a long cool
    // strip to the edges of the basalt wedges and the rolled armour.
    float west=exp(-18.*(1.-dot(d,normalize(vec3(-1.,.53,.584)))));
    vec3 reflected = c*(2.9+6.3*sun+8.41*slit) + vec3(2.82,3.64,4.07)*west;
    c = mix(ground,reflected,sky);
  } else {
    // Diffuse break above the north saddle. Leave the specular probe
    // and the high cloud ceiling alone.
    float northGap=smoothstep(.9,.994,-d.z)*(1.-smoothstep(.0,.147,d.y+.086*(d.x+.048)+.034*(c.g-.2)));
    float approach=smoothstep(-225.,-198.,cameraPosition.z)*(1.-smoothstep(-155.,-118.,cameraPosition.z));
    c=mix(c,vec3(.427,.526,.618),.47*northGap*approach);
    // Compress just the top of the exposure. White remains an attack cue.
    vec3 high = max(vec3(0.),c-.396);
    c = min(c,vec3(.396)) + .452*high/(high+.452);
  }
  gl_FragColor = vec4(c,amount);
  #include <colorspace_fragment>
}`;

export async function weather(renderer: WebGLRenderer) {
  const front = await new TextureLoader().loadAsync('/assets/windgap/front.webp');
  front.wrapS = RepeatWrapping;
  const controls = {
    front: { value: front },
    amount: { value: 1 },
    time: { value: 0 },
    probe: { value: 1 },
  };
  const material = new ShaderMaterial({
    uniforms: controls,
    depthWrite: false,
    side: BackSide,
    vertexShader: `
      varying vec3 north;
      void main(){
        north=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*north,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader: atmosphere,
  });
  const shell = new Mesh(new SphereGeometry(1, 48, 24), material);
  shell.frustumCulled = false;
  const probe = new Scene();
  probe.add(shell);
  const generator = new PMREMGenerator(renderer);
  const light = generator.fromScene(probe, 0, 0.1, 10, { size: 256 }).texture;
  generator.dispose();
  probe.remove(shell);
  light.name = 'Light above the pass';
  controls.probe.value = 0;
  material.transparent = true;
  shell.renderOrder = -100;
  return {
    shell,
    light,
    update(tick: number, amount: number) {
      controls.time.value = tick / 60;
      controls.amount.value = amount;
      shell.visible = amount > 0;
    },
  };
}
