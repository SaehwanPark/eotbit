// The lateral breaks are aligned with the opening in the cloud layer.
// Rays scatter most in front of a distant face, not in front of the player.
export const shafts = `
vec3 openings(vec3 v){
  vec2 q=vec2(v.x,v.y)/max(.25,-v.z)-vec2(.461,.131);
  float w=q.x-.48*q.y;
  float n=w*87.;
  float slit=.32+.11*cos(n)+.096*sin(1.41*n)+.072*sin(2.92*n+.317)+.048*cos(5.62*n);
  float spread=exp(-w*w*76.-q.y*q.y*36.);
  return vec3(.189,.213,.24)*slit*spread*smoothstep(.67,.92,-v.z);
}
`;
