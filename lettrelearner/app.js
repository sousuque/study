/* Lettre Learner — main app */
(function(){
'use strict';
const SCRIPTS = window.SCRIPTS || {};
const ORDER = ['thai','myanmar','khmer','lao','hangul','arabic','greek','cyrillic'].filter(k=>SCRIPTS[k]);
const $ = (s,el=document)=>el.querySelector(s);
const esc = s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const app = $('#app');

/* ---------- storage ---------- */
const store = {
  get(k,d){try{const v=localStorage.getItem('ll:'+k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem('ll:'+k,JSON.stringify(v))}catch(e){}}
};
function stats(id){return store.get('stats:'+id,{})}
function saveStats(id,s){store.set('stats:'+id,s)}
function isKnown(st,c){const x=st[c];return x&&x.streak>=3}

/* ---------- normalize data ---------- */
ORDER.forEach(id=>{
  const S=SCRIPTS[id]; S.id=id; S.all=[]; S.map={};
  S.groups.forEach(g=>{
    g.items=g.items.map(a=>Array.isArray(a)?{c:a[0],r:a[1],i:a[2],n:a[3]||'',x:a[4]||'',s:a[5]||'',say:a[6]||(g.carrier&&a[0].includes('◌')?a[0].replace(/◌/g,g.carrier):'')||(g.suffix?a[0]+g.suffix:''),g:g.title}:a);
    g.items.forEach(it=>{S.all.push(it); const k=it.c.replace(/◌/g,''); if(k && !(k in S.map)) S.map[k]=it;});
  });
});

/* ---------- speech ---------- */
let voices=[];
function loadVoices(){voices=speechSynthesis?speechSynthesis.getVoices():[]}
if('speechSynthesis' in window){loadVoices(); speechSynthesis.onvoiceschanged=loadVoices;}
function findVoice(lang){
  const base=lang.split('-')[0];
  return voices.find(v=>v.lang.replace('_','-')===lang)||voices.find(v=>v.lang.toLowerCase().startsWith(base));
}
function speak(text,lang){
  if(!('speechSynthesis' in window)){toast('このブラウザは音声合成に未対応です');return}
  speechSynthesis.cancel();
  const u=new SpeechSynthesisUtterance(text.replace(/[◌́]/g,''));
  u.lang=lang; const v=findVoice(lang); if(v)u.voice=v;
  u.rate=parseFloat($('#rate').value)||0.8;
  if(!v) toast(`${lang} の音声がOSに見つかりません。OSの言語設定で音声を追加してください`);
  speechSynthesis.speak(u);
}
window.LLspeak=speak;
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),3200)}

/* ---------- helpers exposed to data ---------- */
window.LL = {
  /* greedy longest-match transliteration using a {src:ipa} map */
  greedy(text,map,sep=''){
    const keys=Object.keys(map).sort((a,b)=>b.length-a.length); let out=[],i=0;
    while(i<text.length){
      let hit=null; for(const k of keys){ if(k && text.startsWith(k,i)){hit=k;break} }
      if(hit){out.push(map[hit]); i+=hit.length}
      else {out.push(text[i]); i++}
    }
    return out.join(sep);
  }
};

/* ---------- theme ---------- */
const THEME_NAMES={auto:'自動',light:'ライト',dark:'ダーク'};
function themeLabel(){$('#themeBtn').textContent='テーマ：'+THEME_NAMES[document.documentElement.dataset.theme||'auto']}
const savedTheme=store.get('theme',null); if(savedTheme==='light'||savedTheme==='dark')document.documentElement.dataset.theme=savedTheme; themeLabel();
$('#themeBtn').onclick=()=>{
  const nx={auto:'light',light:'dark',dark:'auto'}[document.documentElement.dataset.theme||'auto'];
  if(nx==='auto'){delete document.documentElement.dataset.theme; store.set('theme',null)}
  else{document.documentElement.dataset.theme=nx; store.set('theme',nx)}
  themeLabel(); route();
};
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(!document.documentElement.dataset.theme)route()});
$('#rate').value=store.get('rate',0.8); $('#rate').oninput=e=>store.set('rate',e.target.value);

/* ---------- nav ---------- */
$('#scriptNav').innerHTML=ORDER.map(id=>`<a href="#/${id}" data-id="${id}">${esc(SCRIPTS[id].name)}</a>`).join('');

const TABS=[['overview','概要'],['chars','文字一覧'],['write','書き方・筆順'],['pron','発音'],['words','単語'],['convert','発音記号変換'],['quiz','練習・クイズ']];

function route(){
  const [,id,tab]=location.hash.split('/');
  document.querySelectorAll('#scriptNav a').forEach(a=>a.classList.toggle('on',a.dataset.id===id));
  if(!id||!SCRIPTS[id]) return home();
  renderScript(SCRIPTS[id], tab||'overview');
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',route);

/* ---------- home ---------- */
function home(){
  app.innerHTML=`<h1>8つの文字体系を、読み書きできるまで。</h1>
  <p class="muted">文字一覧・筆順・発音・音声・単語・発音記号変換・クイズで、タイ文字からキリル文字まで体系的に学べます。進捗はこのブラウザに保存されます。</p>
  <div class="home-grid">${ORDER.map(id=>{const S=SCRIPTS[id],st=stats(id);
    const k=S.all.filter(it=>isKnown(st,it.c)).length, p=Math.round(k/S.all.length*100);
    return `<a class="script-card" href="#/${id}"><b>${esc(S.name)}</b> <span class="muted">${esc(S.native)}</span>
    <div class="sample g" dir="${S.dir}">${esc(S.sample)}</div>
    <div class="langs">${esc(S.languages.slice(0,4).join('・'))}</div>
    <div class="bar"><i style="width:${p}%"></i></div><div class="langs">習得 ${k}/${S.all.length}</div></a>`}).join('')}</div>
  <h2>使い方</h2><div class="panel"><ol class="rules">
  <li><b>概要</b>でその文字の仕組み(アルファベット/アブギダ/アブジャド等)を把握する。</li>
  <li><b>文字一覧</b>で文字をクリックし、名前・発音・IPA・音声・筆順を確認する。</li>
  <li><b>書き方</b>でなぞり書き。筆順アニメーションがある文字は再生できます。</li>
  <li><b>クイズ</b>で3回連続正解すると「習得」になります。苦手な文字ほど多く出題されます。</li>
  <li><b>発音記号変換</b>で任意のテキストをIPA(国際音声記号)に変換して読み方を確認する。</li></ol>
  <p class="note">音声はブラウザ/OSの音声合成(Web Speech API)を使用します。ミャンマー語・クメール語・ラオ語などは環境によって音声がない場合があります(Windows: 設定→時刻と言語→音声 で追加、Chrome/Edgeのオンライン音声も利用可)。</p></div>`;
}

/* ---------- script page ---------- */
function renderScript(S,tab){
  app.innerHTML=`<div class="row" style="justify-content:space-between"><div><h1>${esc(S.name)} <span class="g muted" dir="${S.dir}">${esc(S.native)}</span></h1></div></div>
  <div class="tabs">${TABS.map(([k,l])=>`<button data-t="${k}" class="${k===tab?'on':''}">${l}</button>`).join('')}</div>
  <section id="view"></section>`;
  app.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>location.hash=`#/${S.id}/${b.dataset.t}`);
  const v=$('#view');
  ({overview,chars,write,pron,words,convert,quiz}[tab]||overview)(S,v);
}

function overview(S,v){
  v.innerHTML=`<div class="facts">${Object.entries(S.facts).map(([k,x])=>`<div class="fact"><b>${esc(k)}</b>${esc(x)}</div>`).join('')}</div>
  <h2>用いられる言語</h2><div class="lang-list">${S.languages.map(l=>`<span class="chip">${esc(l)}</span>`).join('')}</div>
  <h2>文字体系の特徴</h2><div class="panel">${S.overview}</div>
  <h2>学習ロードマップ</h2><div class="panel"><ol class="rules">${(S.roadmap||[]).map(x=>`<li>${x}</li>`).join('')}</ol></div>`;
}

function chars(S,v){
  const st=stats(S.id);
  v.innerHTML=`<p class="muted">文字をクリックすると詳細(発音・音声・筆順)を表示します。✓は習得済み。</p>`+
  S.groups.map((g,gi)=>`<h2>${esc(g.title)} <span class="muted" style="font-size:13px">${g.items.length}</span></h2>
  ${g.note?`<div class="group-note">${g.note}</div>`:''}
  <div class="char-grid">${g.items.map((it,ii)=>`<div class="cell ${isKnown(st,it.c)?'known':''}" data-g="${gi}" data-i="${ii}">
  <div class="ch g" dir="${S.dir}">${esc(it.c)}</div><div class="ro">${esc(it.r)}</div><div class="ip ipa">[${esc(it.i)}]</div>
  ${it.n?`<div class="tag">${esc(it.n)}</div>`:''}</div>`).join('')}</div>`).join('');
  v.querySelectorAll('.cell').forEach(c=>c.onclick=()=>detail(S,S.groups[c.dataset.g].items[c.dataset.i]));
}

function detail(S,it){
  const bg=document.createElement('div'); bg.className='modal-bg';
  const rel=S.words.filter(w=>w[0].includes(it.c.replace(/◌/g,''))).slice(0,5);
  bg.innerHTML=`<div class="modal"><button class="close">×</button><div class="detail">
  <div><div class="big g" dir="${S.dir}">${esc(it.c)}</div>
  <div class="row" style="justify-content:center;margin-top:8px"><button class="btn" id="sp1">▶ 文字の音</button>${it.n?`<button class="btn ghost" id="sp2">▶ 名前</button>`:''}</div></div>
  <div><dl class="kv"><dt>分類</dt><dd>${esc(it.g)}</dd><dt>ローマ字</dt><dd>${esc(it.r)}</dd><dt>IPA</dt><dd class="ipa">[${esc(it.i)}]</dd>
  ${it.n?`<dt>名前</dt><dd class="g">${esc(it.n)}</dd>`:''}${it.x?`<dt>メモ</dt><dd>${esc(it.x)}</dd>`:''}
  ${it.s?`<dt>書き方</dt><dd>${esc(it.s)}</dd>`:''}</dl>
  <div id="stkWrap" hidden><h3>筆順</h3><div class="strokes" id="stk"></div><button class="btn small ghost" id="replay">↻ 再生</button></div>
  ${S.forms&&S.forms[it.c]?`<h3>位置による字形(独立・語頭・語中・語末)</h3><div class="g" style="font-size:40px" dir="rtl">${S.forms[it.c].map(esc).join('　')}</div>`:''}
  ${rel.length?`<h3>この文字を含む単語</h3><table class="words">${rel.map(w=>`<tr><td class="w g" dir="${S.dir}">${esc(w[0])}</td><td>${esc(w[1])}<br><span class="ipa">[${esc(w[2])}]</span></td><td>${esc(w[3])}</td><td><button class="speak" data-w="${esc(w[0])}">▶</button></td></tr>`).join('')}</table>`:''}
  </div></div><div class="row" style="margin-top:14px"><a class="btn ghost small" href="#/${S.id}/write" id="toWrite">✎ この文字を書く練習</a></div></div>`;
  document.body.appendChild(bg);
  const close=()=>bg.remove();
  bg.onclick=e=>{if(e.target===bg)close()}; $('.close',bg).onclick=close;
  $('#sp1',bg).onclick=()=>speak(it.say||it.c,S.tts);
  if($('#sp2',bg)) $('#sp2',bg).onclick=()=>speak(it.n,S.tts);
  bg.querySelectorAll('.speak').forEach(b=>b.onclick=()=>speak(b.dataset.w,S.tts));
  $('#toWrite',bg).onclick=()=>{store.set('write:'+S.id,it.c);close()};
  getStrokes(S,it.c).then(sw=>{if(!sw||!bg.isConnected)return;$('#stkWrap',bg).hidden=false;const run=()=>animateStrokes($('#stk',bg),sw); run(); $('#replay',bg).onclick=run;});
}
/* stroke data: hand-made table first, otherwise derived from the font glyph */
async function getStrokes(S,c){
  if(S.strokes&&S.strokes[c]){
    if(!window.StrokeGen)return S.strokes[c];
    const box=await StrokeGen.inkBox(c); return box?StrokeGen.fitPaths(S.strokes[c],box):S.strokes[c];
  }
  if(!window.StrokeGen||c.includes('◌')||[...c].length!==1)return null;
  try{const s=await StrokeGen.strokes(c,S.id);return s.length?s:null}catch(e){console.warn(e);return null}
}
function cssVar(n,d){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()||d}
async function drawGuideCanvas(cv,c,color){
  const r=cv.getBoundingClientRect(),d=devicePixelRatio||1,N=Math.round(r.width*d)||300;cv.width=cv.height=N;
  if(window.StrokeGen){await StrokeGen.ensureFont(c);StrokeGen.drawGlyph(cv.getContext('2d'),N,c,color)}
}

/* stroke animation: strokes = array of SVG path 'd' in a 100x100 box */
function animateStrokes(box,strokes,o={}){
  const w=o.width||7;
  box.innerHTML=`<svg viewBox="0 0 100 100">${o.ghost===false?'':strokes.map((d,i)=>`<path d="${d}" fill="none" stroke="var(--ghost)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
  ${strokes.map((d,i)=>`<path class="sp" d="${d}" fill="none" stroke="var(--accent)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`;
  const ps=box.querySelectorAll('.sp'); let t=0; const svg=box.querySelector('svg');
  ps.forEach((p,i)=>{
    const L=Math.max(0.5,p.getTotalLength()); const dur=Math.max(450,L*14); // ~70 units per second
    p.style.strokeDasharray=`${L} ${L}`; p.style.strokeDashoffset=L;
    // Web Animations API: starts reliably without depending on frame timing
    p.animate([{strokeDashoffset:L},{strokeDashoffset:0}],{duration:dur,delay:t,easing:'ease-in-out',fill:'both'});
    const pt=p.getPointAtLength(0);
    const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
    dot.setAttribute('cx',pt.x);dot.setAttribute('cy',pt.y);dot.setAttribute('r','2.6');dot.setAttribute('fill','var(--warn)');
    const n=document.createElementNS('http://www.w3.org/2000/svg','text');
    n.setAttribute('x',pt.x+3);n.setAttribute('y',pt.y-3);n.setAttribute('font-size','9');n.setAttribute('font-weight','700');n.setAttribute('fill','var(--warn)');n.textContent=i+1;
    // show each stroke's start marker only when that stroke begins
    for(const el of [dot,n]){el.style.opacity=0;svg.appendChild(el);el.animate([{opacity:0},{opacity:1}],{duration:150,delay:t,fill:'both'});}
    t+=dur+250;});
}

/* ---------- writing ---------- */
function write(S,v){
  let cur=store.get('write:'+S.id,S.all[0].c); if(!S.all.find(x=>x.c===cur))cur=S.all[0].c;
  v.innerHTML=`<h2>書き方の基本ルール</h2><div class="panel"><ol class="rules">${S.writing.rules.map(r=>`<li>${r}</li>`).join('')}</ol>${S.writing.extra||''}</div>
  <h2>なぞり書き練習</h2>
  <div class="write-wrap"><div><div class="canvas-box" id="cbox"><div class="cross"></div><canvas id="guide" class="gcv"></canvas><canvas id="cv"></canvas><div class="demo" id="demo"></div></div>
  <div class="row" style="margin-top:8px"><button class="btn small" id="play">▶ お手本を再生</button><button class="btn small ghost" id="clr">消す</button><button class="btn small ghost" id="tg">お手本 表示/非表示</button><button class="btn small ghost" id="prev">◀</button><button class="btn small ghost" id="next">▶</button><button class="speak" id="ws">▶</button></div></div>
  <div><div id="winfo"></div><div class="strokes" id="wstk"></div><div id="wrep"></div>
  <h3>文字を選ぶ</h3><select id="wsel" style="font-size:16px;padding:6px;max-width:100%">${S.groups.map(g=>`<optgroup label="${esc(g.title)}">${g.items.map(it=>`<option value="${esc(it.c)}">${esc(it.c)}  ${esc(it.r)}</option>`).join('')}</optgroup>`).join('')}</select></div></div>`;
  const cv=$('#cv'),box=$('#cbox'); const ctx=cv.getContext('2d');
  function size(){const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);
    ctx.setTransform(cv.width/r.width,0,0,cv.height/r.height,0,0);ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=10;ctx.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()||'#2f6f5e'}
  size(); let drawing=false,last=null;
  if(window.ResizeObserver){let w0=cv.getBoundingClientRect().width;new ResizeObserver(()=>{const w=cv.getBoundingClientRect().width;if(w&&Math.abs(w-w0)>1){w0=w;size();drawGuideCanvas($('#guide'),cur,cssVar('--ghost','#d9d5cb'))}}).observe(box)}
  const pos=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left),(e.clientY-r.top)]};
  async function playDemo(){
    const demo=$('#demo'),c=cur,sw=await getStrokes(S,c); if(c!==cur)return; demo.innerHTML='';
    if(sw){animateStrokes(demo,sw,{width:9,ghost:false});return}
    const el=document.createElement('canvas');el.className='wipe';demo.appendChild(el);
    await drawGuideCanvas(el,c,cssVar('--accent','#2f6f5e'));
    el.style.animation=`${S.dir==='rtl'?'wipeR':'wipeL'} 1.6s ease-in-out forwards`;
    setTimeout(()=>{if(el.parentNode)el.style.transition='opacity .6s',el.style.opacity=0},2600);
  }
  cv.onpointerdown=e=>{drawing=true;last=pos(e);cv.setPointerCapture(e.pointerId)};
  cv.onpointermove=e=>{if(!drawing)return;const p=pos(e);ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(...p);ctx.stroke();last=p};
  cv.onpointerup=cv.onpointercancel=()=>drawing=false;
  const clear=()=>{ctx.clearRect(0,0,cv.width,cv.height)};
  function show(c){cur=c;store.set('write:'+S.id,c);const it=S.all.find(x=>x.c===c);$('#wsel').value=c;
    drawGuideCanvas($('#guide'),c,cssVar('--ghost','#d9d5cb')); clear(); $('#demo').innerHTML='';
    $('#winfo').innerHTML=`<div class="g" style="font-size:48px" dir="${S.dir}">${esc(c)}</div><dl class="kv"><dt>読み</dt><dd>${esc(it.r)} <span class="ipa">[${esc(it.i)}]</span></dd>${it.n?`<dt>名前</dt><dd>${esc(it.n)}</dd>`:''}${it.s?`<dt>書き方</dt><dd>${esc(it.s)}</dd>`:''}</dl>`;
    $('#wstk').innerHTML=''; $('#wrep').innerHTML='';
    getStrokes(S,c).then(sw=>{ if(c!==cur)return;
      $('#play').title=sw?'筆順どおりに再生':'この記号は筆順データなし:書字方向に沿って字形を表示';
      if(sw){animateStrokes($('#wstk'),sw);$('#wrep').innerHTML=`<button class="btn small ghost">↻ 筆順を再生</button>${S.strokes&&S.strokes[c]?'':'<p class="muted" style="font-size:12px;margin:4px 0">字形から生成した一般的な筆順(目安)</p>'}`;$('#wrep button').onclick=()=>animateStrokes($('#wstk'),sw)}
      else if(!it.s) $('#winfo').insertAdjacentHTML('beforeend','<p class="muted" style="font-size:13px">この文字は上の基本ルールに従って書きます。</p>');});
  }
  const idx=()=>S.all.findIndex(x=>x.c===cur);
  $('#clr').onclick=()=>{clear();$('#demo').innerHTML=''}; $('#play').onclick=playDemo; $('#tg').onclick=()=>$('#guide').style.visibility=$('#guide').style.visibility==='hidden'?'':'hidden';
  $('#prev').onclick=()=>show(S.all[(idx()-1+S.all.length)%S.all.length].c);
  $('#next').onclick=()=>show(S.all[(idx()+1)%S.all.length].c);
  $('#wsel').onchange=e=>show(e.target.value); $('#ws').onclick=()=>{const it=S.all.find(x=>x.c===cur);speak(it.say||cur,S.tts)};
  show(cur);
}

/* ---------- pronunciation ---------- */
function pron(S,v){
  v.innerHTML=`<div class="panel">${S.pron.intro}</div>`+S.pron.points.map(([t,b,ex])=>`<h2>${esc(t)}</h2><div class="panel">${b}
  ${ex?`<div class="row" style="margin-top:10px">${ex.map(e=>`<button class="btn small ghost sp g" data-w="${esc(e)}">▶ ${esc(e)}</button>`).join('')}</div>`:''}</div>`).join('');
  v.querySelectorAll('.sp').forEach(b=>b.onclick=()=>speak(b.dataset.w,S.tts));
}

/* ---------- words ---------- */
function words(S,v){
  const cats=[...new Set(S.words.map(w=>w[4]||'基本'))];
  v.innerHTML=`<div class="row" style="margin-bottom:10px"><input type="text" id="wf" placeholder="検索(文字・ローマ字・意味)" style="font-size:15px;max-width:320px"><select id="wc" style="padding:6px"><option value="">すべて</option>${cats.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div><div id="wt"></div>`;
  function draw(){const q=$('#wf').value.trim().toLowerCase(),c=$('#wc').value;
    const L=S.words.filter(w=>(!c||(w[4]||'基本')===c)&&(!q||w.slice(0,4).join(' ').toLowerCase().includes(q)));
    $('#wt').innerHTML=`<table class="words"><tr><th>単語</th><th>ローマ字</th><th>IPA</th><th>意味</th><th></th></tr>${L.map(w=>`<tr><td class="w g" dir="${S.dir}">${esc(w[0])}</td><td>${esc(w[1])}</td><td class="ipa">[${esc(w[2])}]</td><td>${esc(w[3])}</td><td><button class="speak" data-w="${esc(w[0])}">▶</button></td></tr>`).join('')}</table>`;
    v.querySelectorAll('.speak').forEach(b=>b.onclick=()=>speak(b.dataset.w,S.tts));}
  $('#wf').oninput=draw; $('#wc').onchange=draw; draw();
}

/* ---------- converter ---------- */
function convert(S,v){
  const sample=store.get('conv:'+S.id,S.convSample||S.words.slice(0,3).map(w=>w[0]).join(' '));
  v.innerHTML=`<p class="muted">テキストを入力すると、規則に基づいてIPA(国際音声記号)とローマ字に変換します。${S.convNote||''}</p>
  <textarea id="ci" rows="3" class="g" dir="${S.dir}">${esc(sample)}</textarea>
  <div class="row" style="margin-top:8px"><button class="btn" id="cs">▶ 読み上げ</button>${S.keyboard?'<span class="muted" style="font-size:13px">↓ 文字をクリックで入力</span>':''}</div>
  <div class="panel conv-out"><div><span class="muted" style="font-size:12px">IPA</span><div class="ipa" id="co"></div></div>
  ${S.toRoman?`<div style="margin-top:8px"><span class="muted" style="font-size:12px">ローマ字</span><div id="cr"></div></div>`:''}</div>
  <h3>文字ごとの内訳</h3><div class="conv-table" id="cb"></div>
  <h3>入力用キーボード</h3><div class="row g" id="kb" style="font-size:20px"></div>`;
  const ci=$('#ci');
  function run(){const t=ci.value; store.set('conv:'+S.id,t);
    $('#co').textContent=t.trim()?'['+(S.toIPA?S.toIPA(t):LL.greedy(t,ipaMap(S)))+']':'';
    if(S.toRoman)$('#cr').textContent=S.toRoman(t);
    $('#cb').innerHTML=[...t].filter(ch=>ch.trim()).slice(0,200).map(ch=>{const it=S.map[ch];return `<span><b class="g">${esc(ch)}</b>${it?`<i class="ipa">${esc(it.i)}</i>`:'·'}</span>`}).join('');}
  ci.oninput=run; $('#cs').onclick=()=>speak(ci.value,S.tts);
  const keys=[...new Set(S.all.map(it=>it.c.replace(/◌/g,'')))].filter(Boolean);
  $('#kb').innerHTML=keys.map(k=>`<button class="btn small ghost g" style="min-width:36px">${esc(k)}</button>`).join('')+`<button class="btn small ghost" data-sp="1">space</button><button class="btn small ghost" data-bs="1">⌫</button>`;
  $('#kb').querySelectorAll('button').forEach(b=>b.onclick=()=>{
    if(b.dataset.bs){ci.value=[...ci.value].slice(0,-1).join('')} else ci.value+=b.dataset.sp?' ':b.textContent; run();});
  run();
}
function ipaMap(S){const m={};S.all.forEach(it=>{const k=it.c.replace(/◌/g,'');if(k)m[k]=it.i.split(/[\/,]/)[0].trim()});return m}

/* ---------- quiz ---------- */
function quiz(S,v){
  const modes=[['c2r','文字→読み'],['r2c','読み→文字'],['listen','聞き取り'],['word','単語→意味'],['flash','フラッシュカード']];
  let mode=store.get('qmode',  'c2r'), gsel=store.get('qg:'+S.id,'all');
  v.innerHTML=`<div class="row" style="justify-content:space-between"><div class="seg" id="qm">${modes.map(([k,l])=>`<button data-m="${k}" class="${k===mode?'on':''}">${l}</button>`).join('')}</div>
  <select id="qg" style="padding:6px"><option value="all">全グループ</option>${S.groups.map((g,i)=>`<option value="${i}">${esc(g.title)}</option>`).join('')}</select></div>
  <div class="panel" style="margin-top:14px"><div id="qa"></div><p class="score" id="qs"></p></div>
  <h3>習得状況</h3><div id="qp"></div><button class="btn small ghost" id="qreset" style="margin-top:8px">進捗をリセット</button>`;
  $('#qg').value=gsel;
  $('#qm').querySelectorAll('button').forEach(b=>b.onclick=()=>{mode=b.dataset.m;store.set('qmode',mode);$('#qm').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));next()});
  $('#qg').onchange=e=>{gsel=e.target.value;store.set('qg:'+S.id,gsel);next()};
  $('#qreset').onclick=()=>{if(confirm('この文字体系の進捗をリセットしますか?')){saveStats(S.id,{});next()}};
  let score={ok:0,n:0};
  const pool=()=>gsel==='all'?S.all:S.groups[+gsel].items;
  function pick(list,st){ // weight weak items
    const w=list.map(it=>{const x=st[it.c]||{};return isKnown(st,it.c)?1:3+(x.miss||0)*2});
    let r=Math.random()*w.reduce((a,b)=>a+b,0);for(let i=0;i<list.length;i++){r-=w[i];if(r<=0)return list[i]}return list[0];
  }
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
  function record(c,ok){const st=stats(S.id),x=st[c]||{streak:0,miss:0,ok:0};if(ok){x.streak++;x.ok++}else{x.streak=0;x.miss++}st[c]=x;saveStats(S.id,st);progress()}
  function progress(){const st=stats(S.id);$('#qp').innerHTML=S.groups.map(g=>{const k=g.items.filter(it=>isKnown(st,it.c)).length;return `<div style="font-size:13px">${esc(g.title)} ${k}/${g.items.length}<div class="bar"><i style="width:${k/g.items.length*100}%"></i></div></div>`}).join('')}
  function next(){
    const qa=$('#qa'),st=stats(S.id);$('#qs').textContent=score.n?`正解 ${score.ok}/${score.n}`:'';
    if(mode==='word'){
      const w=S.words[Math.random()*S.words.length|0];
      const opts=shuffle([w,...shuffle(S.words.filter(x=>x[3]!==w[3])).slice(0,3)]);
      qa.innerHTML=`<div class="quiz-q g" style="font-size:52px" dir="${S.dir}">${esc(w[0])}</div><div class="row" style="justify-content:center;margin-bottom:10px"><button class="speak" id="qsp">▶</button></div><div class="choices">${opts.map(o=>`<button data-v="${esc(o[3])}">${esc(o[3])}</button>`).join('')}</div><p class="score" id="qx"></p>`;
      $('#qsp').onclick=()=>speak(w[0],S.tts);
      qa.querySelectorAll('.choices button').forEach(b=>b.onclick=()=>{const ok=b.dataset.v===w[3];score.n++;if(ok)score.ok++;
        qa.querySelectorAll('.choices button').forEach(x=>{x.disabled=true;if(x.dataset.v===w[3])x.classList.add('ok')});if(!ok)b.classList.add('ng');
        $('#qx').innerHTML=`${esc(w[1])} <span class="ipa">[${esc(w[2])}]</span>`;speak(w[0],S.tts);setTimeout(next,ok?1300:2600)});
      return;
    }
    const list=pool(); const it=pick(list,st);
    if(mode==='flash'){
      qa.innerHTML=`<div class="flash"><div class="card" id="fc"><div class="g" style="font-size:96px;line-height:1.3" dir="${S.dir}">${esc(it.c)}</div><div class="muted">クリックで答え</div></div></div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn ghost" id="fn">✗ まだ</button><button class="btn" id="fy">✓ 覚えた</button></div>`;
      $('#fc').onclick=()=>{$('#fc').innerHTML=`<div class="g" style="font-size:56px" dir="${S.dir}">${esc(it.c)}</div><div style="font-size:22px">${esc(it.r)} <span class="ipa">[${esc(it.i)}]</span></div><div class="muted">${esc(it.n)} ${esc(it.x)}</div>`;speak(it.say||it.c,S.tts)};
      $('#fn').onclick=()=>{record(it.c,false);next()};$('#fy').onclick=()=>{record(it.c,true);next()};return;
    }
    const others=shuffle(S.all.filter(x=>x.c!==it.c&&x.r!==it.r&&x.g===it.g)).slice(0,3);
    if(others.length<3) others.push(...shuffle(S.all.filter(x=>x.c!==it.c&&x.r!==it.r&&!others.includes(x))).slice(0,3-others.length));
    const opts=shuffle([it,...others]);
    const showChar=mode==='c2r';
    qa.innerHTML=`${mode==='listen'?`<div class="quiz-q"><button class="btn" id="qpl" style="font-size:22px">▶ 音を聞く</button></div>`:
      showChar?`<div class="quiz-q g" dir="${S.dir}">${esc(it.c)}</div>`:`<div class="quiz-q" style="font-size:44px">${esc(it.r)} <span class="ipa" style="font-size:30px">[${esc(it.i)}]</span></div>`}
      <div class="choices">${opts.map(o=>`<button data-c="${esc(o.c)}" class="${showChar?'':'g'}" style="${showChar?'':'font-size:34px'}">${showChar?esc(o.r)+' <span class="ipa" style="font-size:14px">['+esc(o.i)+']</span>':esc(o.c)}</button>`).join('')}</div><p class="score" id="qx"></p>`;
    if(mode==='listen'){const pl=()=>speak(it.say||it.c,S.tts);$('#qpl').onclick=pl;pl()}
    qa.querySelectorAll('.choices button').forEach(b=>b.onclick=()=>{const ok=b.dataset.c===it.c;score.n++;if(ok)score.ok++;record(it.c,ok);
      qa.querySelectorAll('.choices button').forEach(x=>{x.disabled=true;if(x.dataset.c===it.c)x.classList.add('ok')});if(!ok)b.classList.add('ng');
      $('#qx').innerHTML=`<span class="g" style="font-size:24px">${esc(it.c)}</span> = ${esc(it.r)} <span class="ipa">[${esc(it.i)}]</span> ${esc(it.n)}`;
      if(mode!=='listen')speak(it.say||it.c,S.tts); setTimeout(next,ok?1100:2600)});
  }
  progress(); next();
}

$('#homeLink').onclick=e=>{e.preventDefault();location.hash='#/'};
route();
})();
