import { Group, Mesh, ShaderMaterial } from 'three';
import type { Terrain } from '../../../domain/world/terrain';
import { ridge } from './ridge';
import { ruins } from './arcade';
import { shelves } from './scar';
import { ranges, rockProjection } from './range';
import { valleyAir, airColumn } from './mist';

import type { Minerals } from './mineral';

export function escarpment(stone: Minerals, terrain: Terrain) {
  const bank = new Group();
  const air = airColumn();
  const fade = { value: 1 };
  const shader = new ShaderMaterial({
    transparent: true,
    uniforms: {
      fade,
      ...air,
      grain: { value: stone.color },
      cleavage: { value: stone.normal },
    },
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
    uniform float fade;
    uniform sampler2D grain,cleavage;
    void section(vec3 p, inout vec3 n, inout vec3 c) {
      vec3 w=pow(abs(n),vec3(5.));
      w/=max(.001,dot(w,vec3(1.)));
      vec2 u=vec2(p.z+.073*p.y,p.y+p.z*.12);
      vec2 v=p.xz;
      vec2 q=p.xy;
      // glTF stores the first texture row at v=0.
      u.y=-u.y; v.y=-v.y; q.y=-q.y;
      vec3 face=w.x*texture2D(grain,u).rgb+w.y*texture2D(grain,v).rgb+w.z*texture2D(grain,q).rgb;
      c*=clamp(.171+face*7.35,.201,2.27);
      vec2 du=(texture2D(cleavage,u).rg-.5)*w.x;
      vec2 dv=(texture2D(cleavage,v).rg-.5)*w.y;
      vec2 dq=(texture2D(cleavage,q).rg-.5)*w.z;
      n=normalize(n+vec3(dv.x+dq.x,du.y+dq.y,du.x+dv.y)*1.69);
    }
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
      float sediment=1.+.591*(bedding-.5)+.782*(chalk-.5);
      wrinkle*=mix(1.,(.63+.385*cleft)*max(.362,sediment),local);
      float turf=weathering.x*smoothstep(.39,.897,face+(lichen-.51)*.55);
      vec3 rock=vec3(.046,.058,.071)*(1.-.311*weathering.z);
      vec3 soil=mix(vec3(.034,.046,.034),vec3(.155,.17,.078),smoothstep(.31,.672,lichen+.29*(chalk-.5)));
      vec3 color=mix(rock*wrinkle,soil*(.711+.271*bedding),turf);
      vec3 stoneFace=n;
      vec3 rockColor=color;
      section(p*vec3(.059,.084,.057)+.048*lichen,stoneFace,rockColor);
      n=normalize(mix(n,stoneFace,(.95-.38*turf)*local));
      color=mix(color,rockColor,(.94-.39*turf)*local);
      vec3 sun=normalize(vec3(.46,.55,-.76));
      float bright=smoothstep(.18,.81,turbulence(.027*p));
      vec3 day=vec3(.887,.95,.99)*(.498+1.161*bright);
      vec3 fill=vec3(.352,.45,.571)*(.67+.69*face);
      color*=weathering.y*(fill+day*max(0.,dot(n,sun)));
      float ridge=max(.0,dot(n,normalize(vec3(.64,.751,.215))));
      color+=pow(ridge,8.)*.053*vec3(.868,.91,.97)*local*(1.-turf)*weathering.y;
      gl_FragColor=vec4(air(color,p),fade);
      #include <colorspace_fragment>
    }`,
  });
  const mountains = new Mesh(ranges(), shader);
  mountains.frustumCulled = false;
  const walls = new Mesh(shelves(terrain), shader);
  walls.frustumCulled = false;
  const viaduct = new Mesh(ruins(), shader);
  viaduct.frustumCulled = false;
  mountains.renderOrder = -94;
  walls.renderOrder = -93;
  viaduct.renderOrder = -92;
  bank.add(mountains, walls, viaduct);
  // Share the valley's actual stone and air. These four opaque volumes
  // use ordinary perspective depth, in front of the remote skyline.
  const flank = new ShaderMaterial({
    uniforms: shader.uniforms,
    fragmentShader: shader.fragmentShader,
    vertexShader: shader.vertexShader.replace(
      rockProjection,
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);',
    ),
  });
  for (const east of [false, true])
    for (const far of [false, true]) {
      const body = ridge(terrain, east, far);
      if (!body) continue;
      const ridgeMesh = new Mesh(body, flank);
      ridgeMesh.name = 'Windgap.' + (east ? 'East' : 'West') + (far ? 'Far' : 'Near');
      bank.add(ridgeMesh);
    }
  return {
    bank,
    air,
    update(tick: number, amount = 1) {
      fade.value = amount;
      bank.visible = amount > 0;
      air.clock.value = tick / 60;
    },
  };
}
