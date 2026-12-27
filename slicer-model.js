(() => {
const W = { crankC: [-6, 24], crank: 12, pivot: [-52, 6], arm: 27, lever: 64, rod: 46, ratio: 3 };
const rad = (d) => d * Math.PI / 180;
function linkage(deg) {
  const a = rad(-deg), [cx, cz] = W.crankC, pin = [cx + W.crank * Math.cos(a), cz + W.crank * Math.sin(a)], [ox, oz] = W.pivot;
  const err = (th) => Math.hypot(ox + W.arm * Math.sin(th) - pin[0], oz + W.arm * Math.cos(th) - pin[1]) - W.rod;
  let lo = -1.2, hi = 1.2;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (err(lo) < 0) === (err(m) < 0) ? (lo = m) : (hi = m); }
  const th = (lo + hi) / 2;
  return { pin, eye: [ox + W.arm * Math.sin(th), oz + W.arm * Math.cos(th)], top: [ox + W.lever * Math.sin(th), oz + W.lever * Math.cos(th)], slide: W.lever * Math.sin(th) };
}
const stage=document.getElementById("fw"), canvas=document.getElementById("slicer");
const ctx=canvas.getContext("2d"), light=matchMedia("(prefers-color-scheme:light)");
const still=matchMedia("(prefers-reduced-motion: reduce)"), IDLE=40, L0=linkage(0);
const {cos,sin,PI}=Math;
let scale, color;
function fit(){
  const b=stage.getBoundingClientRect();
  canvas.width=Math.round(b.width*devicePixelRatio);
  canvas.height=Math.round(b.height*devicePixelRatio);
  scale=canvas.width/1848;
  const css=getComputedStyle(stage);
  color=Object.fromEntries("paper face top shade-0 shade-1 shade-2 shade-3 hi mid lo faint lit lit-shade halo halo-opacity".split(" ").map(k=>[k,css.getPropertyValue("--anatomy-"+k).trim()]));
  draw();
}
// Project local paths before stroking to keep a uniform pen on inclined faces.
let matrix;
function plane(m,fn){
  const prev=matrix;
  matrix=prev.multiply(m);
  fn();
  matrix=prev;
}
const move=(x,y,fn)=>plane(new DOMMatrix().translate(x,y),fn);
const paths=new Map();
function paint(p,fill,edge){
  if(typeof p==="string"){
    if(!paths.has(p)) paths.set(p,new Path2D(p));
    p=paths.get(p);
  }
  const q=new Path2D();
  q.addPath(p,matrix);
  if(fill){ctx.fillStyle=fill;ctx.fill(q)}
  if(edge){ctx.strokeStyle=edge;ctx.stroke(q)}
  return q;
}
function oval(x,y,r,h,fill,edge,tilt=0){
  const p=new Path2D();
  p.ellipse(x,y,r,h,tilt,0,2*PI);
  return paint(p,fill,edge);
}
function line(x,y,u,v,c){
  const p=new Path2D();p.moveTo(x,y);p.lineTo(u,v);paint(p,null,c);
}
function draw(){
 if(!scale)return;
 ctx.setTransform(scale,0,0,canvas.height/1328,0,0);
 ctx.clearRect(0,0,1848,1328);
 ctx.lineWidth=.6*devicePixelRatio/scale;
 ctx.lineJoin=ctx.lineCap="round";
 matrix=new DOMMatrix();
 const {paper:P,face:F,top:T,hi:H,mid:M,lo:L,faint:B,lit:K,"lit-shade":R,"shade-0":D,"shade-1":E,"shade-2":G,"shade-3":S}=color;
 const a=rad(angle), l=linkage(angle), dx=(l.slide-L0.slide)*2.852, dy=dx*.64;
 const shape=(d,f=T,c=H)=>paint(d,f,c);
 const seam=(d,c=B)=>paint(d,null,c);
 const gradient=(x,y,u,v,...colors)=>{
   const g=ctx.createLinearGradient(x,y,u,v);
   colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
 };
 function plate(d,h,c=M,x=487,y=597,u=1353,v=750){
   move(0,h,()=>shape(d,D,c));
   const wall=new Path2D();
   wall.moveTo(x,y);wall.lineTo(u,v);wall.lineTo(u,v+h);wall.lineTo(x,y+h);wall.closePath();
   paint(wall,D);
   line(x,y,x,y+h,c);line(u,v,u,v+h,c);
   shape(d,T,c);
 }
 function knob(x,y,r,c=H){
   move(x,y,()=>plane(new DOMMatrix().scale(r/34),()=>{
     shape("M-12 -51L11 -60C52 -66 83 21 47 44L14 56Z",gradient(0,-50,42,44,T,T,G,D,D),c);
     oval(0,2,31,55,S,c,-.34);
     seam("M-8 -49C24 -52 55 31 22 51");
   }));
 }
 ctx.save();
 ctx.globalAlpha=+color["halo-opacity"];
 ctx.filter="blur("+9*devicePixelRatio+"px)";
 shape("M481 651Q480 590 562 590L970 500L1350 757V1050L980 1251L486 947Z",color.halo,null);
 ctx.restore();
 for(const [x,y] of [[555,938],[978,1209]])move(x,y,()=>{
   oval(0,11,42,21,G,L);oval(0,0,42,21,T,L);
   shape("M-24 -113H21Q18 -49 23 0C23 15 -23 15 -23 0Q-16 -57 -24 -113Z",gradient(-22,0,16,0,T,G,D),M);
 });
 const deck="M487 597Q486 584 508 575L837 445Q865 434 891 451L1339 730Q1370 750 1333 766L1003 895Q967 909 936 890L501 614Q487 605 487 597Z";
 move(0,192,()=>plate(deck,25,M));
 shape("M505 609L978 896L1040 879V1050L993 1072Q965 1083 945 1069L515 794Q505 788 505 774Z",gradient(940,0,1000,0,S,G,D),M);
 seam("M498 762V671Q498 656 511 666L947 929Q959 936 959 952V1040Q959 1057 946 1048L508 782Q498 775 498 762Z");
 plane(new DOMMatrix([1,.6,0,1.4,555,707]),()=>{
   const p=new Path2D();p.roundRect(0,0,87,23,10);paint(p,E,L);
   ctx.save();ctx.transform(1,.6,0,1.4,555,707);ctx.fillStyle=L;ctx.font="14px monospace";ctx.fillText("B E R K E L",9,16,66);ctx.restore();
 });
 plate(deck,25,M);
 seam(deck);
 seam("M533 590L857 463Q870 458 883 467L1308 741Q1316 748 1305 753L989 877Q977 883 964 877L532 601Q523 595 533 590Z");
 seam("M625 642C616 634 636 626 648 633L872 776C881 784 860 792 849 784Z",L);
 // Receiving tray and overlapping slices
 plate("M654 290Q654 284 666 279L861 203Q884 194 904 207L1080 319L837 412L660 299Z",10,H,654,290,1080,319);
 seam("M812 382L675 295Q669 291 678 287L870 211Q880 207 887 212L960 258");
 function slice(){
   shape("M0 -51C20 -56 32 -47 47 -46S66 -23 63 -6Q74 15 54 28C43 48 24 39 5 49S-26 46 -49 45Q-74 41 -65 22C-80 13 -58 2 -64 -10S-60 -25 -58 -36C-55 -51 -22 -43 -12 -48Z",light.matches?"#efaa9d":"#bf796c",M);
   seam("M-52 15C-38 -4 -28 6 -13 -10S23 -7 49 -20M-49 30Q-18 17 2 17T48 3M-35 -19Q-20 -32 23 -31");
 }
 for(let i=0;i<6;i++)move(855-i,283+i*12,()=>plane(new DOMMatrix().rotate(-i*6),slice));
 const phase=((angle-120)%360+360)%360/144;
 if(phase<1){
   const e=phase*(2-phase);
   ctx.globalAlpha=Math.min(1,phase*8,(1-phase)*6);
   move(874+2.886*(24-48*e),409+2.886*(10-28*e),()=>plane(new DOMMatrix().rotate(70*e),slice));
   ctx.globalAlpha=1;
 }
 shape("M882 274L895 269L944 299V485L932 490L882 459Z",S,M);
 shape("M882 274L895 269L944 299L932 305Z",T,L);
 line(934,306,934,487,B);
 // Blade casing, rotating disc and arbor
 shape("M1040 480L1198 570V632Q1178 652 1145 642L1040 573Z",D,M);
 shape("M958 128Q984 96 1062 81C1200 39 1343 335 1301 507Q1289 581 1240 601L1174 625Z",gradient(1170,114,1300,469,T,S,G,E,D,D),M);
 oval(1094,360,154,280,S,M,-.4);
 oval(1085,360,146,259,S,H,-.4);
 oval(1078,367,128,227,S,L,-.4);
 oval(1078,367,57,102,null,B,-.4);
 const blade=-a*W.ratio;
 const bx=136*cos(blade),by=.6*bx-190*sin(blade);
 line(1078-bx,367-by,1078+bx,367+by,B);
 shape("M902 236C921 81 1025 82 1122 181Q1200 261 1225 384L1206 382C1155 143 943 53 922 251Z",E);
 knob(1056,374,34);knob(1046,378,14,M);
 shape("M1029 88L1129 98V148Q1126 155 1094 165Q1079 171 1062 161L1029 141Z",gradient(1060,0,1100,0,S,D),M);
 shape("M1034 81L1066 69Q1085 63 1098 75L1126 93Q1133 99 1119 105L1091 116Q1077 122 1064 112L1031 92Q1025 86 1034 81Z",T,M);
 shape("M1088 60H1107V98Q1098 106 1088 98Z",E,M);
 oval(1098,65,16,8,G,L);oval(1098,53,16,8,T,L);
 knob(1024,126,17);
 shape("M729 461L743 427L1250 736Q1264 754 1229 781Z",T);
 oval(1236,756,16,24,D,M,.55);
 move(dx,dy,()=>{
   plate("M689 590L888 513Q905 507 920 516L1079 602Q1087 608 1073 613L863 696L685 608Z",16,H,685,608,1082,606);
   for(let i=0;i<4;i++)line(750+i*44,571-i*17,904+i*44,670-i*17,B);
   plate("M680 345L700 337Q706 335 714 340L872 439L843 451Z",22,H,680,345,872,439);
   shape("M692 376L712 389V598L692 586Z",gradient(692,0,712,0,T,E));
   const ham="M765 530L808 426Q821 383 881 361L914 348C1003 312 1063 424 1060 498Q1058 559 1000 583L948 603Q906 610 855 588L776 554Z";
   ctx.save();
   ctx.clip(shape(ham,light.matches?"#c97463":"#984938"));
   shape("M776 517L813 397L944 326L1071 373V619H853Q790 536 776 568Z",gradient(930,350,993,560,...(light.matches?["#dcada4","#cda197"]:["#673932","#59312b"])),null);
   ctx.lineWidth*=.72;
   for(let i=0;i<4;i++)move(i*13,i*18,()=>seam("M779 508Q811 523 829 512Q841 520 864 505L888 495Q910 486 918 468Q955 454 957 419L1001 402Q1007 354 967 338",light.matches?"#e8c9bf":"#361f1c"));
   shape("M768 498L820 350L941 332Q972 331 982 375L938 393Q942 423 906 443C897 465 859 478 827 505Q794 514 768 498Z",T,null);
   oval(985,455,63,118,null,L,-.4);
   ctx.restore();seam(ham,H);
   shape("M747 509Q783 477 805 530Q818 575 772 576Q735 565 747 509Z",gradient(760,518,803,557,T,G,D));
   oval(756,544,10,19,S,B,-.4);
   shape("M840 459H860V705L840 691Z",gradient(840,0,860,0,T,E));
   plate("M721 392Q721 388 727 386L820 349Q826 347 833 351L923 408Q931 414 919 418L829 452Q821 455 813 451L724 396Z",12,H,721,392,926,413);
   for(let i=0;i<7;i++)line(832+i*14.2,365+i*9,832+i*14.2,386+i*9,M);
   knob(747,413,12,M);
   shape("M714 420L745 407Q753 411 751 421L720 433Q713 432 714 420Z",G,M);
 });
 for(const x of [596,1025])oval(x,563+(x-596)*.64,19,10,G,M);
 plate("M559 516L578 508L1062 817L1043 826Z",17,H,559,516,1062,817);
 knob(505,734,25,M);
 for(let i=0;i<16;i++){
   const b=i*PI/8;
   line(504+20*cos(b),733+34*sin(b)+12*cos(b),504+25*cos(b),733+40*sin(b)+15*cos(b),L);
 }
 knob(486,737,16,K);
 // Spur gear and four-bar linkage
 const side=(x,y)=>new DOMMatrix([2.886,1.732,0,-4.04,x,y]);
 function gear(r,n){
   const p=new Path2D();
   for(let i=0;i<n*4;i++){
     const b=i*PI/(2*n),t=r*(i%4<2?1:.91);
     p.lineTo(t*cos(b),t*sin(b));
   }
   p.closePath();paint(p,P,M);oval(0,0,r*.6,r*.6,null,B);
 }
 plane(side(813,930),()=>oval(0,0,14.8,14.8,G,M));
 plane(side(801,937).rotate(-angle),()=>{gear(15,32);oval(12,0,2.4,2.4,T,H)});
 knob(663,934,17);
 function arm(u,v,w,r,t){
   const b=Math.atan2(v[1]-u[1],v[0]-u[0]),x=w*sin(b),y=-w*cos(b);
   const p=new Path2D();
   p.moveTo(u[0]+x,u[1]+y);p.lineTo(v[0]+x,v[1]+y);p.lineTo(v[0]-x,v[1]-y);p.lineTo(u[0]-x,u[1]-y);p.closePath();
   paint(p,P,H);oval(...u,r,r,P,H);oval(...v,t,t,P,H);
 }
 plane(side(813,1046),()=>arm(W.pivot,l.top,3.4,6,4.6));
 plane(side(806,1049),()=>arm(l.pin,l.eye,2.6,4.4,4.4));
 move(dx,dy-4.01*(l.top[1]-L0.top[1]),()=>{
   shape("M731 749L856 700Q866 700 867 719L741 771Q725 767 731 749Z",gradient(794,723,802,746,T,T,G,D));
   oval(736,760,6,11,S,M,-.34);
 });
 const front=(x,y)=>new DOMMatrix([-3.754,1.444,0,-4.04,x,y]);
 plane(front(1123,965).rotate(angle),()=>gear(10,20));
 plane(front(1174,996),()=>oval(0,0,56,56,F,K));
 const wheel=front(1188,1007);
 plane(wheel,()=>{
   oval(0,0,54,54,R,B);
   oval(0,0,52.4,52.4,null,B);
   oval(0,0,43,43,null,B);
   oval(-.4,-.4,40,40,F);
 });
 plane(wheel.rotate(angle),()=>{
   for(let i=0;i<4;i++)plane(new DOMMatrix().rotate(i*90),()=>{
     shape("M5.7 5.7C2 10 5 16 3.6 23C2 31 8 34 17 32Q32 29 30 14C29 3 24 2 15 4Q8 5 5.7 5.7Z",P);
     shape("M10 10Q11 9 18 8C25 7 26 11 26 17Q26 28 15 28Q7 28 8 21Z",F);
   });
 });
 const label="V. BERKEL'S PATENT · ROTTERDAM HOLLAND ·";
 for(let i=0;i<label.length;i++){
   const b=a+rad(-79)+i*.116;
   ctx.save();
   const m=wheel.rotate(b*180/PI).translate(48,0).rotate(90);
   ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);
   ctx.font="6.4px monospace";ctx.textAlign="center";ctx.fillStyle=M;
   ctx.fillText(label[i],0,0);ctx.restore();
 }
 knob(1189,1012,25);knob(1203,1019,13,M);
 move(171*(1-cos(a)),67*(cos(a)-1)-188*sin(a),()=>{
   shape("M1019 1094L1009 1085Q1005 1068 1022 1064L1038 1072Z",F,K);
   shape("M1034 1069Q1060 1071 1094 1103Q1108 1136 1075 1134Q1036 1118 1019 1094Q1014 1078 1034 1069Z",gradient(1058,1081,1039,1114,F,F,F,R,R),K);
 });
}
let angle = 0, speed = still.matches ? 0 : IDLE, frame = 0, last = 0, visible = false, drag = null, idleAt = 0;
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60; last = now;
  if (!drag) { const want = still.matches ? 0 : now > idleAt ? IDLE : 0; speed += (want - speed) * (1 - Math.exp(-dt / 0.9)); if (Math.abs(speed) < 0.05 && want === 0) speed = 0; angle += speed * dt; }
  draw();
  frame = visible && (drag || speed !== 0 || !still.matches) ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) run(); else if (frame) { cancelAnimationFrame(frame); frame = 0; } }, { rootMargin: "120px 0px" }).observe(stage);
const angleOf = (ev) => { const b = canvas.getBoundingClientRect(); return Math.atan2(ev.clientY - (b.top + b.height * .758), ev.clientX - (b.left + b.width * .643)) * 180 / Math.PI; };
stage.addEventListener("pointerdown", (ev) => { drag = { from: angleOf(ev), t: performance.now() }; stage.setPointerCapture(ev.pointerId); run(); });
stage.addEventListener("pointermove", (ev) => { if (!drag) return; const now = performance.now(), to = angleOf(ev); let d = to - drag.from; d = ((d + 540) % 360) - 180; angle += d; speed = d / Math.max((now - drag.t) / 1000, 1 / 120); drag = { from: to, t: now }; draw(); });
const release = () => { if (!drag) return; drag = null; speed = still.matches ? 0 : Math.max(-720, Math.min(720, speed)); idleAt = performance.now() + 2500; run(); };
still.addEventListener("change",()=>{speed=still.matches?0:IDLE;run();});
stage.addEventListener("pointerup", release); stage.addEventListener("pointercancel", release);
stage.addEventListener("keydown", (ev) => { const s = /Arrow(Right|Up)/.test(ev.key) ? 15 : /Arrow(Left|Down)/.test(ev.key) ? -15 : 0; if (!s) return; ev.preventDefault(); speed = 0; angle += s; idleAt = performance.now() + 3000; draw(); run(); });
new ResizeObserver(fit).observe(stage);
light.addEventListener("change",fit);
window.addEventListener("resize",fit);
fit();
})();
