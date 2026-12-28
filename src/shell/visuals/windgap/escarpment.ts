import { Group, Mesh, ShaderMaterial } from 'three';
import { ruins } from './arcade';
import { shelves } from './scar';
import { ranges, rockProjection } from './range';
import { valleyAir, vapour } from './mist';

export function escarpment() {
  const bank = new Group();
  const air = vapour();
  const clock = { value: 0 };
  const shader = new ShaderMaterial({
    uniforms: { wetAir: { value: air }, clock },
    vertexShader: `
    attribute vec3 climate;
    varying vec3 samplePoint,facet,weathering;
    void main(){
      samplePoint=position;
      facet=normal;
      weathering=climate;
      ${rockProjection}
    }`,
    fragmentShader: `
    varying vec3 samplePoint,facet,weathering;
    ${valleyAir}
    void main(){
      vec3 p=samplePoint;
      vec3 n=normalize(facet);
      float face=smoothstep(.27,.85,n.y);
      float lichen=turbulence(p*.26);
      float seams=gust(p*vec3(.33,2.41,.396)+lichen*.752);
      vec3 split=p*vec3(1.34,.19,1.66)+p.y*vec3(.15,0.,.093)+.182*seams;
      float vertical=turbulence(split);
      float bedding=gust(p*vec3(.175,4.34,.238)+lichen*1.86);
      float cleft=smoothstep(.011,.121,abs(gust(split*.948)-.34));
      float chalk=gust(split*vec3(3.14,3.72,2.187));
      float vein=vertical+.196*(seams-.46);
      float wrinkle=.355+.654*smoothstep(.31,.53,vein)+.443*smoothstep(.56,.72,vein)
                 +max(.0,dFdx(vertical))*.56;
      float local=1.-smoothstep(107.,421.,distance(cameraPosition,p));
      float sediment=1.+1.48*(bedding-.5)+.81*(chalk-.5);
      wrinkle*=mix(1.,(.63+.385*cleft)*max(.362,sediment),local);
      float turf=weathering.x*smoothstep(.39,.897,face+(lichen-.51)*.55);
      vec3 rock=vec3(.046,.058,.071)*(1.-.311*weathering.z);
      vec3 soil=mix(vec3(.029,.043,.036),vec3(.123,.143,.085),smoothstep(.31,.672,lichen+.29*(chalk-.5)));
      vec3 color=mix(rock*wrinkle,soil*(.711+.271*bedding),turf);
      vec3 sun=normalize(vec3(.46,.55,-.76));
      float bright=smoothstep(.18,.81,turbulence(.027*p));
      vec3 day=vec3(.887,.95,.99)*(.498+1.161*bright);
      vec3 fill=vec3(.336,.422,.528)*(.67+.69*face);
      color*=weathering.y*(fill+day*max(0.,dot(n,sun)));
      gl_FragColor=vec4(air(color,p),1.);
      #include <colorspace_fragment>
    }`,
  });
  const mountains = new Mesh(ranges(), shader);
  mountains.frustumCulled = false;
  const walls = new Mesh(shelves(), shader);
  walls.frustumCulled = false;
  const viaduct = new Mesh(ruins(), shader);
  viaduct.frustumCulled = false;
  bank.add(mountains, walls, viaduct);
  return {
    bank,
    update(tick: number) {
      clock.value = tick / 60;
    },
  };
}
