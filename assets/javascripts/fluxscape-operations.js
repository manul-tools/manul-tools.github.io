/* Interactive geometry of a synthetic fluxscape, no solver or external dependency. */
(function () {
  'use strict';
  const model = (function makeModel(){
  // Synthetic 1 m x 1 m face; piecewise linear in x and constant in y.
  const X=[0,.18,.32,.43,.50,.57,.68,.82,1], F=[1.9,1.8,2.1,3.8,5,3.8,2.1,1.8,1.9];
  function q(x){
    x=Math.max(0,Math.min(1,x));
    let i=0;while(i<X.length-2 && x>X[i+1])i++;
    return F[i]+(F[i+1]-F[i])*(x-X[i])/(X[i+1]-X[i]);
  }
  function knots(a,b,level){
    const xs=[a,...X.filter(x=>x>a&&x<b),b],out=[a];
    for(let i=1;i<xs.length;i++){
      const l=xs[i-1],r=xs[i],u=q(l)-level,v=q(r)-level;
      if(Number.isFinite(level)&&u*v<0)out.push(l+(r-l)*(-u)/(v-u));
      out.push(r);
    }
    return out;
  }
  function integral(a=0,b=1){
    const xs=knots(a,b);let sum=0;
    for(let i=1;i<xs.length;i++)sum+=(xs[i]-xs[i-1])*(q(xs[i])+q(xs[i-1]))/2;
    return sum;
  }
  function compare(level){
    const xs=knots(0,1,level);let above=0,excess=0,deficit=0;
    for(let i=1;i<xs.length;i++){
      const a=xs[i-1],b=xs[i],d=(q(a)+q(b))/2-level;
      if(d>0){above+=b-a;excess+=(b-a)*d;}
      else deficit-=(b-a)*d;
    }
    return {above,excess,deficit};
  }
  function region(w){const a=(1-w)/2,b=(1+w)/2;return {a,b,area:w*w,Q:w*integral(a,b)};}
  return {X,F,q,knots,integral,compare,region};
})();
  if (typeof module !== 'undefined' && module.exports) { module.exports = model; return; }
  (function install(M){
  const NS="http://www.w3.org/2000/svg";
  const modes={
    scale:{title:"Scale",label:"Height scale s",min:.02,max:.12,step:.01,value:.06,unit:"m³/W",hint:"Stretch the height, not the physical field. V grows in proportion to s, while V / s stays constant."},
    split:{title:"Subdivision",label:"Division position x",min:.05,max:.95,step:.01,value:.5,unit:"m",hint:"A plane normal to the base splits the field into two non-overlapping regions. Their signed volumes add to the original."},
    reference:{title:"Reference & threshold",label:"Reference flux qᵣ",min:.5,max:5.5,step:.05,value:2.2,unit:"W/m²",hint:"The reference prism separates excess from deficit. The projected area above the reference and the net excess are different quantities."},
    region:{title:"Spatial query",label:"Square region width",min:.1,max:1,step:.01,value:.4,unit:"m",hint:"Intersect a prism over the selected square with the existing object. Its volume gives the heat flow in that region, without solving again."}
  };
  const total=M.integral();
  const colors={orange:"#C2410C",amber:"#E8A782",blue:"#477FA1",lightblue:"#B7D1E0",ink:"#4A3528",muted:"#8A837C",paper:"#F4F1EC",fur:"#CFC8BE"};
  const f=(v,d=3)=>Math.abs(v)<1e-10?(0).toFixed(d):v.toFixed(d);
  function node(tag,attrs={},parent){const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(parent)parent.append(e);return e;}
  function el(tag,attrs={},parent){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(parent)parent.append(e);return e;}
  function polygon(g,pts,fill,stroke=colors.ink,width=.7,extra={}){return el("polygon",{points:pts.map(p=>p.join(",")).join(" "),fill,stroke,"stroke-width":width,"stroke-linejoin":"round",...extra},g);}
  function line(g,a,b,extra={}){return el("line",{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:colors.ink,"stroke-width":1,...extra},g);}
  function label(g,p,t,extra={}){const e=el("text",{x:p[0],y:p[1],fill:colors.ink,"font-size":12,...extra},g);e.textContent=t;return e;}
  function clear(svg){while(svg.firstChild)svg.removeChild(svg.firstChild);}
  function initialize(fig){
    if(fig.dataset.ready)return;
    fig.dataset.ready="1";
    let mode="scale",values=Object.fromEntries(Object.entries(modes).map(([k,v])=>[k,v.value]));
    const host=fig.querySelector(".manul-op-host");if(!host)return;
    host.replaceChildren();
    const bar=node("div",{class:"manul-op-tabs","aria-label":"Geometric operation"},host),buttons={};
    for(const [k,m] of Object.entries(modes)){const b=node("button",{type:"button",class:"manul-arch-chip","aria-pressed":String(k===mode)},bar);b.textContent=m.title;buttons[k]=b;b.addEventListener("click",()=>{mode=k;sync();});}
    const controls=node("div",{class:"manul-op-controls"},host);
    const control=node("label",{},controls),controlLabel=node("span",{},control),slider=node("input",{type:"range"},control);
    const value=node("output",{class:"manul-op-value"},control);
    const reset=node("button",{type:"button",class:"manul-arch-chip"},controls);reset.textContent="Reset";reset.addEventListener("click",()=>{values[mode]=modes[mode].value;sync();});
    const body=node("div",{class:"manul-op-body"},host);
    const diagrams=node("div",{class:"manul-op-diagrams"},body);
    const axo=el("svg",{viewBox:"0 0 560 285",role:"img","aria-label":"Axonometric fluxscape on a square face"},diagrams);
    const section=el("svg",{viewBox:"0 0 560 188",role:"img","aria-label":"Section through the centre of the fluxscape"},diagrams);
    const side=node("div",{class:"manul-op-side"},body);
    const hint=node("p",{class:"manul-op-hint"},side);
    const rows=node("dl",{"aria-live":"polite","aria-atomic":"true"},side);
    const note=node("p",{class:"manul-op-note"},side);
    slider.addEventListener("input",()=>{values[mode]=Number(slider.value);render();});
    function sync(){
      const m=modes[mode];for(const k of Object.keys(buttons))buttons[k].setAttribute("aria-pressed",String(k===mode));
      controlLabel.textContent=m.label;slider.min=m.min;slider.max=m.max;slider.step=m.step;slider.value=values[mode];hint.textContent=m.hint;render();
    }
    function render(){
      const v=values[mode],s=mode==="scale"?v:.06,lev=mode==="reference"?v:NaN,R=mode==="region"?M.region(v):null;
      value.textContent=f(v,2)+" "+modes[mode].unit;
      function color(x,y){
        if(mode==="split")return x<v?colors.amber:colors.orange;
        if(mode==="region")return x>=R.a&&x<=R.b&&y>=R.a&&y<=R.b?colors.orange:colors.fur;
        if(mode==="reference")return M.q(x)>lev?colors.amber:colors.lightblue;
        return colors.amber;
      }
      const xx=[...new Set([...M.knots(0,1,lev),...(mode==="split"?[v]:[]),...(R?[R.a,R.b]:[])])].sort((a,b)=>a-b);
      const yy=R?[...new Set([0,R.a,R.b,1])].sort((a,b)=>a-b):[0,1];
      const P=(x,y,h=0)=>[108+385*x-70*y,185+26*x+63*y-220*h];
      const H=x=>s*M.q(x);
      clear(axo);clear(section);
      label(axo,[10,18],"AXONOMETRIC · 1 m × 1 m FACE",{"font-size":10,"letter-spacing":1,fill:colors.muted});
      polygon(axo,[P(0,0),P(1,0),P(1,1),P(0,1)],colors.paper,colors.ink);
      // Back-to-front strips of the lifted surface. Straight interpolation is the model, not smoothing.
      for(let j=0;j<yy.length-1;j++){
        const a=yy[j],b=yy[j+1];
        for(let i=0;i<xx.length-1;i++){
          const l=xx[i],r=xx[i+1],fill=color((l+r)/2,(a+b)/2);
          polygon(axo,[P(l,a,H(l)),P(r,a,H(r)),P(r,b,H(r)),P(l,b,H(l))],fill,colors.ink,.65);
        }
      }
      for(let i=0;i<xx.length-1;i++){
        const l=xx[i],r=xx[i+1],fill=color((l+r)/2,1);
        polygon(axo,[P(l,1),P(r,1),P(r,1,H(r)),P(l,1,H(l))],fill,colors.ink,.8,{"fill-opacity":.73});
      }
      polygon(axo,[P(1,0),P(1,1),P(1,1,H(1)),P(1,0,H(1))],color(1,.5),colors.ink,.8,{"fill-opacity":.66});
      if(mode==="split"){
        polygon(axo,[P(v,0),P(v,1),P(v,1,H(v)),P(v,0,H(v))],"none",colors.orange,1.8,{"stroke-dasharray":"5 3"});
        label(axo,P(v,1).map((a,i)=>a+(i?18:0)),"split",{fill:colors.orange,"text-anchor":"middle"});
      }
      if(mode==="reference"){
        const h=s*v,pts=[P(0,0,h),P(1,0,h),P(1,1,h),P(0,1,h)];
        polygon(axo,pts,"none",colors.muted,1.5,{"stroke-dasharray":"5 3"});
        label(axo,[500,35],"qᵣ plane",{fill:colors.muted,"text-anchor":"end"});
      }
      if(R){
        const {a,b}=R;
        polygon(axo,[P(a,a),P(b,a),P(b,b),P(a,b)],"none",colors.orange,1.5,{"stroke-dasharray":"5 3"});
        for(const [x,y] of [[a,a],[b,a],[b,b],[a,b]])line(axo,P(x,y),P(x,y,H(x)),{stroke:colors.orange,"stroke-dasharray":"4 3","stroke-width":1.3});
      }
      label(axo,[14,275],"base plane · evaluated boundary",{"font-size":11,fill:colors.muted});
      const x0=50,x1=532,y0=154,y1=25,maxH=.6;
      const C=(x,h)=>[x0+(x1-x0)*x,y0-(y0-y1)*h/maxH];
      label(section,[10,14],"CENTRE SECTION · HEIGHT h (m)",{"font-size":10,"letter-spacing":1,fill:colors.muted});
      for(let i=0;i<=3;i++){
        const h=i*.2;line(section,C(0,h),C(1,h),{stroke:"#E5DFD7","stroke-width":.8});label(section,[43,C(0,h)[1]+4],h.toFixed(1),{"text-anchor":"end",fill:colors.muted,"font-size":11});
      }
      for(let i=0;i<xx.length-1;i++){
        const a=xx[i],b=xx[i+1],mid=(a+b)/2;
        if(mode==="reference"){
          const r=s*v,loA=Math.min(H(a),r),loB=Math.min(H(b),r);
          polygon(section,[C(a,0),C(b,0),C(b,loB),C(a,loA)],colors.paper,"none");
          polygon(section,[C(a,loA),C(b,loB),C(b,Math.max(H(b),r)),C(a,Math.max(H(a),r))],M.q(mid)>v?colors.amber:colors.lightblue,"none");
        }else polygon(section,[C(a,0),C(b,0),C(b,H(b)),C(a,H(a))],color(mid,.5),"none");
      }
      el("polyline",{points:M.X.map(x=>C(x,H(x)).join(",")).join(" "),fill:"none",stroke:colors.ink,"stroke-width":2,"stroke-linejoin":"round"},section);
      if(mode==="reference")line(section,C(0,s*v),C(1,s*v),{stroke:colors.muted,"stroke-dasharray":"5 3","stroke-width":1.3});
      if(mode==="split"||R){for(const x of R?[R.a,R.b]:[v])line(section,C(x,0),C(x,H(x)),{stroke:colors.orange,"stroke-width":1.5,"stroke-dasharray":"4 3"});}
      line(section,C(0,0),C(1,0));for(const x of [0,.5,1])label(section,[C(x,0)[0],174],x.toFixed(1),{"text-anchor":"middle",fill:colors.muted,"font-size":11});
      label(section,[532,185],"x (m)",{"text-anchor":"end","font-size":10,fill:colors.muted});
      rows.replaceChildren();
      function row(name,n,unit,key=false){const r=node("div",{class:key?"key":""},rows);node("dt",{},r).textContent=name;node("dd",{},r).textContent=n;node("dd",{class:"u"},r).textContent=unit;}
      if(mode==="scale"){
        row("Scale s",f(s,2),"m³/W");row("Peak height",f(s*5),"m");row("Volume V",f(s*total),"m³");row("Q = V / s",f(total),"W",true);row("Mean flux",f(total),"W/m²");
        note.textContent="Orange is heat leaving the room, under the chosen positive sign convention. All values use the same fixed field.";
      }else if(mode==="split"){
        const a=M.integral(0,v),b=M.integral(v,1);
        row("Area A / B",f(v,2)+" / "+f(1-v,2),"m²");row("Q, region A",f(a),"W");row("Q, region B",f(b),"W");row("Sum A + B",f(a+b),"W",true);row("Original Q",f(total),"W");row("Residual",f(a+b-total,6),"W");
        note.textContent="Light orange: A. Dark orange: B. Scale fixed at 0.06 m³/W. The cut is through the existing field, not through the physical construction.";
      }else if(mode==="reference"){
        const c=M.compare(v);
        row("Area above qᵣ",f(100*c.above,1),"%");row("Reference Q",f(v),"W");row("Excess ∫max(q−qᵣ,0)",f(c.excess),"W");row("Deficit ∫max(qᵣ−q,0)",f(c.deficit),"W");row("Net excess",f(c.excess-c.deficit),"W",true);row("Original Q",f(total),"W");
        note.textContent="Orange: excess. Blue: deficit relative to the reference, not reversed heat flow. The threshold is illustrative, not a regulatory limit.";
      }else{
        row("Selected area",f(R.area),"m²");row("Selected volume",f(s*R.Q),"m³");row("Selected Q",f(R.Q),"W",true);row("Share of original Q",f(100*R.Q/total,1),"%");row("Outside Q",f(total-R.Q),"W");row("Original Q",f(total),"W");
        note.textContent="Orange: selected square. Grey: the remaining field. The section passes through the middle of the square. A different query changes the allocation, not the total.";
      }
    }
    sync();
  }
  function init(){document.querySelectorAll("figure.manul-operations").forEach(initialize);}
  if(window.document$&&typeof window.document$.subscribe==="function")window.document$.subscribe(init);
  else if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);
  else init();
})(model);
})();
