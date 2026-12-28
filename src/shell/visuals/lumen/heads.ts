import {
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  OctahedronGeometry,
  ShaderMaterial,
  SphereGeometry,
  type Group,
  Vector3,
} from 'three';
import { fracture, spectrum } from './spectrum';

const vertexShader = `
  attribute vec2 phase;
  #ifndef SHARD
    attribute vec4 course;
    varying vec4 drift;
  #endif
  #ifdef SHARD
    attribute vec3 weights;
    varying vec3 bary;
  #endif
  varying vec2 clockAndLoad;
  varying vec3 pole, eye, mark;
  void main(){
    #ifdef SHARD
      bary=weights;
    #else
      drift=vec4(mat3(viewMatrix)*course.xyz,course.w);
    #endif
    vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
    pole=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);
    eye=-p.xyz;
    clockAndLoad=phase;
    mark=position;
    gl_Position=projectionMatrix*p;
  }
`;

const fragmentShader = `
  ${spectrum}
  ${fracture}
  #ifdef SHARD
    varying vec3 bary;
  #else
    varying vec4 drift;
  #endif
  varying vec3 pole,eye,mark;
  varying vec2 clockAndLoad;
  void main(){
    vec3 n=normalize(pole);
    vec3 view=normalize(eye);
    float facing=clamp(dot(n,view),0.,1.);
    float phase=clockAndLoad.x;
    float load=clockAndLoad.y;
    vec3 sun=normalize(mat3(viewMatrix)*vec3(.52,.58,-.61));
    #ifdef SHARD
      // Interior ridges and silhouettes have different light. Filter in
      // screen space to retain one hairline across a receding black face.
      vec3 d=bary/max(fwidth(bary),vec3(.0001));
      float pixels=min(d.x,min(d.y,d.z));
      float slope=1.-facing;
      float edge=(.521+.306*slope+.152*load);
      float rim=1.-smoothstep(edge-.582,edge+.561,pixels);
      float hot=1.-smoothstep(.02,edge*1.21,pixels);
      float reed=max(0.,dot(n,sun));
      float fleck=field(13.3*mark);
      float chip=field(34.*mark+.571*fleck);
      vec3 sky=vec3(.008,.018,.023)*(.18+reed*1.02);
      float glow=exp(-pixels*.458)*(.078+.098*load);
      float shade=.476+.706*fleck+.28*chip;
      vec3 ink=obsidian*shade+sky*(.13+.971*fleck)*(.526+chip);
      vec3 glass=ink+wine*(.022+.097*reed+.34*pow(chip,9.));
      vec3 metal=mix(carmine,ember,hot*(.75+.25*sin(phase+12.*mark.y)));
      float cusp=smoothstep(.61,.964,max(bary.x,max(bary.y,bary.z)));
      vec3 color=mix(glass,metal,rim)+carmine*glow+ember*cusp*.097;
      gl_FragColor=vec4(color,1.);
    #else
      // Two surfaces at different depths surround a concentrated seed.
      // Reconstruct the rear intersection to give the veins parallax.
      vec3 p=normalize(mark);
      vec3 incident=normalize(view*mat3(viewMatrix));
      vec3 farSide=p-2.*incident*dot(incident,p);
      float trace=fissure(p*2.45+.273,phase);
      float back=fissure(farSide*2.38-.176,phase+2.3);
      float chord=sqrt(max(0.,1.-facing*facing));
      float knot=falloff(chord,16.86);
      float shell=exp(-facing*5.56);
      float inner=exp(-facing*1.716);
      float body=falloff(chord,2.51);
      float star=max(0.,dot(n,normalize(sun+view)));
      vec3 pearl=mix(vec3(.081,.242,.329),vec3(.469,.841,.914),body);
      pearl+=hoar*(.261*inner+.484*shell+.125*load*body);
      pearl+=ice*(.436*back+.709*trace+.52*pow(star,59.));
      float light=fineLine(chord-.944,.012);
      pearl+=vec3(.73,.94,1.)*(.98*shell+light*.334);
      pearl+=snow*knot*(1.07+.291*load+.095*sin(phase));
      float outer=smoothstep(.773,.966,chord);
      float a=clamp(.338+.464*(knot+trace+outer)+.629*body,0.,1.);
      // Thin only the shared glass. A small dark interval around each
      // seed prevents the rim of its neighbour from welding onto it.
      // A crescent faces the actual velocity projected across the eye.
      vec3 across=drift.xyz-view*dot(view,drift.xyz);
      float side=length(across);
      float forward=dot(n,across)/max(.001,side*chord);
      float bearing=smoothstep(.031,.36,side);
      float lip=smoothstep(.06,.923,forward)*bearing;
      float pin=falloff(chord,43.);
      float coat=falloff(chord,10.5);
      float bow=(.36*shell+.74*light)*(.29+1.21*lip);
      float glint=falloff(chord-.681,83.)*lip*lip;
      float taper=falloff(chord,5.7)*max(0.,-forward)*bearing;
      vec3 clear=vec3(.038,.127,.181)+hoar*(.36*coat+.243*trace+.116*back+.72*taper)
                +ice*(bow+.43*glint)+snow*pin*(1.58+.23*load+.077*sin(phase));
      float cover=clamp(.105+.133*trace+.587*coat+1.42*pin+.29*glint+
                        outer*(.073+.534*lip),0.,1.);
      gl_FragColor=mix(vec4(pearl,a),vec4(clear,cover),drift.w);
    #endif
    #include <colorspace_fragment>
  }
`;

export function heads(root: Group, dark: boolean, capacity: number) {
  const shape = dark ? new OctahedronGeometry(1) : new SphereGeometry(1, 48, 32);
  if (dark) {
    const count = shape.getAttribute('position').count;
    const weights = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) weights[3 * i + (i % 3)] = 1;
    shape.setAttribute('weights', new Float32BufferAttribute(weights, 3));
  }
  const phase = new InstancedBufferAttribute(new Float32Array(capacity * 2), 2).setUsage(
    DynamicDrawUsage,
  );
  shape.setAttribute('phase', phase);
  const course = dark
    ? null
    : new InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(DynamicDrawUsage);
  if (course) shape.setAttribute('course', course);
  const material = new ShaderMaterial({
    defines: dark ? { SHARD: 1 } : {},
    vertexShader,
    fragmentShader,
    transparent: !dark,
    depthWrite: true,
  });
  const bodies = new InstancedMesh(shape, material, capacity);
  bodies.name = dark ? 'WindriseObsidian' : 'WindrisePearl';
  bodies.renderOrder = dark ? 0 : 3;
  bodies.count = 0;
  bodies.frustumCulled = false;
  bodies.instanceMatrix.setUsage(DynamicDrawUsage);
  root.add(bodies);
  const matrix = new Matrix4(),
    scale = new Vector3(),
    still = new Vector3();
  return {
    reset() {
      bodies.count = 0;
    },
    place(centre: Vector3, size: number, time: number, load: number, axis = still, overlap = 0) {
      if (dark) {
        matrix.makeRotationY(0.133 + 0.087 * Math.sin(0.82 * time));
        matrix.scale(scale.setScalar(size));
      } else matrix.makeScale(size, size, size);
      matrix.setPosition(centre);
      phase.setXY(bodies.count, time, load);
      course?.setXYZW(bodies.count, axis.x, axis.y, axis.z, overlap);
      bodies.setMatrixAt(bodies.count++, matrix);
    },
    finish() {
      bodies.visible = bodies.count > 0;
      if (bodies.visible) {
        bodies.instanceMatrix.needsUpdate = phase.needsUpdate = true;
        if (course) course.needsUpdate = true;
      }
    },
  };
}
