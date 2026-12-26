// Alternate Volano study. Keep the engraved Anatomy drawing as the default.
window.SLICER_MODEL = null;
window.VOLANO = (R,canvas)=>{
  const view=R.create(canvas,{az:-58,el:25}),c=view.ctx;
  const {sin,cos,PI}=Math, tau=2*PI;
  const loop=(fn,n=64)=>Array.from({length:n},(_,i)=>fn(i*tau/n,i));
  return degrees=>{
    if(Math.round(view.W)!==canvas.clientWidth || Math.round(view.H)!==canvas.clientHeight)view.resize();
    const {W,H,dpr}=view;
    view.scale=Math.min(W/215,H/182);
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);
    const {poly,line,P}=R.assembly(view,[W*.49,H*.72]);
    const [shade,,face,light,top]=P.sh, ink=P.ink;
    const a=degrees*PI/180, slide=-19+16*cos(a);
    function plate(x,y,z,w,d,h,r=2){
      const rim=height=>loop((t,i)=>{
        const u=Math.floor(i/6),v=u*PI/2+i%6*PI/10;
        return [x+(u===0||u===3?1:-1)*(w/2-r)+r*cos(v),
          y+(u<2?1:-1)*(d/2-r)+r*sin(v),height];
      },24);
      const low=rim(z),high=rim(z+h);
      poly(low,shade,.8);
      poly([...low.slice(12),low[0],...low.slice(1,7),...high.slice(0,7).reverse(),...high.slice(12).reverse()],shade,.7);
      poly(high,top,.8);
    }
    function rod(p,q,w=2,color=light){
      line([p,q],ink,w*view.scale+1.4);line([p,q],color,w*view.scale);
    }
    function disc(x,y,z,r,d=0,color=face){
      const ring=b=>loop(t=>[x+r*cos(t),b,z+r*sin(t)]);
      if(d){
        const back=ring(y+d),front=ring(y), wall=color==="#ce9386"?"#b87569":shade;
        poly(back,color,.9);
        // Join the two tangencies of the projected cylinder.
        const side=ring=>ring.slice(55).concat(ring.slice(0,24));
        poly([...side(back),...side(front).reverse()],wall,.6);
      }
      poly(ring(y),color,.85);
    }
    for(const x of [-47,47])for(const y of [26,-26]){
      plate(x,y,0,11,11,2,5);rod([x,y,3],[x,y,17],6);
    }
    plate(0,0,13,116,71,5,8);
    plate(0,0,18,112,68,17,7);
    plate(0,0,35,117,72,5,7);
    plate(0,0,40,113,68,1,6);
    for(const x of [-48,-8]){
      disc(x,-38,26,6,5);disc(x,-41,26,4,3,top);
      line([[x,-41,26],[x+2,-41,28]],ink,.8);
    }
    // Blade standard, bevel, rotating fasteners and a raised crescent guard.
    plate(15,24,41,27,17,33,5);
    disc(14,15,84,38,10);disc(14,14,84,35,1,top);
    disc(14,13,84,32,1,light);
    const polar=(t,r,y=12)=>[14+r*cos(t),y,84+r*sin(t)];
    for(let i=0;i<6;i++){
      const t=i*tau/6-3*a;
      disc(...polar(t,12),1.2,0,P.mid);
      line([polar(t,24),polar(t+.08,31)],P.lo,.65);
    }
    const arc=r=>loop((_,i)=>polar(-1.3+3.75*i/63,r,10));
    poly([...arc(38),...arc(34).reverse()],face);
    disc(14,9,84,9,4);disc(14,6,84,4,3,top);
    for(const y of [-23,8])rod([-53,y,46],[42,y,46],3);
    plate(slide,-7,47,51,39,4,2);
    // Cured joint and toothed press
    disc(slide,-16,66,15,24,"#ce9386");
    disc(slide,-16.2,66,13,0,"#b87569");
    disc(slide-4,-17,69,3,0,"#ecd5bd");
    for(let i=0;i<4;i++)line(loop((t,j)=>[slide-8+j, -17,59+i*4+sin(t)],17),"#edb6aa",.7);
    for(const x of [slide-19,slide+19])rod([x,-21,51],[x,-21,88]);
    plate(slide,-12,82,43,20,3);
    for(let i=-16;i<=16;i+=4)rod([slide+i,-20,82],[slide+i,-20,79],1);
    rod([slide,-12,86],[slide,-12,94],4);
    plate(slide,-12,93,19,7,3,3);
    plate(42,1,44,31,34,2);
    const slice=(x,z,b)=>poly(loop(t=>[x+12*cos(t)*cos(b),9*sin(t),z+12*cos(t)*sin(b)+.7*sin(3*t)]),"#e6a093",.65);
    for(let i=0;i<4;i++)slice(42+sin(i)*2,47+i,0);
    const p=((degrees/360%1)+1)%1;
    if(p<.55){const u=p/.55;slice(23+19*u,74-23*u*u,(1-u)*1.3);}
    // Eccentric drive and connecting rod
    disc(5,-41,29,11,6);
    for(let i=0;i<16;i++){
      const t=i*tau/16-a;
      rod([5+10*cos(t),-41,29+10*sin(t)],[5+12*cos(t),-41,29+12*sin(t)],1.5);
    }
    const pin=[5+8*cos(a),-43,29-8*sin(a)];
    rod(pin,[slide,-43,49],2);rod([slide,-43,49],[slide,-24,49]);
    disc(...pin,2);
    // Open cast wheel with four lobes, bright inner lip and turned crank.
    const wheel=(t,r,y=-51)=>[41+r*cos(t),y,41+r*sin(t)];
    const rim=(r,y)=>loop(t=>wheel(t,r,y),96);
    function band(outer,inner,color){
      poly([...outer,outer[0],inner[0],...inner.reverse()],color,.9);
    }
    band(rim(36,-44),rim(29,-44),shade);
    for(let i=0;i<4;i++){
      const t=a+i*PI/2;
      const petal=(radius,width)=>loop(u=>wheel(t+width*sin(u),18+radius*cos(u)));
      band(petal(13,.73),petal(9,.48),light);
      poly([wheel(t-.17,26),wheel(t+.17,26),wheel(t+.1,32),wheel(t-.1,32)],face,.6);
    }
    band(rim(36,-51),rim(29,-51),top);
    line(rim(34,-51),P.mid,.7);
    for(let i=0;i<36;i++)line([wheel(a+i*tau/36,31),wheel(a+i*tau/36,32)],P.mid,.8);
    disc(41,-53,41,7,6);disc(41,-55,41,4,2,top);
    rod(wheel(a,32),wheel(a,32,-66),3);
    rod(wheel(a,32,-60),wheel(a,32,-70),5,shade);
    disc(...wheel(a,32,-71),2.6);
  };
};
