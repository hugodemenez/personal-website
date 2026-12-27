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
  const red=token('red'), white=rgb(0xffffff);
  const mid=token('mid');
  palette=[
    [token('shade-0'),token('face')],
    [token('lo'),dark.matches?mid:white],
    [rgb(0x751d25),red],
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
  // Cured joint with rind, marbling and a cut face
  const meat=[x,2.29,-.116];
  rod(meat,[x,2.29,-1.52],.57,5,48,.46);
  arc(meat,X,Y,.545,.052,.026,6);
  for(let i=-2;i<=2;i++){
    const y=i*.165,a=sqrt(.49**2-y*y);
    for(let j=0;j<8;j++){
      const point=k=>[x+a*(k/4-1),2.29+y+.035*sin(k+i),-.099];
      rod(point(j),point(j+1),.012,6,5);
    }
  }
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
  // A slice folds away from the knife and settles on the shelf.
  for(let i=0;i<4;i++){
    group=i===3?"slice":"fixed";
    const k=i===3?0:1;
    const c=[.02+.091*i-.44*(1-k),1.112+i*.033+1.14*(1-k*k),.86*k+.046*i];
    const axis=[0,sin(k*PI/2),cos(k*PI/2)];
    cyl(c,axis,.497,.031,5,48);
    arc(c,X,cross(axis,X),.487,.038,.032,6,0,tau,48);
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
function pose(from=[0,0,0],to=from,angle=0,xAxis=false){
  const c=cos(angle),s=sin(angle);
  const a=xAxis?X:[c,s,0], b=xAxis?[0,c,s]:[-s,c,0], d=xAxis?[0,-s,c]:Z;
  const offset=to.map((v,i)=>v-a[i]*from[0]-b[i]*from[1]-d[i]*from[2]);
  return [...a,0,...b,0,...d,0,...offset,1];
}
function transforms(){
  const p=phase,pin=[1.49+.58*cos(p),1.03+.58*sin(p),-1.88];
  const angle=y=>Math.asin((y-1.4)/1.71);
  const x=y=>sqrt(1.71**2-(1.4-y)**2);
  const k=min(1,(((p/tau-.43)%1+1)%1)*2.6);
  return {
    fixed:pose(),knife:pose([-1.42,2.62,0],undefined,-3*p),
    wheel:pose([3.04,1.56,-.44],undefined,p,true),
    gear:pose([1.49,1.03,0],undefined,p),
    link:pose([2.07,1.03,-1.88],pin,angle(pin[1])-angle(1.03)),
    slide:pose(undefined,[pin[0]-x(pin[1])-2.07+x(1.03),0,0]),
    slice:pose([-.147,2.351,.138],[.293-.44*(1-k),1.211+1.14*(1-k*k),.86*k+.138],-k*PI/2,true)
  };
}
const vertex=`
attribute vec3 position,normal;
attribute vec2 tag;
uniform mat4 model;
uniform vec3 right,up,view;
uniform vec2 zoom;
uniform vec3 colors[16];
varying vec3 shade;
varying vec2 part;
varying float distanceZ;
void main(){
  vec3 q=(model*vec4(position,1.)).xyz-vec3(0.,2.16,0.);
  distanceZ=19.-dot(view,q);
  gl_Position=vec4(zoom*vec2(dot(right,q),dot(up,q)),(distanceZ-19.)*2.5,distanceZ);
  part=vec2(mod(tag.y,256.),floor(tag.y/256.))/255.;
  vec3 n=mat3(model)*normal;
  float f=dot(n,view),u=dot(n,up);
  float light=max(0.,.79*u-.42*dot(n,right)+.44*f);
  float t=tag.x==1.? .13+.62*light+.24*cos(12.*u+3.*f):.13+.85*light;
  int i=int(tag.x)*2;
  shade=mix(colors[i],colors[i+1],clamp(t,0.,1.));
  if(tag.x==1.||tag.x==2.)shade=mix(shade,vec3(1.),.36*pow(light,32.));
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
  passes=[`varying vec3 shade;
    void main(){gl_FragColor=vec4(shade,1.);}`,
    `varying vec2 part;
    varying float distanceZ;
    void main(){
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
function ground(){
  const o=project([0,0,0]);
  const [a,b]=mul(sub(project(X),o),4.45),[c,d]=mul(sub(project(Z),o),2.93);
  const det=a*d-b*c;
  return mul([d*w,-b*w,0,c*h,-a*h,0,-d*o[0]-c*(h-o[1]),b*o[0]+a*(h-o[1]),0],1/det);
}
function draw(){
  if(lost||gl.isContextLost())return;
  const a=(yaw+43)*PI/180,e=.343;
  view=[sin(a)*cos(e),sin(e),cos(a)*cos(e)];
  right=[cos(a),0,-sin(a)];up=cross(view,right);
  scale=w*19/9.2;
  const matrices=transforms();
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
    for(const {name,count,offset} of mesh.ranges){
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
  passes.forEach(({tex},i)=>{
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,tex);
  });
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
let visible=true,raf=0,last=0,flip=null,drag=null,speed=0;
function stop(){cancelAnimationFrame(raf);raf=last=0}
function wake(){
  if(visible&&!lost&&!raf){
    if(!last)last=performance.now();
    raf=requestAnimationFrame(tick);
  }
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
  if(!drag&&speed){
    phase+=dt*speed;
    speed*=Math.exp(-3.4*dt);
    if(Math.abs(speed)<.008)speed=0;
  }
  draw();
  if(flip||(!drag&&speed))wake();
  else last=0;
}
canvas.onpointerdown=e=>{
  if(drag||e.button!==0)return;
  speed=0;
  const rect=canvas.getBoundingClientRect(),c=project([3.04,1.56,-.44]);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,time:e.timeStamp,width:rect.width,
    cx:rect.left+c[0]*rect.width/w,cy:rect.top+c[1]*rect.height/h};
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
  if(!d.moved&&hypot(dx,dy)<8)return;
  if(!d.moved){
    d.moved=true;
    const r=hypot(d.x-d.cx,d.y-d.cy)/d.width;
    d.circular=r>.06&&r<.215&&Math.abs(view[0])>.32;
    d.horizontal=Math.abs(dx)>=Math.abs(dy);
  }
  if((d.horizontal||d.circular)&&e.cancelable)e.preventDefault();
  const x=d.x-d.cx,y=d.y-d.cy;
  const delta=d.circular?Math.sign(view[0])*Math.atan2(x*dy-y*dx,x*(x+dx)+y*(y+dy)):dx*10/d.width;
  phase+=delta;
  speed=max(-12,min(12,.5*speed+500*delta/max(8,e.timeStamp-d.time)));
  d.x=e.clientX;d.y=e.clientY;d.time=e.timeStamp;wake();
};
canvas.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.moved&&hypot(e.clientX-drag.x,e.clientY-drag.y)<8){
    toggle();
  }
  if(reduced.matches||e.timeStamp-drag.time>100)speed=0;
  drag=null;wake();
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(drag?.id===e.pointerId){drag=null;speed=0;wake()}
};
function getRendererInfo(){
  const get=k=>k&&!lost?gl.getParameter(k):null;
  return {version:get(gl.VERSION),vendor:get(gl.VENDOR),renderer:get(gl.RENDERER),
    unmaskedVendor:get(debug?.UNMASKED_VENDOR_WEBGL),unmaskedRenderer:get(debug?.UNMASKED_RENDERER_WEBGL),
    dpr,width:w,height:h,drawCalls:2*mesh.ranges.length+1,triangles:2*mesh.indices.length/3+1};
}
window.__slicerWebGL={
  getYawDeg:()=>yaw,getTargetYawDeg:()=>target,getPhase:()=>phase,getFlywheelAngle:()=>phase,
  setYawDeg(v){if(Number.isFinite(v)){yaw=target=v;flip=null;draw()}},
  setPhase(v){if(Number.isFinite(v)){phase=v;speed=0;draw()}},
  spin(v){if(Number.isFinite(v)){speed=reduced.matches?0:v;wake()}},
  flip:toggle,renderOnce:draw,getRendererInfo,isRunning:()=>!!raf,getFrameCount:()=>frames
};
canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();lost=true;stop();drag=null;speed=0;
});
canvas.addEventListener('webglcontextrestored',()=>{
  lost=false;init();if(flip)wake();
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
  stop();speed=0;yaw=target;flip=null;draw();
});
listen(dark,theme);
new MutationObserver(theme).observe(document.documentElement,{
  attributes:true,attributeFilter:['class','style','data-theme']
});
window.addEventListener('resize',resize);
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas);
init();
})();
