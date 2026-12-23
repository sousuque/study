/* StrokeGen — derives stroke-order paths from a font glyph.
   Glyph is rendered ink-centred in a square, thinned to a skeleton (Zhang–Suen),
   converted to a graph, pruned, and traversed with script-specific ordering rules.
   Output: array of SVG path strings in a 100x100 box. */
(function(){
'use strict';
const FAMILY='"Noto Sans Thai Looped","Noto Sans Myanmar","Noto Sans Khmer","Noto Sans Lao Looped","Noto Sans KR","Noto Naskh Arabic","Noto Sans",sans-serif';
const FONT_RATIO=0.667;

/* draw glyph ink-centred into ctx of size N */
function drawGlyph(ctx,N,ch,color){
  ctx.clearRect(0,0,N,N);
  ctx.font=`${N*FONT_RATIO}px ${FAMILY}`; ctx.textAlign='left'; ctx.textBaseline='alphabetic'; ctx.direction='ltr';
  let m=ctx.measureText(ch);
  // enlarge small glyphs (e.g. Hangul compatibility jamo) so they are comfortable to trace
  const big=Math.max(m.actualBoundingBoxLeft+m.actualBoundingBoxRight,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent);
  if(big>0&&big<N*0.45){ctx.font=`${N*FONT_RATIO*Math.min(1.9,N*0.6/big)}px ${FAMILY}`;m=ctx.measureText(ch);}
  const L=m.actualBoundingBoxLeft,R=m.actualBoundingBoxRight,A=m.actualBoundingBoxAscent,D=m.actualBoundingBoxDescent;
  const x0=N/2-(R-L)/2, y0=N/2+(A-D)/2;
  ctx.fillStyle=color||'#000'; ctx.fillText(ch,x0,y0);
}
async function ensureFont(ch){try{await document.fonts.load(`40px ${FAMILY}`,ch)}catch(e){}}

/* ---------- thinning ---------- */
function thin(img,N){
  const g=new Uint8Array((N+2)*(N+2)),W=N+2;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)g[(y+1)*W+x+1]=img[y*N+x];
  let changed=true; const del=[];
  const P=(i)=>[g[i-W],g[i-W+1],g[i+1],g[i+W+1],g[i+W],g[i+W-1],g[i-1],g[i-W-1]];
  while(changed){changed=false;
    for(let step=0;step<2;step++){del.length=0;
      for(let y=1;y<=N;y++)for(let x=1;x<=N;x++){const i=y*W+x;if(!g[i])continue;
        const p=P(i);const B=p.reduce((a,b)=>a+b,0);if(B<2||B>6)continue;
        let A=0;for(let k=0;k<8;k++)if(!p[k]&&p[(k+1)%8])A++;if(A!==1)continue;
        if(step===0){if(p[0]&&p[2]&&p[4])continue;if(p[2]&&p[4]&&p[6])continue;}
        else{if(p[0]&&p[2]&&p[6])continue;if(p[0]&&p[4]&&p[6])continue;}
        del.push(i);}
      if(del.length){changed=true;del.forEach(i=>g[i]=0);}
    }}
  const out=new Uint8Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++)out[y*N+x]=g[(y+1)*W+x+1];
  return out;
}

/* ---------- skeleton -> graph ---------- */
function buildGraph(sk,N){
  const on=(x,y)=>x>=0&&y>=0&&x<N&&y<N&&sk[y*N+x]===1;
  const nb=(x,y)=>{const r=[];
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])if(on(x+dx,y+dy))r.push([x+dx,y+dy]);
    for(const [dx,dy] of [[1,1],[1,-1],[-1,1],[-1,-1]])if(on(x+dx,y+dy)&&!on(x+dx,y)&&!on(x,y+dy))r.push([x+dx,y+dy]);
    return r;};
  const key=(x,y)=>y*N+x;
  const deg=new Map(); const pix=[];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(on(x,y)){pix.push([x,y]);deg.set(key(x,y),nb(x,y).length)}
  // node clusters
  const nodeOf=new Map(); const nodes=[];
  for(const [x,y] of pix){const k=key(x,y);if(deg.get(k)===2||nodeOf.has(k))continue;
    const id=nodes.length;const stack=[[x,y]];const mem=[];nodeOf.set(k,id);
    while(stack.length){const [a,b]=stack.pop();mem.push([a,b]);
      if(deg.get(key(a,b))>=3)for(const [c,d] of nb(a,b)){const kk=key(c,d);if(!nodeOf.has(kk)&&deg.get(kk)>=3){nodeOf.set(kk,id);stack.push([c,d])}}}
    const cx=mem.reduce((s,p)=>s+p[0],0)/mem.length,cy=mem.reduce((s,p)=>s+p[1],0)/mem.length;
    nodes.push({id,x:cx,y:cy,pix:mem,edges:[]});}
  const edges=[]; const seen=new Set(); const ekeys=new Set();
  for(const n of nodes){for(const [px,py] of n.pix){for(const [qx,qy] of nb(px,py)){
    const qk=key(qx,qy); if(nodeOf.get(qk)===n.id)continue;
    if(nodeOf.has(qk)){const m=nodeOf.get(qk);const ek=Math.min(n.id,m)+'-'+Math.max(n.id,m)+'d'+Math.min(key(px,py),qk)+'-'+Math.max(key(px,py),qk);
      if(!ekeys.has(ek)){ekeys.add(ek);edges.push({a:n.id,b:m,pts:[[n.x,n.y],[qx,qy],[nodes[m].x,nodes[m].y]]})}continue}
    if(seen.has(qk))continue;
    const pts=[[n.x,n.y],[qx,qy]];seen.add(qk);let prev=[px,py],cur=[qx,qy],end=null;
    for(let guard=0;guard<N*N;guard++){
      const nx=nb(cur[0],cur[1]).filter(p=>!(p[0]===prev[0]&&p[1]===prev[1]));
      const nodeHit=nx.find(p=>nodeOf.has(key(p[0],p[1]))&&!(nodeOf.get(key(p[0],p[1]))===n.id&&pts.length<6));
      if(nodeHit){end=nodeOf.get(key(nodeHit[0],nodeHit[1]));break}
      const nxt=nx.find(p=>!seen.has(key(p[0],p[1])));
      if(!nxt){const back=nx.find(p=>nodeOf.has(key(p[0],p[1])));end=back?nodeOf.get(key(back[0],back[1])):null;break}
      seen.add(key(nxt[0],nxt[1]));pts.push(nxt);prev=cur;cur=nxt;}
    if(end===null)continue;
    pts.push([nodes[end].x,nodes[end].y]);edges.push({a:n.id,b:end,pts});
  }}}
  // pure cycles (no nodes)
  for(const [x,y] of pix){const k=key(x,y);if(nodeOf.has(k)||seen.has(k))continue;
    const pts=[[x,y]];seen.add(k);let prev=null,cur=[x,y];
    for(let guard=0;guard<N*N;guard++){const nx=nb(cur[0],cur[1]).filter(p=>!seen.has(key(p[0],p[1])));if(!nx.length)break;
      const nxt=nx[0];seen.add(key(nxt[0],nxt[1]));pts.push(nxt);prev=cur;cur=nxt;}
    if(pts.length<4)continue;
    const id=nodes.length;nodes.push({id,x,y,pix:[[x,y]],edges:[],cycle:true});
    pts.push([x,y]);edges.push({a:id,b:id,pts,cycle:true});}
  // isolated blobs (dots) -> zero-length edge so they are still drawn
  for(const n of nodes){if(n.cycle)continue;if(!edges.some(e=>e.a===n.id||e.b===n.id))edges.push({a:n.id,b:n.id,pts:[[n.x,n.y],[n.x,n.y]],dot:true});}
  edges.forEach((e,i)=>{e.id=i;e.len=plen(e.pts);nodes[e.a].edges.push(e);if(e.b!==e.a)nodes[e.b].edges.push(e);});
  return {nodes,edges};
}
const plen=p=>{let s=0;for(let i=1;i<p.length;i++)s+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return s};

function prune(G,N){
  const minLen=N*0.1; let changed=true;
  const alive=e=>!e.dead;
  const degOf=n=>n.edges.filter(alive).reduce((s,e)=>s+(e.a===e.b?2:1),0);
  while(changed){changed=false;
    for(const e of G.edges){if(e.dead||e.a===e.b)continue;
      const A=G.nodes[e.a],B=G.nodes[e.b],da=degOf(A),db=degOf(B);
      if(e.len<minLen&&((da===1&&db>=3)||(db===1&&da>=3))){e.dead=true;changed=true}}
    // merge degree-2 nodes
    for(const n of G.nodes){const es=n.edges.filter(alive);if(es.length!==2||es[0]===es[1]||es.some(e=>e.a===e.b))continue;
      const [e1,e2]=es;const p1=e1.b===n.id?e1.pts:[...e1.pts].reverse();const p2=e2.a===n.id?e2.pts:[...e2.pts].reverse();
      const a=e1.b===n.id?e1.a:e1.b,b=e2.a===n.id?e2.b:e2.a;
      const ne={id:G.edges.length,a,b,pts:p1.concat(p2.slice(1))};ne.len=plen(ne.pts);
      e1.dead=e2.dead=true;G.edges.push(ne);G.nodes[a].edges.push(ne);if(b!==a)G.nodes[b].edges.push(ne);changed=true;}
  }
  G.edges=G.edges.filter(alive);G.nodes.forEach(n=>n.edges=n.edges.filter(alive));
}

/* ---------- components & traversal ---------- */
function components(G){
  const comp=new Map();let c=0;
  for(const n of G.nodes){if(!n.edges.length||comp.has(n.id))continue;const st=[n.id];comp.set(n.id,c);
    while(st.length){const id=st.pop();for(const e of G.nodes[id].edges)for(const m of [e.a,e.b])if(!comp.has(m)){comp.set(m,c);st.push(m)}}c++;}
  const out=[];for(let i=0;i<c;i++){const ns=G.nodes.filter(n=>comp.get(n.id)===i);const es=new Set();ns.forEach(n=>n.edges.forEach(e=>es.add(e)));
    const pts=[...es].flatMap(e=>e.pts);const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    out.push({nodes:ns,edges:[...es],len:[...es].reduce((s,e)=>s+e.len,0),x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)});}
  return out;
}
const ang=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
function orientCycle(pts,rule){ // start at preferred point, go counter-clockwise (screen)
  const body=pts.slice(0,-1); let best=0,bs=1e9;
  body.forEach((p,i)=>{const s=rule.cycleStart(p);if(s<bs){bs=s;best=i}});
  let r=body.slice(best).concat(body.slice(0,best));
  // signed area (screen coords, y down): positive => clockwise on screen
  let A=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];A+=p[0]*q[1]-q[0]*p[1];}
  if((A>0)!==(rule.cycleDir==='cw')){r=[r[0]].concat(r.slice(1).reverse());}
  return r.concat([r[0]]);
}
function traverse(comp,rule){
  const used=new Set(), strokes=[];
  const free=n=>n.edges.filter(e=>!used.has(e));
  const deg=n=>free(n).reduce((s,e)=>s+(e.a===e.b?2:1),0);
  while(used.size<comp.edges.length){
    // choose start
    let cands=comp.nodes.filter(n=>free(n).length);
    let start=null,firstEdge=null;
    const loops=comp.edges.filter(e=>!used.has(e)&&e.a===e.b&&!e.cycle);
    if(rule.loopFirst&&loops.length&&!strokes.length){const lp=loops.sort((a,b)=>a.len-b.len)[0];start=comp.nodes.find(n=>n.id===lp.a);firstEdge=lp;}
    if(!start){const ends=cands.filter(n=>deg(n)%2===1);const pool=ends.length?ends:cands;
      start=pool.sort((a,b)=>rule.start(a)-rule.start(b))[0];}
    let cur=start,path=[],dir=null;
    for(;;){
      let opts=free(cur);if(!opts.length)break;
      let e=firstEdge&&opts.includes(firstEdge)?firstEdge:null;firstEdge=null;
      const orient=e2=>{if(e2.a===e2.b){return e2.cycle?orientCycle(e2.pts,rule):(rule.loopDir(e2.pts))}return e2.a===cur.id?e2.pts:[...e2.pts].reverse()};
      if(!e){
        if(dir===null){const pref=opts.map(o=>({o,p:orient(o)}));const short=o=>{const far=comp.nodes.find(n=>n.id===(o.a===cur.id?o.b:o.a));return o.a!==o.b&&far&&far.edges.length===1&&o.len<comp.len*0.2?1000:0};pref.sort((a,b)=>(rule.firstDir(a.p)+short(a.o))-(rule.firstDir(b.p)+short(b.o)));e=pref[0].o;}
        else{let bd=1e9;for(const o of opts){const p=orient(o);const k=Math.min(6,p.length-1);let d=Math.abs(((ang(p[0],p[k])-dir)+3*Math.PI)%(2*Math.PI)-Math.PI);const far=comp.nodes.find(n=>n.id===(o.a===cur.id?o.b:o.a));if(o.a!==o.b&&far&&far.edges.length===1&&o.len<comp.len*0.2)d+=Math.PI;if(d<bd){bd=d;e=o}}}
      }
      const p=orient(e);used.add(e);
      path=path.length?path.concat(p.slice(1)):p.slice();
      const k=Math.max(0,p.length-7);dir=ang(p[k],p[p.length-1]);
      cur=comp.nodes.find(n=>n.id===(e.a===cur.id?e.b:e.a))||cur;
      if(rule.breakAtJunction&&deg(cur)>=2)break;
    }
    if(path.length)strokes.push(path);
  }
  return strokes;
}

/* ---------- smoothing / output ---------- */
function rdp(p,eps){if(p.length<3)return p;const [a,b]=[p[0],p[p.length-1]];let mi=0,md=0;
  if(Math.hypot(b[0]-a[0],b[1]-a[1])<2){let fi=0,fd=-1;p.forEach((q,i)=>{const d=Math.hypot(q[0]-a[0],q[1]-a[1]);if(d>fd){fd=d;fi=i}});
    if(fi>0&&fi<p.length-1){const l=rdp(p.slice(0,fi+1),eps),r=rdp(p.slice(fi),eps);return l.slice(0,-1).concat(r)}}
  const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
  for(let i=1;i<p.length-1;i++){const d=Math.abs((b[0]-a[0])*(a[1]-p[i][1])-(a[0]-p[i][0])*(b[1]-a[1]))/L;if(d>md){md=d;mi=i}}
  if(md>eps){const l=rdp(p.slice(0,mi+1),eps),r=rdp(p.slice(mi),eps);return l.slice(0,-1).concat(r)}return [a,b];}
function toPath(p,N){
  const s=100/N; const q=rdp(p,0.9).map(([x,y])=>[+(x*s).toFixed(1),+(y*s).toFixed(1)]);
  if(q.length===1||plen(q)<1.5){const [x,y]=q[0];return `M${x-0.6} ${y} L${x+0.6} ${y}`}
  if(q.length===2)return `M${q[0][0]} ${q[0][1]} L${q[1][0]} ${q[1][1]}`;
  let d=`M${q[0][0]} ${q[0][1]}`;
  for(let i=1;i<q.length-1;i++){const m=[(q[i][0]+q[i+1][0])/2,(q[i][1]+q[i+1][1])/2];d+=` Q${q[i][0]} ${q[i][1]} ${i===q.length-2?q[i+1][0]:m[0].toFixed(1)} ${i===q.length-2?q[i+1][1]:m[1].toFixed(1)}`;}
  return d;
}

/* ---------- per-script rules ---------- */
const BASE={start:n=>n.x*0.6+n.y,firstDir:p=>0,cycleStart:p=>p[1]*2+p[0]*0.3,cycleDir:'ccw',loopFirst:false,loopDir:p=>p,compOrder:'ltr',breakAtJunction:false};
const RULES={
  // Thai & Lao: begin at the small head-loop, then one continuous stroke
  thai:{loopFirst:true,start:n=>n.x+n.y*0.4,cycleStart:p=>p[1]*-1+p[0]*0.2},
  lao:{loopFirst:true,start:n=>n.x+n.y*0.4,cycleStart:p=>p[1]*-1+p[0]*0.2},
  // Khmer: start from upper-left, body before the top "hair"
  khmer:{loopFirst:true,start:n=>n.x+n.y*0.8},
  // Myanmar: round letters, start on the left side, counter-clockwise
  myanmar:{start:n=>n.x*1.2-n.y*0.3,cycleStart:p=>p[0]*2-p[1]*0.5,cycleDir:'ccw'},
  // Arabic: right to left, main body first, dots last
  arabic:{start:n=>-n.x+n.y*0.5,firstDir:p=>(p[Math.min(5,p.length-1)][0]-p[0][0]),cycleStart:p=>p[1]-p[0]*0.5,cycleDir:'ccw',compOrder:'rtl'},
  greek:{start:n=>n.x*0.5+n.y},
  cyrillic:{start:n=>n.x*0.5+n.y},
  hangul:{start:n=>n.x*0.5+n.y}
};
const cache=new Map();
async function strokes(ch,script){
  const k=script+'|'+ch; if(cache.has(k))return cache.get(k);
  await ensureFont(ch);
  const N=192,c=document.createElement('canvas');c.width=c.height=N;const ctx=c.getContext('2d',{willReadFrequently:true});
  drawGlyph(ctx,N,ch,'#000');const d=ctx.getImageData(0,0,N,N).data;
  const img=new Uint8Array(N*N);for(let i=0;i<N*N;i++)img[i]=d[i*4+3]>110?1:0;
  const sk=thin(img,N); const G=buildGraph(sk,N); prune(G,N);
  const rule=Object.assign({},BASE,RULES[script]||{});
  let comps=components(G).filter(c=>c.edges.length);
  const big=Math.max(0,...comps.map(c=>c.len));
  const main=comps.find(c=>c.len===big);
  const isMinor=c=>c!==main&&(c.len<big*0.25||(c.len<big*0.5&&main&&(c.y1<main.y0+3||c.y0>main.y1-3)));
  const major=comps.filter(c=>!isMinor(c)), minor=comps.filter(isMinor);
  const sortLR=(a,b)=>rule.compOrder==='rtl'?(b.x1-a.x1):((a.x0+a.y0*0.3)-(b.x0+b.y0*0.3));
  if(rule.compOrder==='rtl')major.sort((a,b)=>b.len-a.len);else major.sort(sortLR);
  minor.sort(sortLR);
  const out=[];for(const c of major.concat(minor))for(const s of traverse(c,rule))out.push(toPath(s,N));
  cache.set(k,out);return out;
}
async function debug(ch){await ensureFont(ch);const N=192,c=document.createElement('canvas');c.width=c.height=N;const ctx=c.getContext('2d',{willReadFrequently:true});
  drawGlyph(ctx,N,ch,'#000');const d=ctx.getImageData(0,0,N,N).data;const img=new Uint8Array(N*N);for(let i=0;i<N*N;i++)img[i]=d[i*4+3]>110?1:0;
  const sk=thin(img,N);const G=buildGraph(sk,N);const pre=G.edges.map(e=>[e.a,e.b,Math.round(e.len),!!e.cycle]);prune(G,N);
  return {skel:sk.reduce((a,b)=>a+b,0),nodes:G.nodes.length,pre,post:G.edges.map(e=>[e.a,e.b,Math.round(e.len),!!e.cycle])};}
/* ink bounding box of the glyph as drawn in the guide (100x100 units) */
const boxCache=new Map();
async function inkBox(ch){
  if(boxCache.has(ch))return boxCache.get(ch);
  await ensureFont(ch);
  const N=200,c=document.createElement('canvas');c.width=c.height=N;const ctx=c.getContext('2d',{willReadFrequently:true});
  drawGlyph(ctx,N,ch,'#000');const d=ctx.getImageData(0,0,N,N).data;
  let x0=N,y0=N,x1=-1,y1=-1;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(d[(y*N+x)*4+3]>110){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}
  const b=x1<0?null:{x0:x0/2,y0:y0/2,x1:(x1+1)/2,y1:(y1+1)/2};
  boxCache.set(ch,b);return b;
}
/* map hand-made stroke paths (absolute M L H V Q C) onto the glyph's ink box */
function fitPaths(paths,box,inset=3.2){
  const tok=d=>d.match(/[MLHVQCZ]|-?\d*\.?\d+/gi);
  let mx0=1e9,my0=1e9,mx1=-1e9,my1=-1e9;
  const walk=(d,fn)=>{let cmd='',k=0;return tok(d).map(t=>{if(/[A-Z]/i.test(t)){cmd=t.toUpperCase();k=0;return t}
    const v=+t;let axis;if(cmd==='H')axis='x';else if(cmd==='V')axis='y';else axis=(k%2===0)?'x':'y';k++;return fn(v,axis)}).join(' ')};
  paths.forEach(d=>walk(d,(v,a)=>{if(a==='x'){mx0=Math.min(mx0,v);mx1=Math.max(mx1,v)}else{my0=Math.min(my0,v);my1=Math.max(my1,v)}return v}));
  const X0=box.x0+inset,X1=box.x1-inset,Y0=box.y0+inset,Y1=box.y1-inset;
  const fx=v=>mx1-mx0<1?(X0+X1)/2:X0+(v-mx0)*(X1-X0)/(mx1-mx0);
  const fy=v=>my1-my0<1?(Y0+Y1)/2:Y0+(v-my0)*(Y1-Y0)/(my1-my0);
  return paths.map(d=>walk(d,(v,a)=>(a==='x'?fx(v):fy(v)).toFixed(1)));
}
window.StrokeGen={strokes,drawGlyph,ensureFont,FAMILY,debug,inkBox,fitPaths};
})();
