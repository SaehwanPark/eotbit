import { Mesh, MeshStandardMaterial, PlaneGeometry, type Texture } from 'three';
import { wash } from './rain';
import { dial } from './banks';
import { centreZ } from './range';
import { northBank } from './mist';

// Wind ripples only appear where the rain can sit below a flag. The
// surface is cut by the actual depth buffer of the dressed stone rims.
export function pools(environment: Texture) {
  const time = { value: 0 };
  const mat = new MeshStandardMaterial({
    color: 0x202b30,
    roughness: 0.084,
    envMap: environment,
    envMapIntensity: 2.07,
    transparent: true,
    depthWrite: false,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms['windAt'] = time;
    const pos = 'varying vec2 poolPoint;\n';
    shader.vertexShader =
      pos +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n poolPoint=position.xz;',
      );
    shader.fragmentShader =
      pos +
      'uniform float windAt;\n' +
      wash +
      shader.fragmentShader
        .replace('#include <fog_fragment>', northBank)
        .replace(
          '#include <map_fragment>',
          `
      vec2 p=poolPoint;
      float road=1.-smoothstep(1.57,3.16,abs(p.x));
      float radial=length(p-vec2(0.,${centreZ.toFixed(1)}));
      float court=1.-smoothstep(6.01,10.41,radial);
      float patrol=1.-smoothstep(4.13,8.67,length(p-vec2(0.,-54.)));
      float fork=1.-smoothstep(5.63,9.67,length(p-vec2(0.,-126.)));
      float margin=max(road,max(court*.845,max(patrol,fork)*.912));
      float narrow=.153*(seep(10.051*p)-.5);
      float gutter=1.-smoothstep(.054,.146,abs(radial-${dial}-.078));
      // Only the recessed gutter holds a continuous film at the dial.
      float apron=smoothstep(${dial},3.1,radial)*(1.-smoothstep(7.,11.,radial));
      float depth=runnel(p)+narrow+.076*margin+.234*gutter-.158*apron;
      float cover=smoothstep(.694,.786,depth)*margin*(1.-smoothstep(6.,11.,p.y));
      if(cover<.006) discard;
      diffuseColor.a*=.783*cover;
      `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      vec2 a=p*vec2(11.36,37.67)+vec2(.813,1.118)*windAt;
      float ripple=seep(a)+.62*seep(1.62*a-2.046*windAt)-.81;
      ripple+=.281*(seep(a*2.423)-.5);
      float transverse=seep(a.yx*.79+4.33)-.5;
      vec3 bend=vec3(.091*transverse+.026*ripple,1.,.138*ripple);
      normal=normalize(mat3(viewMatrix)*bend);
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      // The standing water shares the shadow on the approach.
      float approach=p.y-(${centreZ.toFixed(1)});
      float shade=smoothstep(4.,11.,approach)*(1.-smoothstep(26.,38.,approach));
      outgoingLight-=.69*shade*reflectedLight.indirectSpecular;
      outgoingLight=outgoingLight/(1.+outgoingLight*.698);
      #include <opaque_fragment>
      `,
        );
  };
  const water = new Mesh(
    new PlaneGeometry(24, 264).rotateX(-Math.PI / 2).translate(0, -0.0044, -117),
    mat,
  );
  water.receiveShadow = true;
  water.renderOrder = -23;
  return {
    water,
    update(tick: number) {
      time.value = tick / 60;
    },
  };
}
