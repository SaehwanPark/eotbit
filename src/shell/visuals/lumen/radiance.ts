import { Mesh, MeshStandardMaterial, Vector3, Vector4, type Object3D } from 'three';

const capacity = 32;

const declarations = `
  uniform int shining;
  uniform float lightRadius[${capacity}];
  uniform vec4 lightBegin[${capacity}], lightEnd[${capacity}];
  uniform vec4 silhouette;
  // Approximate a penumbra cast by the trunk on the surface under the
  // boots. The directional shadow map separately carries the full pose.
  float shelterAt(vec3 floorPoint,vec3 incident){
    if(silhouette.w<.001)return 1.;
    float a=clamp(dot(silhouette.xz-floorPoint.xz,incident.xz)
                /max(.001,dot(incident.xz,incident.xz)),0.,1.);
    vec3 closest=floorPoint+incident*a-silhouette.xyz;
    closest.y-=clamp(closest.y,-.73,.53);
    return mix(.184,1.,smoothstep(.114,silhouette.w+.12*a,length(closest)));
  }
`;

// A line source contributes via the point closest to the reflection ray.
// There is no camera-facing sprite at the foot of a shot. The material's
// microfacet response and normal map locate the light on the wet stone.
const lighting = `
  vec3 receiver=cameraPosition-vViewPosition*mat3(viewMatrix);
  vec3 mirror=reflect(-geometryViewDir,normal)*mat3(viewMatrix);
  for(int k=0;k<shining;k++){
    vec4 a=lightBegin[k],b=lightEnd[k];
    vec3 segment=b.xyz-a.xyz;
    vec3 fromPoint=a.xyz-receiver;
    if(lightRadius[k]>0.){
      // A glowing ring illuminates the ground from its nearest point.
      fromPoint.xz-=fromPoint.xz*(lightRadius[k]/max(.001,length(fromPoint.xz)));
      segment=vec3(0.);
    }
    vec3 across=segment-mirror*dot(segment,mirror);
    float along=clamp(-dot(fromPoint,across)/max(dot(across,across),.00001),0.,1.);
    vec3 ray=fromPoint+along*segment;
    float sq=dot(ray,ray);
    if(sq>10.24)continue;
    float reach=sqrt(max(.00001,sq));
    float width=abs(b.w);
    float area=width/(reach+width);
    float falloff=(1.-smoothstep(3.04,10.24,sq))/(sq+width*width+.089);
    float penumbra=1.;
    #ifdef WET_BANK
      penumbra=shelterAt(receiver,ray);
    #endif
    IncidentLight source;
    source.direction=(mat3(viewMatrix)*ray)/reach;
    source.visible=true;
    vec3 lamp=a.w<0.?vec3(1.,.023,.051):vec3(.247,.796,1.);
    if(b.w<0.)lamp=vec3(1.,.458,.117);
    source.color=lamp*abs(a.w)*falloff*penumbra;
    #ifdef RAIN_SHEEN
      // A second, thin water layer scatters the source vertically
      // across the face. Follow the micro-normal of each broken slab.
      float water=clamp(.17+.56*damp+.39*puddle,0.,1.);
      float aperture=.038+area*.69+.063*(1.-water);
      vec3 offset=mirror-ray/reach;
      offset.y*=.557;
      float t=dot(offset,offset)/(aperture*aperture);
      float glint=1./((1.+t)*(1.+t));
      reflectedLight.directSpecular+=source.color*glint*water*(2.02+2.81*water)
          *max(0.,dot(normal,source.direction));
    #endif
    PhysicalMaterial facet=material;
    facet.roughness=sqrt(min(1.,material.roughness*material.roughness+.357*area));
    RE_Direct(source,geometryPosition,normal,geometryViewDir,geometryClearcoatNormal,facet,reflectedLight);
  }
`;

function slots() {
  return { value: Array.from({ length: capacity }, () => new Vector4()) };
}

export class Radiance {
  private readonly lightBegin = slots();
  private readonly lightEnd = slots();
  private readonly radius = { value: new Float32Array(capacity) };
  private readonly shining = { value: 0 };
  private readonly silhouette = { value: new Vector4(0, 0, 0, 0) };
  private readonly seen = new Set<MeshStandardMaterial>();

  begin(torso?: Vector3) {
    this.shining.value = 0;
    this.radius.value.fill(0);
    if (torso) this.silhouette.value.set(torso.x, torso.y, torso.z, 0.393);
    else this.silhouette.value.w = 0;
  }

  light(p: Vector3, night: boolean, intensity: number, width: number, end = p) {
    if (intensity <= 0 || this.shining.value >= capacity) return;
    const i = this.shining.value++;
    this.lightBegin.value[i]!.set(p.x, p.y, p.z, night ? -intensity : intensity);
    this.lightEnd.value[i]!.set(end.x, end.y, end.z, width);
  }

  circle(centre: Vector3, radius: number, intensity: number, dark?: boolean) {
    if (this.shining.value >= capacity || intensity <= 0) return;
    this.radius.value[this.shining.value] = radius;
    if (dark === undefined) this.amber(centre, intensity, 0.072);
    else this.light(centre, dark, intensity, 0.149);
  }

  amber(p: Vector3, intensity: number, width: number, end = p) {
    this.light(p, false, intensity, -width, end);
  }

  bind(root: Object3D, floor = false) {
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const m = o.material;
      if (!(m instanceof MeshStandardMaterial) || this.seen.has(m)) return;
      this.seen.add(m);
      const before = m.onBeforeCompile.bind(m);
      const key = m.customProgramCacheKey();
      m.customProgramCacheKey = () => key + (floor ? 'LumenGround' : 'Lumen');
      m.onBeforeCompile = (shader, renderer) => {
        before(shader, renderer);
        shader.uniforms['lightRadius'] = this.radius;
        shader.uniforms['shining'] = this.shining;
        shader.uniforms['lightBegin'] = this.lightBegin;
        shader.uniforms['lightEnd'] = this.lightEnd;
        shader.uniforms['silhouette'] = this.silhouette;
        shader.fragmentShader =
          (floor ? '#define WET_BANK\n' : '') +
          (key.startsWith('PassFlag') ? '#define RAIN_SHEEN\n' : '') +
          declarations +
          shader.fragmentShader.replace(
            '#include <lights_fragment_end>',
            '#include <lights_fragment_end>\n' + lighting,
          );
      };
    });
  }
}
