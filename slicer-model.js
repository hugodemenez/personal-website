(() => {
'use strict';
const canvas=document.getElementById('slicer');
if(!canvas)return;
let gl=null;
try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true});}catch(_){return;}
if(!gl)return;
const {sin,cos,PI,hypot,sqrt,min,max}=Math, tau=2*PI;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'), dark=matchMedia('(prefers-color-scheme: dark)');
let yaw=0, target=yaw, phase=0;
let w,h,dpr,scale,right,up,view,palette,ink,bg;
const rgb=n=>[n>>16&255,n>>8&255,n&255];
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
function theme(){
  const css=getComputedStyle(canvas);
  const token=k=>rgb(parseInt(css.getPropertyValue('--anatomy-'+k).trim().slice(1),16));
  bg=token('paper'); ink=token('hi');
  const red=dark.matches?rgb(0xb42332):token('red'), white=rgb(0xffffff);
  const mid=token('mid');
  palette=[
    [token('shade-0'),token('face')],
    [token('lo'),dark.matches?mid:white],
    [dark.matches?rgb(0x4a0d14):rgb(0x751d25),red],
    [rgb(0x191719),rgb(0x51494a)],
    [rgb(0x743c26),rgb(0xd29556)],
    [rgb(0xb55245),rgb(0xf2ab97)],
    [rgb(0xd69781),rgb(0xffeddb)],
    [rgb(0xaa693c),rgb(0xffdf96)]
  ];
  palette=new Float32Array(palette.flat(2).map(x=>x/255));
  ink=mul(ink,1/255);
  bg=mul(bg,1/255);
  draw();
}
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const unit=a=>mul(a,1/(hypot(...a)||1));
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i*tau/n,i));
function project(p){
  const q=sub(p,[0,2.16,0]), z=1/(19-dot(q,view));
  return [w/2+scale*z*dot(q,right),h/2-scale*z*dot(q,up),z];
}

// Bake flat normals and split indices only at patch boundaries.
function bake(){
let id=0,group='fixed';
const vertices=[], batches=new Map();
function face(points,inside,m,label){
  let n=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
  if(dot(n,sub(points[0],inside))<0){
    points=points.slice().reverse();
    n=mul(n,-1);
  }
  if(!batches.has(group))batches.set(group,[]);
  const indices=batches.get(group), base=vertices.length/8;
  for(const p of points)vertices.push(...p,...n,m,label);
  for(let i=2;i<points.length;i++)indices.push(base,base+i-1,base+i);
}
function join(a,b,c,m,label){
  a.forEach((v,i)=>{
    const j=(i+1)%a.length;
    face([v,a[j],b[j],b[i]],c,m,label);
  });
}
function loft(rings,c,m){
  face(rings[0],c,m,++id);
  for(let i=1;i<rings.length;i++)join(rings[i-1],rings[i],c,m,++id);
  face(rings[rings.length-1],c,m,++id);
}
function rod(a,b,r,m=1,n=14,r2=r){
  const axis=unit(sub(b,a)),u=unit(cross(axis,Math.abs(axis[1])>.9?X:Y)),v=cross(axis,u);
  const ring=(p,s)=>seq(n,t=>add(p,add(mul(u,s*cos(t)),mul(v,s*sin(t)))));
  loft([ring(a,r),ring(b,r2)],mix(a,b,.5),m);
}
function cyl(p,axis,r,len,m=1,n=24){
  rod(add(p,mul(axis,-len/2)),add(p,mul(axis,len/2)),r,m,n);
}
function box(x,y,z,l,b,d,m=0,r=.04,top=1){
  r=min(r,l/3,b/3,d/3);
  const ring=(dy,k,e)=>seq(16,(_,i)=>{
    const j=i>>2, a=j*PI/2+(i%4)*PI/6;
    return [x+(j===0||j===3?1:-1)*(l*k/2-r)+(r-e)*cos(a),y+dy,
      z+(j<2?1:-1)*(d*k/2-r)+(r-e)*sin(a)];
  });
  const a=b/2;
  loft([ring(-a,1,r*.48),ring(-a+r*.48,1,0),ring(a-r*.48,top,0),ring(a,top,r*.48)],[x,y,z],m);
}
// Sweep a rectangular section around a circular arc, including the open ends.
function arc(c,u,v,r,width,d,m,start=0,end=tau,n=80){
  const normal=cross(u,v),label=id+=4;
  function section(t){
    const radial=add(mul(u,cos(t)),mul(v,sin(t)));
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>add(c,add(mul(radial,r+i*width/2),mul(normal,j*d/2))));
  }
  let a=section(start);
  for(let i=1;i<=n;i++){
    const b=section(start+(end-start)*i/n),mid=mix(mix(a[0],a[2],.5),mix(b[0],b[2],.5),.5);
    for(let k=0;k<4;k++){
      const j=(k+1)%4;
      face([a[k],a[j],b[j],b[k]],mid,m,label-k);
    }
    if(end-start<tau && (i===1||i===n))face(i===1?a:b,mid,m,label);
    a=b;
  }
}
function model(){
  const p=0;
  for(const x of [-2.26,2.26])for(const z of [-1.12,1.12]){
    rod([x,.07,z],[x,.38,z],.21,3,20,.16);
    cyl([x,.29,z],Y,.22,.07);
  }
  box(0,.54,0,5.48,.57,2.95,2,.22,.95);
  box(0,.36,0,5.48,.05,2.96,7);
  box(0,.86,0,5.34,.19,2.87,2,.09);
  box(-1.68,1.73,.46,1.65,1.8,1.14,2,.19,.56);
  box(-1.72,2.6,.47,1.05,.73,.96,2,.18);
  box(-.07,1.04,1.53,4.92,.1,1.59,0,.12);
  for(const x of [-2,1.9])box(x,.93,1.62,.16,.13,1.27,1);
  // Knife and concentric bearing races
  const blade=[-1.42,2.62,0];
  group="knife";
  cyl(blade,Z,1.42,.065,1,112);
  for(const s of [-1,1]){
    arc([-1.42,2.62,s*.035],X,Y,1.358,.068,.008,0);
    cyl([-1.42,2.62,s*.088],Z,.38,.115,0,48);
    cyl([-1.42,2.62,s*.16],Z,.205,.08);
    for(let i=0;i<6;i++){
      const a=i*tau/6-p*3;
      cyl([-1.42+.29*cos(a),2.62+.29*sin(a),s*.153],Z,.038,.03,3,6);
      rod([-1.42+.45*cos(a),2.62+.45*sin(a),s*.034],[-1.42+1.29*cos(a),2.62+1.29*sin(a),s*.034],.006,0,5);
    }
  }
  group="fixed";
  arc(blade,X,Y,1.45,.14,.26,1,.28,4.91);
  arc([-1.42,2.62,-.166],X,Y,.94,1.05,.16,2,.43,4.85);
  arc([-1.42,2.62,-.254],X,Y,1.29,.032,.02,7,.5,4.78);
  cyl([-1.72,2.62,1],Z,.24,.14,1);
  cyl([-1.72,2.62,1.09],Z,.165,.1,3);
  cyl([-1.72,2.62,1.15],Z,.09,.04,7);
  rod([-1.95,2.8,.33],[-1.65,4.11,.33],.09);
  for(const x of [-1.86,-1.47]){
    cyl([x,4.03,0],Z,.175,.42,3);
    cyl([x,4.03,.22],Z,.067,.06);
  }
  box(-1.66,4.28,.02,1.03,.36,.78,2,.16,.86);
  box(-1.66,4.14,.02,1.05,.045,.79,7);
  cyl([-1.66,4.53,0],Y,.053,.18);
  cyl([-1.66,4.64,0],Y,.125,.09,3);
  // Flywheel on the longitudinal shaft
  const wheel=[3.04,1.56,-.44];
  cyl([2.43,1.56,-.44],X,.19,1.26);
  box(2.31,1.22,-.44,.52,.86,.83,2,.12);
  group="wheel";
  arc(wheel,Y,Z,1.32,.29,.2,2);
  arc(wheel,Y,Z,1.49,.07,.217,1);
  for(const s of [-1,1])arc(add(wheel,[s*.104,0,0]),Y,Z,1.32,.022,.012,7);
  const orbit=(a,r)=>add(wheel,[0,r*cos(a),r*sin(a)]);
  for(let i=0;i<6;i++){
    // Alternate front and back faces by a few depth units at petal overlaps.
    const a=p+i*tau/6, c=add(orbit(a,.728),[i%2*.0008,0,0]);
    arc(c,Y,Z,.515,.105,.148,2,0,tau,40);
    arc(add(c,[.077,0,0]),Y,Z,.515,.018,.01,7,0,tau,40);
  }
  for(const [x,r,l,m] of [[3.04,.297,.29,2],[3.22,.21,.09,1],[3.29,.107,.07,3]])
    cyl([x,1.56,-.44],X,r,l,m);
  const handle=orbit(p+.8,1.32);
  cyl(add(handle,[.19,0,0]),X,.076,.31);
  rod(add(handle,[.23,0,0]),add(handle,[.76,0,0]),.086,4,24,.147);
  cyl(add(handle,[.77,0,0]),X,.13,.06,3);
  cyl(add(handle,[.81,0,0]),X,.055,.026);
  // Rear bevel gearbox and exact slider-crank closure
  const pin=[1.49+.58*cos(p),1.03+.58*sin(p),-1.88];
  const x=pin[0]-sqrt(1.71**2-(1.4-pin[1])**2);
  group="fixed";
  box(1.49,1.08,-1.1,1.39,.93,.84,2,.15);
  group="gear";
  cyl([1.49,1.03,-1.56],Z,.68,.18,1,56);
  cyl([1.49,1.03,-1.66],Z,.55,.06,3,48);
  for(let i=0;i<24;i++){
    const a=p+i*tau/24;
    cyl([1.49+.59*cos(a),1.03+.59*sin(a),-1.664],Z,.046,.048,3,6);
  }
  rod([1.49,1.03,-1.78],[pin[0],pin[1],-1.78],.107,2);
  group="link";
  rod(pin,[x,1.4,-1.88],.073);
  for(const [a,b] of [pin,[x,1.4],[1.49,1.03]]){
    group=a===x?"slide":"gear";
    cyl([a,b,-1.805],Z,.119,.33);
    cyl([a,b,-1.99],Z,.062,.047,3,6);
  }
  for(const z of [-1.44,-.32]){
    group="fixed";
    cyl([.03,1.29,z],X,.078,4.44);
    for(const a of [-2.12,2.11])box(a,1.13,z,.22,.54,.32,1);
    group="slide";
    cyl([x,1.29,z],X,.139,1.36);
  }
  box(x,1.49,-.99,2.22,.27,1.64,2,.08);
  box(x,1.67,-.97,2.38,.1,1.69,0);
  for(let i=-9;i<=9;i++)cyl([x+.12*i,1.72,-.97],Z,.016,1.56,1,6);
  // Same contour for the exposed section and all detached sheets.
  const contour=t=>{
    const a=cos(t),b=sin(t),r=1+.032*sin(3*t+.4)+.017*cos(5*t);
    return [.495*a*r*(1+.12*b)-.052*b,.565*b*r];
  };
  const center=[x+.205,2.305,-.045];
  const ring=d=>seq(64,t=>{
    const [a,b]=contour(t),z=-.045-1.49*d;
    const k=1+.055*sin(2*PI*d)-.46*d*d-.39*d**18;
    const dx=.205*(1-d)+a*k-.08*sin(PI*d);
    const press=Math.exp(-((z+.41)**2)/.003);
    const tooth=Math.exp(-((dx-.09*Math.round(dx/.09))**2)/.00048);
    const y=1.737+(.584+b)*k+.19*d**4;
    return [x+dx,min(y,2.9-.11*press-.01*press*tooth),z];
  });
  group="joint";
  let prev=ring(0);
  ++id;
  prev.forEach((v,i)=>face([center,v,prev[(i+1)%64]],[x,2.3,-1],5,id));
  ++id;
  for(let i=1;i<=54;i++){
    const next=ring(i/60);
    join(prev,next,[x,2.3,-.045-1.49*(i-.5)/60],6,id);
    prev=next;
  }
  // Continue the shoulder with elliptical rings converging on one pole.
  const shoulder=prev,core=[x-.004,2.175,-1.386];
  const pole=[core[0],2.14,-1.535];
  const inside=[core[0],core[1],-1.30];
  for(let i=1;i<12;i++){
    const angle=.33+(PI/2-.33)*i/12;
    const r=cos(angle)/cos(.33),u=(sin(angle)-sin(.33))/(1-sin(.33));
    const next=shoulder.map(([a,b])=>[core[0]+r*(a-core[0]),
      core[1]+r*(b-core[1])-.035*u,core[2]-.149*u]);
    join(prev,next,inside,6,id);
    prev=next;
  }
  prev.forEach((v,i)=>face([v,prev[(i+1)%64],pole],inside,6,id));
  group="slide";
  for(const a of [x-.84,x+.84]){
    cyl([a,2.77,-1.63],Y,.057,2.19);
    cyl([a,3.11,-1.63],Y,.116,.34);
    cyl([a,3.87,-1.63],Y,.092,.055);
  }
  box(x,3.82,-1.63,1.71,.085,.11,1);
  box(x,3.11,-1.63,1.76,.17,.22,1);
  box(x,3.08,-1,.19,.16,1.35,1);
  box(x,2.992,-.65,1.03,.12,.58,0);
  for(let j=-5;j<=5;j++)rod([x+j*.09,2.94,-.41],[x+j*.09,2.793,-.41],.039,1,6,.004);
  rod([x,3.14,-.96],[x+.43,3.47,-.96],.054);
  cyl([x+.68,3.47,-.96],X,.102,.58,3);
  // Indexed polar grid, reused for each layer.
  const list=[],base=vertices.length/8;
  batches.set("sheet",list);
  ++id;
  for(let j=0;j<=20;j++)for(let i=0;i<64;i++){
    const [a,b]=contour(i*tau/64);
    vertices.push(a*j/20,b*j/20,j/20,0,0,1,5,id);
    if(j){
      const u=base+j*64+i,v=u-i+(i+1)%64;
      list.push(u-64,u,v,u-64,v,v-64);
    }
  }
}

  model();
  if(vertices.length/8>65535)throw Error('Index overflow');
  const indices=[];
  const ranges=[];
  for(const [name,list] of batches){
    ranges.push({name,count:list.length,offset:indices.length*2});
    for(const i of list)indices.push(i);
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),ranges};
}
const mesh=bake();
const clamp=v=>max(0,min(1,v));
const travel=p=>1.49+.58*cos(p)-sqrt(1.71**2-(.37-.58*sin(p))**2);
const home=travel(0),start=travel(.12*tau),end=travel(.47*tau);
let total=2;
let baseline=total-Math.floor(phase/tau-.72);
let cut=0,drop=0,falling=false;
function sync(p){
  const turn=p/tau-Math.floor(p/tau);
  cut=drop=0;
  if(turn>=.12&&turn<.47)cut=clamp((start-travel(p))/(start-end));
  if(turn>=.47&&turn<.72){cut=1;drop=(turn-.47)/.25}
}
sync(phase);
function advance(delta){
  const before=phase;
  phase+=delta;

  if(falling)return;
  if(delta<=0){cut=drop=0;return}
  if(Math.floor(phase/tau-.47)>Math.floor(before/tau-.47)){
    cut=1;drop=0;falling=true;
  }else if(phase/tau-Math.floor(phase/tau)<.47)sync(phase);
  else cut=drop=0;
}
const matrices={};
for(const name of ['fixed','knife','wheel','gear','link','slide'])
  matrices[name]=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
matrices.joint=matrices.slide;
function rotate(m,x,y,p){
  const c=cos(p),s=sin(p);
  m[0]=m[5]=c;m[1]=s;m[4]=-s;
  m[12]=x-x*c+y*s;m[13]=y-x*s-y*c;
}
function transforms(){
  const p=phase,c=cos(p),s=sin(p),m=matrices.wheel;
  m[5]=m[10]=c;m[6]=s;m[9]=-s;
  m[13]=1.56*(1-c)-.44*s;m[14]=-.44*(1-c)-1.56*s;
  rotate(matrices.knife,-1.42,2.62,-3*p);
  rotate(matrices.gear,1.49,1.03,p);
  rotate(matrices.link,2.07,1.03,Math.asin((.58*s-.37)/1.71)-Math.asin(-.37/1.71));
  matrices.link[12]+=.58*(c-1);matrices.link[13]+=.58*s;
  matrices.slide[12]=travel(p)-home;
}
const food=`
varying vec4 meat;
varying vec3 surface;
uniform vec3 sheet;
uniform vec4 motion;
`;
const vertex=food+`
attribute vec3 position,normal;
attribute vec2 tag;
uniform mat4 model;
uniform vec3 right,up,view;
uniform vec2 zoom;
uniform vec3 colors[16];
varying vec3 shade;
varying vec2 part;
varying float distanceZ;
// motion = section center, drop time, blade angle, layer height
vec3 drape(vec2 p){
  float t=motion.y,k=sheet.x;
  float edge=sqrt(2.0164-(p.y-.315)*(p.y-.315))-1.42;
  float d=max(-.12,edge-motion.x-p.x);
  float twist=d*(.12*p.y+.028*sin(9.*p.y+motion.z)*(1.-smoothstep(.75,1.,t)));
  vec3 peel=vec3(edge-.135*sin(8.*d)+twist,
    2.305+p.y-.32*d*d+twist,.044+d+.19*(1.-exp(-5.*d))+twist);
  float a=.39*sin(k*2.7);
  vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(p*vec2(.94,.83))
    +vec2(.14*cos(2.4*k),.087*sin(3.7*k));
  float fold=sin(14.*q.x+4.*sin(4.*q.y)+.4*sin(k));
  float ruffle=.046*fold+.022*sin(18.*q.y+5.*q.x+k)+.012*sin(27.*p.x+k);
  vec3 rest=vec3(q.x,1.18+motion.w+ruffle,1.56+q.y);
  float lag=t*(1.-t);
  vec3 v=mix(peel,rest,smoothstep(.04,.96,t));
  v.x+=lag*(3.78-1.8*p.x+2.2*p.y);
  v.z+=lag*(.52-2.4*p.y+.18*sin(8.*p.x+k+8.*t));
  v.y=mix(peel.y,rest.y,t*t*(2.-t))-lag*(.56+2.4*p.y-1.6*dot(p,p)+.7*p.x)
    +lag*.17*sin(11.*p.y+9.*t+k);
  return v;
}
void main(){
  vec3 q=(model*vec4(position,1.)).xyz-vec3(0.,2.16,0.);
  meat=vec4(position.xy-vec2(${home+.205},2.305),position.z,tag.x);
  vec3 n=mat3(model)*normal;
  if(sheet.y>0.){
    vec2 p=position.xy*sheet.z;
    vec3 v=drape(p);
    n=normalize(cross(drape(p+vec2(.002,0.))-v,drape(p+vec2(0.,.002))-v));
    q=v-vec3(0.,2.16,0.);
    meat=vec4(p,position.z,8.);
  }
  surface=vec3(dot(n,view),dot(n,up),dot(n,right));
  if(tag.x==0.)meat.xyz=position;
  distanceZ=19.-dot(view,q);
  gl_Position=vec4(zoom*vec2(dot(right,q),dot(up,q)),(distanceZ-19.)*2.5,distanceZ);
  part=vec2(mod(tag.y,256.),floor(tag.y/256.))/255.;
  part.x+=sheet.y/255.;
  float f=dot(n,view),u=dot(n,up);
  float light=max(0.,.79*u-.42*dot(n,right)+.44*f);
  float t=tag.x==1.? .13+.62*light+.24*cos(12.*u+3.*f):.13+.85*light;
  int i=int(tag.x)*2;
  shade=mix(colors[i],colors[i+1],clamp(t,0.,1.));
  if(tag.x==1.||tag.x==2.)shade=mix(shade,vec3(1.),(tag.x==2.?0.22:0.36)*pow(light,32.));
}`;
const precision=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT).precision?'highp':'mediump';
const composite=`
varying vec2 uv;
uniform sampler2D paint,labels;
uniform vec2 stepUV;
uniform vec3 ink,paper;
uniform mat3 floorMap;
float edge(vec4 a,vec4 b){
  vec2 delta=abs(a.rg-b.rg);
  return max(max(delta.x,delta.y),abs(dot(a.ba-b.ba,vec2(1.,1./255.))) *.24);
}
void main(){
  vec4 c=texture2D(paint,uv);
  vec4 a=texture2D(labels,uv);
  vec2 x=vec2(stepUV.x,0.),y=vec2(0.,stepUV.y);
  vec4 l=texture2D(labels,uv-x),t=texture2D(labels,uv+y);
  vec4 r=texture2D(labels,uv+x),b=texture2D(labels,uv-y);
  float line=step(.003,max(edge(a,l),edge(a,t)));
  line=max(line,1.-min(sign(r.b),sign(b.b)));
  float shadow=.17*max(0.,1.-length((floorMap*vec3(uv,1.)).xy));
  vec3 color=mix(c.rgb,mix(paper,ink,.82),line)*(1.-shadow);
  gl_FragColor=vec4(color*c.a,c.a+shadow*(1.-c.a));
}`;
function program(v,f){
  const p=gl.createProgram();
  for(const [kind,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
    const s=gl.createShader(kind);
    gl.shaderSource(s,'precision '+precision+' float;\n'+src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(p,s);
    gl.deleteShader(s);
  }
  ['position','normal','tag'].forEach((name,i)=>gl.bindAttribLocation(p,i,name));
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const locations={};
  for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(p,i).name;
    locations[name.split('[')[0]]=gl.getUniformLocation(p,name);
  }
  return {p,...locations};
}
const clip=food+`
void trim(){
  if(sheet.y>0. && motion.y==0. && length(meat.xy+vec2(motion.x+1.42,-.315))>1.42)discard;
}
`;
const paint=clip+`
varying vec3 shade;
uniform float night;
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
  return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
    mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
}
float fbm(vec2 p){
  mat2 m=mat2(1.7,1.3,-1.3,1.7);
  return .54*noise(p)+.26*noise(m*p)+.14*noise(m*m*p)+.06*noise(m*m*m*p);
}
void main(){
  trim();
  float kind=floor(meat.w+.5);
  vec3 col=shade;
  if(kind==0. && abs(meat.y-1.09)<.001 && sheet.z>0.){
    col*=.67+.33*smoothstep(.32,.75,length(meat.xz-vec2(0,1.56)));
  }
  if(kind==5.||kind==6.||kind==8.){
    bool skin=kind==6.,thin=kind==8.;
    vec2 p=meat.xy;
    vec2 uv=p;
    if(skin && meat.z> -1.38)
      uv=vec2(atan(p.y,p.x),meat.z);
    float grain=noise(uv*vec2(103,69));
    float h=fbm(uv*6.+.08*grain);
    if(skin && meat.z> -1.38 && meat.z< -1.14){
      float blend=smoothstep(-1.38,-1.14,meat.z);
      grain=mix(noise(p*vec2(103,69)),grain,blend);
      h=mix(fbm(p*6.+.08*grain),h,blend);
    }
    vec3 n=normalize(surface)*(gl_FrontFacing?1.:-1.);
    float light=clamp(dot(n,vec3(.52,.72,-.45)),0.,1.);
    vec3 cream=mix(vec3(.94,.72,.57),vec3(1.,.98,.91),h+.32);
    if(skin){
      col=mix(vec3(.46,.19,.075),vec3(1.,.72,.35),h+.16*grain);
      col=mix(col,cream,smoothstep(-.31,-.07,meat.z+.13*h)*smoothstep(-.3,.25,p.y-p.x));
    }else{
      vec2 q=p+vec2(.12*(h-.5),.09*(fbm(8.*p+7.)-.5));
      float rim=length((p-vec2(.052,-.068))*vec2(2.23,1.99))+.13*(h-.5);
      float fat=smoothstep(.91,1.01,rim);
      float seam=abs(q.x+.08+1.4*q.y*q.y-.32*q.y);
      float ridge=abs(fbm(q*vec2(9.,5.))-.51);
      float vein=(1.-smoothstep(.002,.035,ridge))*smoothstep(.39,.7,h);
      vein+=1.-smoothstep(.003,.024,seam);
      vein+=.68*(1.-smoothstep(.002,.015,abs(q.y-.24+.47*q.x)))*step(0.,q.x);
      col=mix(vec3(.39,.045,.089),vec3(.92,.31,.27),h+.13*grain+.11*step(.0,q.x));
      if(thin)col+=vec3(.115,.065,.044);
      col=mix(col,cream,clamp(fat+.73*vein+.35*smoothstep(.86,1.,grain),0.,1.));
      if(thin)col=mix(col,vec3(1.,.77,.56),.48*smoothstep(.88,1.,meat.z)+.16*(1.-abs(n.x)));
    }
    col*=.69+.34*light+.055*night+.06*(grain-.5);
    col+=.14*pow(max(0.,dot(n,vec3(.89,.37,-.26))),22.)*(.4+grain);
  }
  gl_FragColor=vec4(col,1.);
}`;
let passes,screen,vbo,quad,depth,debug,lost=false,frames=0;
function buffer(type,data){
  const b=gl.createBuffer();
  gl.bindBuffer(type,b);
  gl.bufferData(type,data,gl.STATIC_DRAW);
  return b;
}
function init(){
  debug=gl.getExtension('WEBGL_debug_renderer_info');
  gl.disable(gl.DITHER);
  gl.clearColor(0,0,0,0);
  vbo=buffer(gl.ARRAY_BUFFER,mesh.vertices);
  buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);
  quad=buffer(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]));
  gl.enableVertexAttribArray(0);
  depth=gl.createRenderbuffer();
  passes=[paint,clip+
    `varying vec2 part;
    varying float distanceZ;
    void main(){
      trim();
      float z=distanceZ*(255./32.);
      gl_FragColor=vec4(part,floor(z)/255.,fract(z));
    }`].map(f=>({...program(vertex,f),tex:gl.createTexture(),fb:gl.createFramebuffer()}));
  screen=program(`attribute vec2 position;
    varying vec2 uv;
    void main(){uv=.5+.5*position;gl_Position=vec4(position,0.,1.);}`,composite);
  w=h=0;
  resize();
}
function resize(){
  if(lost)return;
  const rect=canvas.getBoundingClientRect();
  dpr=min(3,devicePixelRatio,gl.getParameter(gl.MAX_TEXTURE_SIZE)/max(rect.width,rect.height));
  const width=max(1,Math.round(rect.width*dpr)),height=max(1,Math.round(rect.height*dpr));
  if(width===w&&height===h)return;
  canvas.width=w=width;canvas.height=h=height;
  gl.viewport(0,0,w,h);
  gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
  for(const {tex,fb} of passes){
    gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Incomplete framebuffer');
  }
  theme();
}
// Invert the projected ground axes for the soft contact shadow.
const floorMatrix=new Float32Array(9);
view=new Float32Array(3);
right=new Float32Array(3);
up=new Float32Array(3);
function ground(){
  const z=19+2.16*view[1],oy=h/2+scale*2.16*up[1]/z;
  const sx=4.45*scale/(z-view[0]),sz=2.93*scale/(z-view[2]);
  const a=sx*right[0],c=sz*right[2];
  const b=sx*(2.16*up[1]*view[0]/z-up[0]);
  const d=sz*(2.16*up[1]*view[2]/z-up[2]);
  const det=a*d-b*c,m=floorMatrix;
  m[0]=d*w/det;m[1]=-b*w/det;m[3]=c*h/det;m[4]=-a*h/det;
  m[6]=(-d*w/2-c*(h-oy))/det;m[7]=(b*w/2+a*(h-oy))/det;
  return m;
}
function draw(){
  if(lost||gl.isContextLost())return;
  const a=(yaw+43)*PI/180,e=.343;
  view[0]=sin(a)*cos(e);view[1]=sin(e);view[2]=cos(a)*cos(e);
  right[0]=cos(a);right[2]=-sin(a);
  up[0]=-sin(e)*sin(a);up[1]=cos(e);up[2]=-sin(e)*cos(a);
  scale=w*19/9.2;
  transforms();
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.enableVertexAttribArray(1);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,32,0);
  gl.vertexAttribPointer(1,3,gl.FLOAT,false,32,12);
  gl.vertexAttribPointer(2,2,gl.FLOAT,false,32,24);
  for(const u of passes){
    gl.bindFramebuffer(gl.FRAMEBUFFER,u.fb);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(u.p);
    gl.uniform3fv(u.right,right);
    gl.uniform3fv(u.up,up);
    gl.uniform3fv(u.view,view);
    gl.uniform2f(u.zoom,2*scale/w,2*scale/h);
    if(u.colors)gl.uniform3fv(u.colors,palette);
    if(u.night)gl.uniform1f(u.night,dark.matches?1:0);
    gl.uniform3f(u.sheet,0,0,total);
    gl.enable(gl.CULL_FACE);
    for(const {name,count,offset} of mesh.ranges){
      if(name==='sheet'){
        gl.disable(gl.CULL_FACE);
        const first=max(0,total-4),sink=total>=4?clamp((drop-.65)/.35):0;
        for(let i=first;i<=total;i++){
          const active=i===total;
          if(active&&!cut)break;
          if(i===first&&sink===1)continue;
          gl.uniform3f(u.sheet,i%101,1+i%6,i===first?1-sink:1);
          gl.uniform4f(u.motion,.205+start+(end-start)*cut,active?drop:1,-3*phase,
            .079*max(0,i-first-sink));
          gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset);
        }
        continue;
      }
      gl.uniformMatrix4fv(u.model,false,matrices[name]);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset);
    }
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(screen.p);
  gl.bindBuffer(gl.ARRAY_BUFFER,quad);
  gl.disableVertexAttribArray(1);
  gl.disableVertexAttribArray(2);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  for(let i=0;i<2;i++){
    const tex=passes[i].tex;
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,tex);
  }
  gl.uniform1i(screen.paint,0);
  gl.uniform1i(screen.labels,1);
  const width=max(1,Math.round(.8*dpr));
  gl.uniform2f(screen.stepUV,width/w,width/h);
  gl.uniform3fv(screen.ink,ink);
  gl.uniform3fv(screen.paper,bg);
  gl.uniformMatrix3fv(screen.floorMap,false,ground());
  gl.drawArrays(gl.TRIANGLES,0,3);
  frames++;
}
const AUTO=1.05;
let visible=true,raf=0,last=0,flip=null,tap=null;
function stop(){cancelAnimationFrame(raf);raf=last=0}
function wake(){
  if(!visible||lost||raf)return;
  if(reduced.matches&&!flip)return;
  if(!last)last=performance.now();
  raf=requestAnimationFrame(tick);
}
function toggle(){
  target=target===180?0:180;
  if(reduced.matches){yaw=target;flip=null;draw()}
  else {flip={time:performance.now(),from:yaw};wake()}
}
function tick(now){
  raf=0;
  const dt=max(0,min(.08,(now-last)/1000));last=now;
  if(flip){
    const t=max(0,min(1,(now-flip.time)/750));
    yaw=flip.from+(target-flip.from)*(.5-.5*cos(PI*t));
    if(t===1){yaw=target;flip=null}
  }
  if(!reduced.matches){
    advance(dt*AUTO);
    if(falling){
      drop=clamp(drop+dt/.45);
      if(drop===1){total++;baseline=total-Math.floor(phase/tau-.72);cut=drop=0;falling=false}
    }
  }
  draw();
  if(flip||(!reduced.matches&&visible))wake();
  else last=0;
}
canvas.onpointerdown=e=>{
  if(tap||e.button!==0)return;
  tap={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(!tap||tap.id!==e.pointerId)return;
  if(hypot(e.clientX-tap.x,e.clientY-tap.y)>=8)tap.moved=true;
};
canvas.onpointerup=e=>{
  if(!tap||e.pointerId!==tap.id)return;
  const moved=tap.moved||hypot(e.clientX-tap.x,e.clientY-tap.y)>=8;
  tap=null;
  if(!moved)toggle();
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(tap?.id===e.pointerId)tap=null;
};
function getRendererInfo(){
  const get=k=>k&&!lost?gl.getParameter(k):null;
  return {version:get(gl.VERSION),vendor:get(gl.VENDOR),renderer:get(gl.RENDERER),
    unmaskedVendor:get(debug?.UNMASKED_VENDOR_WEBGL),unmaskedRenderer:get(debug?.UNMASKED_RENDERER_WEBGL),
    dpr,width:w,height:h,drawCalls:2*mesh.ranges.length+1,triangles:2*mesh.indices.length/3+1};
}
window.__slicerWebGLHam=window.__slicerWebGL={
  getYawDeg:()=>yaw,getTargetYawDeg:()=>target,getPhase:()=>phase,getFlywheelAngle:()=>phase,
  setYawDeg(v){if(Number.isFinite(v)){yaw=target=v;flip=null;draw()}},
  setPhase(v){if(Number.isFinite(v)){falling=false;
    total=max(0,baseline+Math.floor(v/tau-.72));
    phase=v;sync(v);draw()}},
  getSliceState:()=>({cutU:cut,dropT:drop,landedCount:min(4,total)}),
  setSliceState({cutU=0,dropT=0,landedCount=min(total,4)}={}){
    falling=false;total=clamp(landedCount/4)*4|0;
    baseline=total-Math.floor(phase/tau-.72);
    drop=clamp(dropT);cut=drop?1:clamp(cutU);draw();
  },
  flip:toggle,renderOnce:draw,getRendererInfo,isRunning:()=>!!raf,getFrameCount:()=>frames
};
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();lost=true;stop();tap=null;
});
canvas.addEventListener('webglcontextrestored',()=>{
  lost=false;init();wake();
});
new IntersectionObserver(([entry])=>{
  const previous=visible;
  visible=entry.isIntersecting;
  if(!visible)stop();
  else if(!previous)wake();
}).observe(canvas);
function listen(query,fn){
  if(query.addEventListener)query.addEventListener('change',fn);
  else query.addListener(fn);
}
listen(reduced,()=>{
  stop();yaw=target;flip=null;draw();wake();
});
listen(dark,theme);
new MutationObserver(theme).observe(document.documentElement,{
  attributes:true,attributeFilter:['class','style','data-theme']
});
window.addEventListener('resize',resize);
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);
init();
wake();
})();
