// All radiances below are linear. White is ice with a neutral centre.
// Dark keeps a nearly absorbing interior even in front of the pale sky.
export const spectrum = `
  const vec3 hoar=vec3(.141,.654,1.);
  const vec3 ice=vec3(.694,.953,1.094);
  const vec3 snow=vec3(1.25,1.495,1.62);
  const vec3 wine=vec3(.148,.0024,.013);
  const vec3 carmine=vec3(1.24,.013,.042);
  const vec3 ember=vec3(1.57,.279,.236);
  const vec3 obsidian=vec3(.0042,.0026,.0074);
  vec3 tint(bool night){ return night?carmine:hoar; }
  float falloff(float r,float k){ return exp(-r*r*k); }
  float fineLine(float d,float width){
    float stepSize=max(.0001,fwidth(d)*.588);
    return (1.-smoothstep(width-stepSize,width+stepSize,abs(d)))*
        min(1.,.228+width/stepSize);
  }
`;

export const noise = `
  float grain(vec3 p) {
    vec3 q=fract(p*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+31.32);
    return fract((q.x+q.y)*q.z);
  }
  float field(vec3 p) {
    vec3 i=floor(p),t=fract(p);
    t=t*t*(3.-2.*t);
    vec3 e=vec3(1.,0.,0.);
    vec4 base=vec4(grain(i),grain(i+e.xyz),grain(i+e.yxz),grain(i+e.xxy));
    vec4 top=vec4(grain(i+e.yzx),grain(i+e.xyx),grain(i+e.yxx),grain(i+1.));
    vec4 v=mix(base,top,t.z);
    return mix(mix(v.x,v.y,t.x),mix(v.z,v.w,t.x),t.y);
  }
`;

export const fracture = `
  ${noise}
  // Fractures stay on the surface even as it turns. Only current travels
  // along them. Blur the thin branches as they become subpixel.
  float fissure(vec3 p,float travel){
    float broad=field(p*1.19);
    float split=field(2.44*p+vec3(.43*broad));
    float small=field(7.29*p+.88*split+travel*.158);
    float fork=broad-.51+.42*(split-.5)+.178*(small-.5);
    float spark=fineLine(fork,.024);
    float sub=fineLine(split-.497+.32*(small-.514),.023);
    float pulse=.5+.5*sin(travel+7.6*small+4.7*broad);
    return (spark+.49*sub*(1.-smoothstep(.0,.336,abs(fork))))*(.473+.779*pulse);
  }
`;
