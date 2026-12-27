// Sagittal joint coordinates in cm. Each profile is a stack of faceted sections.
window.RUNNER_MODEL = (paper, {phase,time,effort,rest,beta,feet,recovery,air=0,bend:compression=0,idle=0,seat=0,typing=0,stretch=0}) => {
  const {line,P}=paper, {sin,cos,PI,hypot}=Math, tau=2*PI;
  const move=(p,x,z,y=0)=>[p[0]+x,p[1]+y,p[2]+z];
  const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const run=1-rest, breath=sin(time*4)*rest*(.35+.65*Math.exp(-recovery/45));
  const rad=PI/180, jog=.99/3.15;
  const pose=(a,b,c)=>effort<jog?a+(b-a)*effort/jog:b+(c-b)*(effort-jog)/(1-jog);
  const drive=run*Math.max(...feet.map(f=>f.power))*(1-air);
  const cycle=cos(2*tau*(phase-beta/2));
  const lean=rad*(3+drive*(pose(3,8.5,18)-3+cycle)+14*compression+9*air)*run+.91*rest-.043*breath+.16*seat+.32*sin(PI*seat)-.11*stretch;
  const bob=drive*pose(2,-4.5,-6)*cycle;
  const hip=[-34*seat-11*rest-8*compression,0,90-39*seat-drive*pose(0,5,4)-8*rest+bob
    -19*compression-6*air+.7*idle*sin(time*2.6)];
  const spine=(d,x=0)=>move(hip,d*sin(lean)+x*cos(lean),d*cos(lean)-x*sin(lean));
  const twist=drive*cos(tau*(phase+.09))*(2+4*effort);
  const {poly}=paper, ink=.72;
  const outline=q=>line([...q,q[0]],P.ink,ink);
  // Extend the paper bands into the neutral ink tints for recessed folds.
  const dark=parseInt(P.ink.slice(1,3),16)>parseInt(P.sh[4].slice(1,3),16);
  const tones=dark?[P.mid,P.lo,P.sh[4],P.sh[2],P.sh[0]]:
    [P.mid,P.lo,P.sh[0],P.sh[2],P.sh[4]];
  const fold=q=>line(q,P.mid,.28);
  // One uninterrupted lit plane and a folded shadow side. Only the
  // broadest sections carry a ridge, independent of the contour vertices.
  function form(a,b,sections,sign=-1){
    const dx=b[0]-a[0], dz=b[2]-a[2], l=hypot(dx,dz)||1;
    const rows=sections.map(([t,r,w=r,offset=0])=>{
      const center=mix(a,b,t);
      const point=(x,y=0)=>move(center,(x*sign+offset)*dz/l,-(x*sign+offset)*dx/l,y);
      return [point(r),point(.14*r,-w*.55),point(-r)];
    });
    const lit=rows.map(r=>r[0]), shade=rows.map(r=>r[2]);
    const rim=lit.concat(shade.slice().reverse());
    const end=rows.length-1, k=Math.min(2,end-1);
    poly(rim,tones[4],0);
    if(k>0){
      const apex=rows[k][1];
      const base=mix(lit[end],shade[end],.64);
      poly([...shade.slice(0,k+1),apex],tones[1],0);
      poly([apex,...shade.slice(k),base],tones[1],0);
      poly([apex,shade[k],shade[k+1]],tones[2],0);
      poly([lit[0],shade[0],apex],tones[3],0);
      poly([apex,lit[k],...lit.slice(k+1),base],tones[3],0);
      poly([apex,lit[k],lit[k+1]],tones[4],0);
      if(sign>0 && end>2){
        poly([apex,lit[1],lit[0]],tones[2],0);
        fold([lit[1],apex,shade[1]]);
      }
      fold([shade[0],apex,base]);
      fold([shade[k],apex,lit[k+1]]);
    }else poly([shade[0],shade[end],lit[end]],tones[1],0);
    outline(rim);
  }
  function detail(point){
    return (coords,tone,width=0)=>{
      const q=coords.map(v=>point(...v));
      if(tone==null)line(q,width>.4?P.ink:P.mid,width||.32);
      else poly(q,tones[tone],width);
    };
  }
  function side(s){
    const {p,x,z,u,power,beta:contact=beta}=feet[+(s<0)];
    const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    const heel=pose(15,6,0), toe=pose(30,40,52);
    const stance=heel*(1-ease(p/contact/.23))-toe*ease((p/contact-.58)/.42);
    const swing=-toe+(heel+toe)*ease((u-.17)/.7)-12*sin(PI*u);
    const angle=rad*(power*(u?swing:stance)*(1-air)-(s>0?9:43)*air);
    const shoe=(x,z)=>[x*cos(angle)-z*sin(angle),x*sin(angle)+z*cos(angle)];
    // Roll around the contacting end of the sole.
    const pivot=angle>0?-6:17;
    const [ox,oz]=shoe(pivot,-8);
    const ankle=[x*(1-air)+s*34*air+pivot-ox,s*(9+6*rest),
      z*(1-air)+(s>0?35:23)*air-oz];
    const foot=(x,z)=>move(ankle,...shoe(x,z));
    const h=move(hip,s*twist,0,s*9);
    const dx=ankle[0]-h[0], dz=ankle[2]-h[2], d=hypot(dx,dz)||1;
    // Soft extension limit keeps the knee forward even at extreme reach.
    const reach=Math.min(d,86*.99);
    const bend=Math.sqrt(43**2-reach**2/4)/d;
    const knee=move(mix(h,ankle,.5),-dz*bend,dx*bend);
    const shoulder=move(spine(53),-s*twist,1.4*breath,s*18);
    const pump=-cos(tau*(p+(.25-contact/2)));
    const arm=stretch*(2.85+s*.18+.08*sin(time*2))+rad*(-5+drive*(pose(19,32,55)*pump-7*effort)-s*39*air-33*compression);
    const flex=rad*(18+drive*(pose(32,90,94)-18+pump*pose(6,5,17))+70*air+25*compression);
    let elbow=mix(move(shoulder,31*sin(arm),-31*cos(arm)),move(mix(shoulder,knee,.5),-7+3*s,3,s*6),rest);
    const key=s*sin(time*16)*typing;
    elbow=mix(elbow,move(shoulder,9+s*3,-29+key,s*-5),seat);
    let wrist=mix(move(elbow,29*sin(arm+flex),-29*cos(arm+flex)),move(knee,3,6,s*3),rest);
    wrist=mix(wrist,move(elbow,28+s*2,4+key*2,-s*4),seat);
    function leg(){
      form(knee,ankle,[[-.08,3],[.08,5.3],[.32,6.3,6,1],[.76,3.6],[1.04,3.1]]);
      form(h,knee,[[-.19,5],[.04,10.7],[.38,9.7,10,-.7],[.87,5.9],[1.04,4.6],[1.1,2]]);
      const patella=move(mix(h,knee,.87),(h[2]-knee[2])*.135,(knee[0]-h[0])*.135);
      const cap=[patella,move(knee,0,0,-4),mix(h,knee,1.095)];
      poly(cap,tones[2],0);
      fold(cap);
      const shoePanel=detail(foot);
      shoePanel([[-7,-6],[-7.3,-1],[-5,2],[-3,1],[2,2],[9,-2],[17,-3],[19,-5],[16,-7],[1,-8]],4,ink);
      shoePanel([[-7,-6],[-5,2],[1,-5],[7,-2],[4,-7]],2);
      shoePanel([[-7,-6],[-5,2],[1,-5]],1);
      shoePanel([[-5,2],[1,-5],[7,-2],[2,2]]);
      shoePanel([[2,2],[6,-2],[12,-3]]);
      for(let i=0;i<4;i++)shoePanel([[3+i*1.6,1-i],[2+i*1.6,-.6-i]],null,.46);
      shoePanel([[-7,-5.7],[4,-6],[14,-6],[19,-4.5],[18,-6.3],[13,-7.8],[1,-7.4],[-6,-8],[-7,-7]],3,.5);
    }
    function arms(){
      form(shoulder,elbow,[[-.23,2],[-.1,6.1],[.16,7.2],[.55,5.5],[.96,4],[1.1,2.4]]);
      form(elbow,wrist,[[-.11,2],[.09,4.6],[.31,4.7],[.9,2.65],[1.06,2.6]]);
      // Bend the fingers around the kneecap as the palm opens.
      const palm=detail((x,z)=>mix(move(wrist,x,z),move(wrist,z-.23*x,-x),rest));
      const tip=10+5*rest;
      palm([[-1,2],[4,4.6],[8,3.8],[tip-1,1.8],[tip,.5],[tip-.6,-2],[6,-4],[2,-3],[-1,-2]],3,ink);
      palm([[-1,-2],[4,1],[6,-4],[2,-3]],1);
      palm([[4,1],[tip-1,1.8],[tip-.6,-2],[6,-4]],2);
      for(let i=0;i<3;i++){
        const z=1.6-i*1.55;
        palm([[5,z-.5],[tip-2,z],[tip-.8,z-.3]],null,.43);
      }
      palm([[1,2],[4,4],[7,2.7],[6,1],[4,1.6],[3,0]],4,.5);
    }
    return {leg,arms};
  }
  const far=side(1), near=side(-1);
  far.arms(); far.leg();
  form(spine(-10),spine(10),[[0,5,9],[.42,10,12],[1,10,13]],1);
  near.leg();
  form(spine(51),spine(71,3),[[0,7],[1,5.5]],1);
  form(spine(4),spine(59),[[-.06,11,14],[.3,9.5,14],[.7,14*(1+.05*breath),18],[.9,12,17],[1.04,6,9]],1);
  const head=move(spine(74,5+breath),0,-.35*bob), tilt=lean*.38+rest*.96;
  const face=(x,z)=>move(head,x*cos(tilt)+z*sin(tilt),z*cos(tilt)-x*sin(tilt));
  const draw=detail(face);
  draw([[-8,4],[-3,10],[6,9],[9,6],[10,2],[9,1],[11.5,-3],[9.6,-3.6],[9,-5],[9.4,-6],[8.6,-7],[8,-10],[5,-10],[-1,-7],[-7,-2]],4,ink);
  draw([[-7,1],[1,4],[6,-9.6],[-1,-7],[-7,-2]],2);
  draw([[1,4],[7,1],[3,-3]],3);
  draw([[-1,-7],[0,-3],[6,-9.6]],1);
  draw([[1,4],[6,-9.6],[-1,-7],[0,-3]]);
  draw([[5,1.6],[8.9,2],[7,.6]],0,.52);
  draw([[7,.8],[7,.1]],null,.8);
  draw([[7,-5.3],[9,-5]],null,.54);
  draw([[-7,-6],[-11,3],[-9,9],[-4,12],[4,12.5],[9,11],[10,8],[5,7],[2,4],[1,0],[-2,1],[-4,-3]],2,ink);
  draw([[-11,3],[-3,6],[5,7],[1,0],[-2,1],[-7,-6]],1);
  draw([[-11,3],[-6,2],[-7,-6]],0);
  draw([[-3,6],[4,12.5],[10,8]],3);
  draw([[-9,9],[4,12.5],[-3,6]],4);
  draw([[-7,-6],[-6,2],[-11,3],[-3,6],[-9,9],[5,7],[4,12.5],[10,8],[-3,6],[-6,2],[1,0]]);
  draw([[1,-2],[0,1],[-2,1.5],[-3,0],[-2,-3],[0,-4]],3,.46);
  draw([[-2,-1],[-1,0],[0,-1],[-.8,-2]]);
  near.arms();
};

// Side elevation with a three-quarter view of the bezel. Origin at standing feet.
window.HOBBY_DESK = ({poly,line,P},time,typing)=>{
  const white=P.ink==="#26262a"?P.sh[4]:P.sh[0];
  const points=q=>q.map(([x,z])=>[x,0,z]);
  const face=(q,c=white,w=.86)=>poly(points(q),c,w);
  const mark=(q,c=P.ink,w=.8)=>line(points(q),c,w);
  for(const x of [-49,-22,27,135])
    face([[x,0],[x+5,0],[x+7,x<0?40:71],[x+1,x<0?40:71]],P.lo);
  face([[-56,39],[-13,39],[-13,45],[-56,45]],P.lo);
  face([[-56,45],[-46,49],[-6,49],[-13,45]]);
  face([[12,67],[143,67],[143,73],[12,73]],P.lo);
  face([[12,73],[25,79],[153,79],[143,73]]);
  face([[12,74],[44,74],[52,81],[20,79]],P.faint);
  for(let i=18;i<44;i+=5)mark([[i,75],[i+3,79]]);
  face([[62,79],[115,79],[111,87],[67,88]],P.lo);
  face([[45,145],[70,153],[139,145],[101,137]]);
  face([[101,137],[139,145],[136,98],[102,83]],P.lo);
  face([[105,133],[137,143],[134,101],[120,109]],P.mid,0);
  for(let i=109;i<=127;i+=5)mark([[i,121],[i,132]]);
  face([[45,145],[101,137],[102,83],[45,86]]);
  face([[50,138],[95,132],[95,96],[50,99]],P.mid);
  face([[54,133],[70,133],[90,129],[92,116],[90,101],[55,103],[52,116]],P.ink);
  for(let i=0;i<3;i++){
    const x=i===1?64:58;
    mark([[x,125-i*6],[x+9+(typing?Math.floor(time*7+i*3)%11:4),124-i*6]],white,1.8);
  }
  if(time%1<.58)mark([[58,107],[64,107]],P.accent,2.6);
  mark([[86,90],[92,90]],P.ink,2.4);
};
