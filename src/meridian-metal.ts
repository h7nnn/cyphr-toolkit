// Lathe radius, height, finish of the next strip. 0 polished, 1 satin,
// 2 knurled, 3 ebonite, 4 enamel, 5 pointer, 6 inset, 7 steel fastener.
export type Profile = Array<[number, number, number]>;
export const casework: Profile = [
  [0, -0.218, 6],
  [0.967, -0.218, 0],
  [0.985, -0.208, 0],
  [0.991, -0.198, 2],
  [1, 0.016, 0],
  [1, 0.022, 0],
  [0.996, 0.032, 0],
  [0.99, 0.035, 1],
  [0.951, 0.035, 0],
  [0.945, 0.031, 6],
  [0.941, 0.022, 0],
  [0.937, 0.018, 1],
  [0.827, 0.018, 0],
  [0.819, 0.014, 0],
  [0.815, 0.006, 6],
  [0.815, -0.004, 6],
  [0.807, -0.015, 6],
  [0.666, -0.015, 0],
  [0.662, 0.001, 0],
  [0.656, 0.004, 6],
  [0.656, -0.075, 6],
  [0, -0.075, 6],
];
export const scale: Profile = [
  [0.668, -0.009, 6],
  [0.811, -0.009, 0],
  [0.811, 0.005, 0],
  [0.805, 0.01, 3],
  [0.699, 0.01, 0],
  [0.692, 0.012, 0],
  [0.688, 0.01, 6],
  [0.682, -0.011, 6],
  [0.678, -0.018, 0],
  [0.675, -0.024, 0],
  [0.67, -0.022, 6],
];
export const disc: Profile = [
  [0, -0.079, 6],
  [0.669, -0.079, 0],
  [0.669, -0.018, 0],
  [0.663, -0.022, 4],
  [0, -0.022, 4],
];
export const bolt: Profile = [
  [0, 0, 6],
  [0.029, 0, 0],
  [0.03, 0.0009, 0],
  [0.028, 0.002, 6],
  [0.024, 0.003, 0],
  [0.022, 0.006, 0],
  [0.019, 0.012, 0],
  [0.015, 0.015, 7],
  [0.012, 0.015, 6],
  [0.01, 0.01, 6],
  [0, 0.01, 6],
];
export const handCap: Profile = [
  [0, -0.03, 6],
  [0.038, -0.03, 0],
  [0.046, 0.023, 6],
  [0.046, 0.04, 0],
  [0.043, 0.043, 1],
  [0.027, 0.043, 0],
  [0.025, 0.045, 0],
  [0.021, 0.055, 5],
  [0.017, 0.057, 5],
  [0, 0.057, 5],
];
export const ring: Profile = [
  [0.021, 0.02, 5],
  [0.041, 0.02, 5],
  [0.043, 0.027, 5],
  [0.043, 0.046, 5],
  [0.038, 0.05, 5],
  [0.024, 0.05, 5],
  [0.02, 0.046, 5],
  [0.02, 0.022, 5],
];
export const vertex = `
attribute float finish;
varying vec3 vPos, vNormal, vView;
varying float vFinish;
void main(){
  vPos=position;
  vNormal=normalMatrix*normal;
  vView=(modelViewMatrix*vec4(position,1.)).xyz;
  vFinish=finish;
  gl_Position=projectionMatrix*vec4(vView,1.);
}`;
export const fragment = `
precision highp float;
varying vec3 vPos, vNormal, vView;
varying float vFinish;
uniform sampler2D engraving;
uniform float angle;
uniform float spread;
uniform float drift;
float noise(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  a+=dot(a,a.yzx+33.33);
  return fract((a.x+a.y)*a.z);
}
float stripe(float x,float soft){
  return exp(-abs(x)*soft);
}
float slot(float a,float b,float x){
  return smoothstep(a-.023,a+.023,x)*(1.-smoothstep(b-.023,b+.023,x));
}
float spot(float x,float width){
  return exp(-x*x*width);
}
float studio(vec3 v){
  float key=dot(v,normalize(vec3(-.64,.5,.40)));
  float edge=dot(v,normalize(vec3(.68,.32,.42)));
  float horizon=dot(v,normalize(vec3(-.47,-.3,.8)));
  return .11+.07*v.y+.64*smoothstep(.18,.78,key)+.65*slot(.44,.78,edge)
     +.82*slot(.71,.77,horizon)+.48*slot(.97,1.05,edge)
     +.45*slot(-.08,.05,v.y)+.64*smoothstep(.82,1.,v.z);
}
void main(){
  vec2 p=vPos.xy;
  float r=length(p);
  float a=atan(p.y,p.x);
  vec3 V=normalize(-vView);
  vec3 N=normalize(vNormal);
  vec3 R=reflect(-V,N);
  float f=vFinish;
  float grain=noise(gl_FragCoord.xy)*2.-1.;
  float toolmarks=noise(vec2(floor(r*1550.),floor(1.8*cos(a)+sin(a))))-.5;
  float lines=(sin(r*4011.+sin(17.*a)*.23)*.29+sin(r*2324.)*.32+toolmarks)*.057;
  float t=a+drift*.52+R.x*.2;
  float s=cos(2.*t+.95);
  float st=studio(R);
  vec3 color;
  if(f<1.5){
    float satin=.689+.12*s+.085*cos(t*5.+2.)+.12*sin(3.*t+1.55)
     -.26*spot(sin(t-1.79),75.)-.175*spot(sin(t-.23),25.)
     +.34*spot(sin(t-.95),44.)+.17*spot(sin(t-2.29),38.)
     -.26*spot(sin(t-2.45),18.)+.16*spot(sin(t+.36),36.);
    float metal=f<.5?.10+st*.61+.35*satin+.19*cos(3.*t+4.5):satin+st*.098;
    metal+=lines+grain*.029;
    if(r>.820&&r<.941&&f>.5) {
      metal-=.32*stripe(r-.937,119.)+.115*stripe(r-.828,112.);
      metal+=.059*smoothstep(.92,.939,r);
    }
    if(r>.95&&f>.5)metal+=.11*sin((r-.95)*38.);
    color=metal*vec3(.976,1.,1.008)+vec3(.008,0.,-.006);
  }else if(f<2.5){
    // Two crossing cuts change the specular response of each diamond.
    float u=98.*a/3.14159265;
    float v=(vPos.z+.14)*29.3;
    vec2 uv=fract(vec2(u+v,u-v))-.5;
    float d=max(abs(uv.x),abs(uv.y));
    vec2 slope=abs(uv.x)>abs(uv.y)?vec2(1.,1.)*sign(uv.x):vec2(1.,-1.)*sign(uv.y);
    vec3 kn=normalize(N+vec3(.51*slope.x,.46*slope.y,.12*slope.y));
    float light=dot(kn,normalize(vec3(-.72,.65,.45)));
    float cell=.16+.27*studio(reflect(-V,kn))+.50*max(light,0.)+.17*(1.-d*2.);
    cell*=.46+.54*(1.-smoothstep(.405,.49,d));
    cell+=.25*spot(d-.12,360.);
    float roll=.61+.54*spot(cos(a+1.7),6.)+.59*spot(sin(a+.88),21.)+.23*cos(a-2.4);
    float shade=smoothstep(-.217,-.085,vPos.z)*.5+.56;
    color=vec3(.92,.99,1.02)*((cell+.10+grain*.048)*roll*shade+.065);
  }else if(f<4.5){
    float scratch=noise(vec2(floor((p.x-p.y*.52)*945.),floor((p.y+.52*p.x)*9.)));
    float shade=f<3.5?.119+.05*cos(t-.5)+lines*.55:.102+.030*st+.022*p.y-.031*p.x+.034*scratch;
    if(f>3.5)shade-=.093*stripe(r-.655,12.)*(1.-spread);
    else shade-=.07*stripe(r-.806,48.);
    color=(shade+grain*.020)*vec3(1.03,1.,.97);
  }else if(f<5.5){
    color=vec3(.32,1.,.83)*(.83+st*.15)+vec3(.37,.43,.28)*pow(max(st-.62,0.),2.);
    if(N.z<.2)color*=.78;
  }else if(f<6.5){
    color=vec3(.049+.078*st+grain*.013);
  }else{
    color=vec3(.5*st+.38+lines);
  }
  if((f>2.5&&f<4.5)||(f>.5&&f<1.5&&r>.816)){
    vec4 ink=texture2D(engraving,p*.5+.5);
    color=mix(color,ink.rgb,ink.a);
  }
  if(f>3.4&&f<4.5){
    vec2 cs=vec2(cos(angle),sin(angle));
    vec2 d=p-vec2(.014,-.038);
    float dx=dot(d,cs);
    float dy=dot(d,vec2(-cs.y,cs.x));
    float shadow=spot(dy,3900.)*slot(0.,.77,dx)+spot(length(d-.769*cs)-.035,1700.);
    color*=1.-(1.-spread)*min(.6,shadow*.62+spot(length(d),420.)*.62);
  }
  gl_FragColor=vec4(color,1.);
}`;
