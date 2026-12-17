/* ===== utilidades ===== */
const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fmtP=n=>typeof n==='number'&&isFinite(n)?String(+n.toPrecision(8)):'—';
const ICON={chat:XI.chat,admin:XI.admin,analisar:'<path d="M3 17l5-5 4 4 8-9"/><path d="M14 7h6v6"/>',banca:'<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M16 14.5h2"/>',hist:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',perfil:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/>'};
const COLS=['#00E676','#4f8cff','#FF3B69','#ffc24d','#b46bff','#26d0ce'];
const S={cloud:false,user:null,prefs:{},settings:null,trades:[],analyses:[],last:null,notice:null,tab:'analisar',lastState:'ok',entered:true};
let toastT=null;
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('on'),2600)}
function money(n){if(n==null||!isFinite(n))return '—';const s=(S.settings&&S.settings.sym)||'€';return n.toLocaleString('pt-PT',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+s}
function sgn(n){return (n>0?'+':'')+money(n)}
function when(t){return new Date(t).toLocaleString('pt-PT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}
function countTo(e,v,fmt,ms){ms=ms||700;const from=+e.dataset.v||0;e.dataset.v=v;if(!isFinite(v)||from===v){e.textContent=fmt(v);return}const t0=performance.now();(function f(t){const k=Math.min(1,(t-t0)/ms),ease=1-Math.pow(1-k,3);e.textContent=fmt(from+(v-from)*ease);if(k<1)requestAnimationFrame(f)})(t0)}
function confetti(n){
  const c=$('fx');c.width=innerWidth;c.height=innerHeight;c.style.display='block';const g=c.getContext('2d');
  const cols=['#00E676','#ffc24d','#4f8cff','#FF3B69','#f2f5fa'];
  const ps=Array.from({length:n||110},()=>({x:innerWidth/2+(Math.random()-.5)*120,y:innerHeight*.45,vx:(Math.random()-.5)*14,vy:-Math.random()*14-5,w:5+Math.random()*6,h:3+Math.random()*5,r:Math.random()*6,vr:(Math.random()-.5)*.4,c:cols[Math.random()*cols.length|0]}));
  let f=0;(function tick(){g.clearRect(0,0,c.width,c.height);ps.forEach(p=>{p.vy+=.35;p.x+=p.vx;p.y+=p.vy;p.vx*=.99;p.r+=p.vr;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.c;g.fillRect(-p.w/2,-p.h/2,p.w,p.h);g.restore()});
    if(++f<150)requestAnimationFrame(tick);else{g.clearRect(0,0,c.width,c.height);c.style.display='none'}})();
}
function field(label,id,ph,max){const f=el('div','f');const l=el('label','',label);l.htmlFor=id;const i=el('input');i.id=id;i.placeholder=ph||'';if(max)i.maxLength=max;i.autocomplete='off';f.append(l,i);return f}
function blobToDataUrl(b){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(b)})}

/* ===== API ===== */
async function call(method,path,body){
  try{
    const r=await fetch(path,{method,credentials:'same-origin',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
    let d={};try{d=await r.json()}catch(e){}
    if(r.status===401&&path!=='/api/logout'){location.href='/';return{ok:false,status:401,d}}
    return{ok:r.ok,status:r.status,d};
  }catch(e){return{ok:false,status:0,d:{error:'Sem ligação ao servidor.'}}}
}
const post=(p,b)=>call('POST',p,b||{}),get=p=>call('GET',p),put=(p,b)=>call('PUT',p,b),del=p=>call('DELETE',p);
async function safe(fn,msg){try{await fn();return true}catch(e){toast((e&&e.message)||msg||'Não consegui guardar. Tenta outra vez.');return false}}
const need=r=>{if(!r.ok)throw new Error(r.d.error||'Não consegui guardar. Tenta outra vez.');return r};

/* ===== dados (a API substitui o armazenamento do artefacto) ===== */
function repaint(){fillSettingsOnce();renderBanca();renderStrip();renderTodo();renderHist()}
async function loadAll(){
  const [s,t,a]=await Promise.all([get('/api/settings'),get('/api/trades'),get('/api/analyses')]);
  if(s.ok)S.settings=s.d.settings;if(t.ok)S.trades=t.d.trades;if(a.ok)S.analyses=a.d.analyses;repaint();
}
const store={settings:{async set(o){const r=need(await put('/api/settings',o));S.settings=r.d.settings;repaint()}}};
const tradesC={async add(o){need(await post('/api/trades',o));const r=await get('/api/trades');if(r.ok)S.trades=r.d.trades;repaint()},async del(id){need(await del('/api/trades/'+id));S.trades=S.trades.filter(x=>x.id!==id);repaint()}};
const analysesC={async add(o){need(await post('/api/analyses',o));const r=await get('/api/analyses');if(r.ok)S.analyses=r.d.analyses;renderHist();renderTodo()},async del(id){need(await del('/api/analyses/'+id));S.analyses=S.analyses.filter(x=>x.id!==id);renderHist();renderTodo()}};
const PK='kjs_prefs';
S.prefs=(()=>{try{return JSON.parse(localStorage.getItem(PK))||{}}catch(e){return{}}})();
async function savePrefs(p){S.prefs={...S.prefs,...p};try{localStorage.setItem(PK,JSON.stringify(S.prefs))}catch(e){}}
/* ===== ANALISAR ===== */
const opt={style:'day',rr:'2'};let blob=null,msgTimer=null;
const drop=$('drop'),file=$('file'),prev=$('prev'),imgbox=$('imgbox'),go_=$('runBtn'),err=$('err'),out=$('out'),statusEl=$('status');
function showErr(m){err.textContent=m;err.style.display=m?'block':'none'}
function segBind(id,key){$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;[...$(id).children].forEach(x=>x.classList.toggle('on',x===b));opt[key]=b.dataset.v})}
segBind('segStyle','style');segBind('segRR','rr');
async function setImage(f){
  if(!f||!f.type.startsWith('image/'))return;showErr('');
  try{const bmp=await createImageBitmap(f);const s=Math.min(1,1280/Math.max(bmp.width,bmp.height));const c=document.createElement('canvas');c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
    blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.82));prev.src=URL.createObjectURL(blob);imgbox.style.display='block';drop.style.display='none';go_.disabled=false}
  catch(e){showErr('Não consegui ler essa imagem. Tenta PNG ou JPG.')}
}
drop.onclick=()=>file.click();file.onchange=()=>setImage(file.files[0]);
$('rm').onclick=()=>{blob=null;imgbox.style.display='none';drop.style.display='block';chk();out.replaceChildren();file.value=''};
['dragover','dragenter'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.add('on')}));
['dragleave','drop'].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault();drop.classList.remove('on')}));
drop.addEventListener('drop',e=>setImage(e.dataTransfer.files[0]));
document.addEventListener('paste',e=>{if(S.tab!=='analisar')return;const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(it)setImage(it.getAsFile())});

function buildPrompt(){
  const st={scalp:'scalping (operações de minutos)',day:'day trade (operações de horas, dentro do dia)',swing:'swing trade (operações de dias)'}[opt.style];
  return `És um analista técnico profissional de mercados financeiros (forex, cripto, índices, ações). Analisa a imagem de gráfico fornecida e devolve um plano de trade rigoroso.

Contexto dado pelo utilizador (pode estar vazio): ativo="${$('asset').value||'n/d'}", timeframe="${$('tf').value||'n/d'}", estilo=${st}, risco/retorno mínimo=${opt.rr}.

Regras:
- Lê os preços SÓ a partir do eixo de preços e das etiquetas visíveis na imagem. Nunca inventes valores. Se o eixo não for legível, devolve legivel=false.
- Analisa: estrutura de mercado (HH/HL/LH/LL, BOS/CHoCH), tendência, suportes e resistências, zonas de oferta/procura, padrões de velas e de preço, e qualquer indicador visível (médias móveis, RSI, MACD, volume, Bollinger, etc.).
- Só dás COMPRAR ou VENDER com pelo menos 3 confluências independentes e risco/retorno >= ao mínimo pedido. Caso contrário o sinal é ESPERAR e explicas que condição concreta daria entrada.
- O stop loss deve ficar do lado invalidado da estrutura (além do último swing/zona relevante), não um valor arbitrário.
- A confiança (0-100) tem de ser honesta e conservadora: 80+ só em setups muito limpos. Se a imagem tem pouco contexto (poucas velas, sem timeframe), baixa a confiança e diz isso.
- Entradas em ordem a mercado usam o preço atual visível; entradas limite usam um nível de reteste.
- Frases curtas e diretas. Responde em português europeu.

Devolve APENAS JSON com este formato:
{"legivel":true,"problema_imagem":null,"ativo":"","timeframe":"","preco_atual":0,"sinal":"COMPRAR|VENDER|ESPERAR","confianca":0,"tipo_entrada":"mercado|limite|nenhuma","entrada":null,"stop_loss":null,"take_profits":[],"risco_retorno":null,"tendencia":"","estrutura":"","suportes":[],"resistencias":[],"padroes":[],"indicadores":[],"confluencias":[],"contra":[],"invalidacao":"","resumo":"","o_que_esperar":""}
Campos numéricos são números (sem texto). Se sinal=ESPERAR, entrada/stop/take_profits podem ser null/[].`;
}
function bx(title,arr,cls){const b=el('div','box '+(cls||''));b.append(el('h3','',title));const u=el('ul');(arr&&arr.length?arr:['—']).forEach(x=>u.append(el('li','',String(x))));b.append(u);return b}
function pc(cls,l,v){const d=el('div','pc '+cls);d.append(el('span','',l),el('b','mono',v));return d}
function ring(conf){const w=el('div','ring');const C=2*Math.PI*52;w.innerHTML='<svg width="118" height="118" viewBox="0 0 118 118"><circle class="bgc" cx="59" cy="59" r="52" fill="none" stroke-width="9"/><circle class="fg" cx="59" cy="59" r="52" fill="none" stroke-width="9"/></svg>';const fg=w.querySelector('.fg');fg.style.strokeDasharray=C;fg.style.strokeDashoffset=C;requestAnimationFrame(()=>requestAnimationFrame(()=>{fg.style.strokeDashoffset=C*(1-conf/100)}));const n=el('div','n');n.append(el('b','mono',conf+'%'),el('span','','CONFIANÇA'));w.append(n);return w}
function ladder(r){
  const L=[];const add=(n,p,c)=>{if(typeof p==='number'&&isFinite(p))L.push([n,p,c])};
  add('Preço',r.preco_atual,'#ffc24d');add('Entrada',r.entrada,'#4f8cff');add('Stop',r.stop_loss,'#FF3B69');
  (r.take_profits||[]).slice(0,3).forEach((t,k)=>add('TP'+(k+1),t,'#00E676'));
  (r.suportes||[]).slice(0,2).forEach(x=>add('Sup',x,'#8a95a8'));(r.resistencias||[]).slice(0,2).forEach(x=>add('Res',x,'#8a95a8'));
  if(L.length<2)return null;
  const hi=Math.max(...L.map(x=>x[1])),lo=Math.min(...L.map(x=>x[1])),span=(hi-lo)||1,y=p=>6+(hi-p)/span*88;
  const items=L.map(([n,p,c])=>({n,p,c,y:y(p)})).sort((a,b)=>a.y-b.y);let last=-99;items.forEach(i=>{i.ly=Math.max(i.y,last+6.5);last=i.ly});const over=last-97;if(over>0)items.forEach(i=>i.ly-=over);
  const w=el('div','lad');const en=L.find(x=>x[0]==='Entrada'),sl=L.find(x=>x[0]==='Stop'),tps=L.filter(x=>/^TP/.test(x[0]));
  const zone=(a,b,col)=>{const z=el('div','zone');z.style.cssText=`top:${Math.min(y(a),y(b))}%;height:${Math.abs(y(a)-y(b))}%;background:${col}`;w.append(z)};
  if(en&&sl)zone(en[1],sl[1],'#FF3B691f');if(en&&tps.length)zone(en[1],tps.reduce((a,b)=>Math.abs(b[1]-en[1])>Math.abs(a[1]-en[1])?b:a)[1],'#00E6761c');
  items.forEach(i=>{const ln=el('div','ln');ln.style.top=i.y+'%';ln.style.setProperty('--k',i.c);w.append(ln);const lb=el('div','lb');lb.style.top=i.ly+'%';lb.style.setProperty('--k',i.c);lb.append(el('em','mono',fmtP(i.p)),el('i','',i.n));w.append(lb)});
  return w;
}
function planText(r){const t=['KING JOTTA I.A · '+r.sinal,[r.ativo,r.timeframe].filter(Boolean).join(' ')];if(r.sinal!=='ESPERAR'){t.push('Entrada: '+fmtP(r.entrada),'Stop: '+fmtP(r.stop_loss));(r.take_profits||[]).forEach((x,i)=>t.push('TP'+(i+1)+': '+fmtP(x)));if(r.risco_retorno)t.push('R:R 1:'+fmtP(r.risco_retorno))}t.push('Confiança: '+(r.confianca||0)+'%');return t.filter(Boolean).join('\n')}

function render(r,imgUrl){
  out.replaceChildren();const res=el('div','res');out.append(res);
  if(r.legivel===false){const w=el('div','warnbox');w.append(el('b','','Imagem não utilizável'),el('p','',r.problema_imagem||'Não consegui ler o eixo de preços. Envia uma print mais nítida, com o eixo da direita visível.'));res.append(w);return}
  const sig=['COMPRAR','VENDER','ESPERAR'].includes(r.sinal)?r.sinal:'ESPERAR';const conf=Math.max(0,Math.min(100,Math.round(+r.confianca||0)));
  S.last=r;
  const sc=el('div','sigcard '+sig);sc.append(ring(conf));
  const tx=el('div','sigtxt');tx.append(el('div','tag',[r.ativo,r.timeframe].filter(Boolean).join(' · ')||'Análise do gráfico'),el('div','big',(sig==='COMPRAR'?'▲ ':sig==='VENDER'?'▼ ':'● ')+sig));
  if(r.estrategia_nome)tx.append(el('div','tag',r.estrategia_nome+' · '+(r.score||0)+' pts'));
  if(r.resumo)tx.append(el('p','',r.resumo));
  if(sig!=='ESPERAR'){const a=el('div','acts');
    const reg=el('button','btn sm','Registar trade');reg.onclick=()=>tradeSheet(r);
    const cp=el('button','btn sm ghost','Copiar plano');cp.onclick=async()=>{try{await navigator.clipboard.writeText(planText(r));cp.textContent='Copiado ✓'}catch(e){cp.textContent='Não deu'}setTimeout(()=>cp.textContent='Copiar plano',1800)};
    const cl=el('button','btn sm ghost','Calcular tamanho');cl.onclick=()=>{go('banca');fillCalc();$('cEntry').scrollIntoView({behavior:'smooth',block:'center'})};
    if(S.cloud){const sh=el('button','btn sm ghost','Partilhar no chat');sh.onclick=()=>shareSignal(r);a.append(reg,cl,sh,cp)}else a.append(reg,cl,cp);tx.append(a)}
  sc.append(tx);res.append(sc);
  if(sig!=='ESPERAR'){const g=el('div','plan');g.append(pc('en','Entrada'+(r.tipo_entrada&&r.tipo_entrada!=='nenhuma'?' · '+r.tipo_entrada:''),fmtP(r.entrada)),pc('sl','Stop loss',fmtP(r.stop_loss)));(r.take_profits||[]).slice(0,3).forEach((t,k)=>g.append(pc('tp','Take profit '+(k+1),fmtP(t))));g.append(pc('rr','Risco / retorno',r.risco_retorno?'1 : '+fmtP(r.risco_retorno):'—'));res.append(g)}
  else if(r.o_que_esperar){const w=el('div','wait');w.append(el('span','','O que esperar para entrar'),el('div','',r.o_que_esperar));res.append(w)}
  const vis=el('div','vis');const lad=sig!=='ESPERAR'?ladder(r):null;
  if(lad){const b=el('div','box');b.append(el('h3','','Mapa de níveis'),lad,el('div','note','Esquema proporcional aos preços lidos. Vermelho = risco, verde = alvo.'));vis.append(b)}
  const cc=candleChart(r);if(cc){const b=el('div','box');b.append(el('h3','','Gráfico analisado'),cc);vis.append(b)}else if(imgUrl){const b=el('div','box');b.append(el('h3','','Gráfico analisado'));const im=el('img','shot');im.src=imgUrl;im.alt='Gráfico analisado';b.append(im);vis.append(b)}
  if(vis.children.length){if(vis.children.length===1)vis.style.gridTemplateColumns='1fr';res.append(vis)}
  const two=el('div','vis');two.append(bx('Tendência e estrutura',[r.tendencia,r.estrutura].filter(Boolean)),bx('Padrões e indicadores',[...(r.padroes||[]),...(r.indicadores||[])]),bx('Confluências a favor',r.confluencias,'pro'),bx('Fatores contra e riscos',r.contra,'con'));res.append(two);
  if(r.invalidacao)res.append(bx('Invalidação do setup',[r.invalidacao]));
}
async function thumbOf(b){try{const bmp=await createImageBitmap(b);const s=180/bmp.width;const c=document.createElement('canvas');c.width=180;c.height=Math.round(bmp.height*s);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.55)}catch(e){return null}}
const MSGS=['A obter as velas reais…','A mapear suportes e resistências…','A testar as estratégias KJ…'];
const chk=()=>{go_.disabled=!(blob||($('asset').value.trim()&&$('tf').value.trim()))};
['input','change'].forEach(ev=>{$('asset').addEventListener(ev,chk);$('tf').addEventListener(ev,chk)});['chAsset','chTf'].forEach(id=>$(id).addEventListener('click',()=>setTimeout(chk,0)));setTimeout(chk,300);
function candleChart(r){
  const V=(r.velas||[]).slice(-45);if(V.length<5)return null;
  const W=360,H=210,P=8,R=44,lv=[...(r.suportes||[]).slice(0,2),...(r.resistencias||[]).slice(0,2)],ex=[r.entrada,r.stop_loss,...(r.take_profits||[]).slice(0,1)].filter(x=>typeof x==='number');
  const all=V.flatMap(x=>[x[2],x[3]]).concat([r.entrada,r.stop_loss].filter(x=>typeof x==='number'));let hi=Math.max(...all),lo=Math.min(...all);const pad=(hi-lo)*.06||1;hi+=pad;lo-=pad;
  const y=p=>P+(hi-p)/(hi-lo)*(H-2*P),n=V.length,cw=(W-R-P)/n,x=i=>P+i*cw+cw/2;
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block">`;
  const line=(p,c,t,d)=>{if(typeof p!=='number'||p<lo||p>hi)return;s+=`<line x1="${P}" x2="${W-R}" y1="${y(p).toFixed(1)}" y2="${y(p).toFixed(1)}" stroke="${c}" stroke-width="1" ${d?'stroke-dasharray="4 3"':''} opacity=".85"/><text x="${W-R+3}" y="${(y(p)+3).toFixed(1)}" fill="${c}" font-size="8.5" font-family="monospace">${t} ${fmtP(p)}</text>`};
  lv.forEach(p=>line(p,'#8a95a8','Nív',1));line(r.entrada,'#4f8cff','Ent');line(r.stop_loss,'#FF3B69','SL');(r.take_profits||[]).slice(0,1).forEach(p=>line(p,'#00E676','TP1'));
  V.forEach((c,i)=>{const up=c[4]>=c[1],col=up?'#00E676':'#FF3B69',top=y(Math.max(c[1],c[4])),bot=y(Math.min(c[1],c[4]));s+=`<line x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${y(c[2]).toFixed(1)}" y2="${y(c[3]).toFixed(1)}" stroke="${col}" stroke-width="1"/><rect x="${(x(i)-cw*.35).toFixed(1)}" y="${top.toFixed(1)}" width="${(cw*.7).toFixed(1)}" height="${Math.max(1,bot-top).toFixed(1)}" fill="${col}"/>`});
  const d=document.createElement('div');d.innerHTML=s+'</svg>';return d;
}
function thumbFromCandles(r){
  const V=(r.velas||[]).slice(-40);if(V.length<5)return null;const c=document.createElement('canvas');c.width=180;c.height=110;const g=c.getContext('2d');g.fillStyle='#10151f';g.fillRect(0,0,180,110);
  const hi=Math.max(...V.map(x=>x[2])),lo=Math.min(...V.map(x=>x[3])),y=p=>6+(hi-p)/((hi-lo)||1)*98,w=168/V.length;
  V.forEach((k,i)=>{g.strokeStyle=g.fillStyle=k[4]>=k[1]?'#00E676':'#FF3B69';const X=6+i*w+w/2;g.beginPath();g.moveTo(X,y(k[2]));g.lineTo(X,y(k[3]));g.stroke();const t=y(Math.max(k[1],k[4])),b=y(Math.min(k[1],k[4]));g.fillRect(X-w*.3,t,w*.6,Math.max(1,b-t))});
  return c.toDataURL('image/jpeg',0.7);
}
go_.onclick=async()=>{
  const asset=$('asset').value.trim(),tf=$('tf').value.trim(),my=blob;if(!my&&!(asset&&tf))return;
  showErr('');go_.disabled=true;go_.classList.add('busy');go_.textContent='A ANALISAR…';if(my)imgbox.classList.add('scan');
  const M=my?['A ler o eixo de preços…','A mapear suportes e resistências…','A testar as estratégias KJ…','A calcular entrada, stop e alvos…']:MSGS;
  let i=0;statusEl.textContent=M[0];msgTimer=setInterval(()=>{i=(i+1)%M.length;statusEl.textContent=M[i]},2000);
  try{
    const rr=my?await post('/api/analyze',{lang:(typeof kjLang==='function'?kjLang():'pt'),image:await blobToDataUrl(my),asset,tf,style:opt.style,rr:opt.rr}):await post('/api/signal',{asset,tf,style:opt.style,rr:opt.rr});
    if(!rr.ok){showErr(rr.d.error||'Falhou a análise. Tenta outra vez.');return}
    const r=rr.d.result;render(r,my?URL.createObjectURL(my):undefined);savePrefs({last:{asset,tf,style:opt.style,rr:opt.rr}});
    if(r.legivel!==false){const th=my?await thumbOf(my):thumbFromCandles(r);await safe(()=>analysesC.add({t:Date.now(),r:{...r,velas:undefined},thumb:th}))}
    out.scrollIntoView({behavior:'smooth'});
  }catch(e){showErr(e&&e.code==='rate_limited'?'Limite atingido. Tenta daqui a uns minutos.':'Falhou a análise'+(e&&e.message?': '+e.message:'')+'. Tenta outra vez.')}
  finally{clearInterval(msgTimer);statusEl.textContent='';imgbox.classList.remove('scan');go_.classList.remove('busy');go_.textContent='ANALISAR GRÁFICO';chk()}
};

/* ===== aviso, guarda diária e tiras ===== */
function renderNotice(){const n=$('notice');n.replaceChildren();if(S.notice&&S.notice.text){const d=el('div','notice');d.append(icoEl('horn',22),el('div','',S.notice.text));n.append(d)}}
function bankStats(){
  const st=S.settings;if(!st||!isFinite(+st.initial))return null;
  const tr=[...S.trades].sort((a,b)=>a.t-b.t);let bal=+st.initial,peak=bal,mdd=0,w=0,l=0,gp=0,gl=0;const curve=[{t:tr.length?tr[0].t-1:Date.now(),v:bal}];
  tr.forEach(x=>{bal+=x.pnl;curve.push({t:x.t,v:bal});if(bal>peak)peak=bal;if(peak>0)mdd=Math.max(mdd,(peak-bal)/peak*100);if(x.pnl>0){w++;gp+=x.pnl}else if(x.pnl<0){l++;gl-=x.pnl}});
  const sod=new Date();sod.setHours(0,0,0,0);const today=tr.filter(x=>x.t>=+sod).reduce((s,x)=>s+x.pnl,0);
  const base=bal-today,stopAmt=base*(+st.stop||0)/100,tgtAmt=base*(+st.target||0)/100;
  const state=stopAmt>0&&today<=-stopAmt?'stop':tgtAmt>0&&today>=tgtAmt?'target':'ok';
  return{bal,n:tr.length,w,l,wr:(w+l)?w/(w+l)*100:null,pf:gl>0?gp/gl:(gp>0?Infinity:null),mdd,today,base,stopAmt,tgtAmt,state,curve,pnl:bal-(+st.initial)};
}
function renderStrip(){
  const s=bankStats(),box=$('strip'),g=$('guard');box.replaceChildren();g.replaceChildren();
  if(!s){const d=el('div','notice');d.append(icoEl('wallet',22),el('div','','Configura a tua banca para teres limites diários e o tamanho certo de cada posição.'));const b=el('button','btn sm','Configurar');b.onclick=()=>go('banca');d.append(b);g.append(d);return}
  const k=(l,v,c)=>{const d=el('div','kp');d.append(el('span','',l),el('b','mono '+(c||''),v));return d};
  box.append(k('Banca',money(s.bal)),k('Hoje',sgn(s.today),s.today>0?'up':s.today<0?'dn':''),k('Win rate',s.wr==null?'—':Math.round(s.wr)+'%'));
  if(s.state==='stop'){const d=el('div','notice stop');d.append(icoEl('stop',22),el('div','','Stop diário atingido. Fecha a plataforma por hoje e volta amanhã com a cabeça fria.'));g.append(d)}
  else if(s.state==='target'){const d=el('div','notice tgt');d.append(icoEl('ok',22),el('div','','Meta diária atingida. Proteger o lucro também é uma decisão profissional.'));g.append(d)}
}

/* ===== BANCA ===== */
function fillSettingsOnce(){
  const c=$('setCard');if(c.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return;
  const st=S.settings;$('sInit').value=st?st.initial:'';$('sSym').value=st?st.sym:'€';$('sRisk').value=st?st.risk:1;$('sStop').value=st?st.stop:3;$('sTgt').value=st?st.target:5;$('setHint').textContent=st?'GUARDADO':'PRIMEIRO PASSO';
}
$('sSave').onclick=async()=>{
  const init=parseFloat($('sInit').value),risk=parseFloat($('sRisk').value),stop=parseFloat($('sStop').value),tgt=parseFloat($('sTgt').value);
  if(!(init>0)){toast('Indica a banca inicial.');return}
  if(!(risk>0&&risk<=100)){toast('Risco por trade inválido.');return}
  const r=await safe(()=>store.settings.set({initial:init,sym:$('sSym').value,risk,stop:isFinite(stop)?stop:0,target:isFinite(tgt)?tgt:0}));
  if(r)toast('Banca guardada ✓')
};
function chartSvg(curve){
  if(curve.length<2)return null;const W=340,H=150,P=12,vals=curve.map(c=>c.v),mn=Math.min(...vals),mx=Math.max(...vals),n=curve.length;
  const x=i=>P+i/(n-1)*(W-2*P),y=v=>H-P-(v-mn)/((mx-mn)||1)*(H-2*P);const pts=curve.map((c,i)=>x(i).toFixed(1)+','+y(c.v).toFixed(1));
  const up=vals[n-1]>=vals[0],col=up?'#00E676':'#FF3B69';
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block"><defs><linearGradient id="eg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs><path d="M${pts[0]} L${pts.join(' L')} L${x(n-1).toFixed(1)},${H-P} L${P},${H-P} Z" fill="url(#eg)"/><polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(n-1).toFixed(1)}" cy="${y(vals[n-1]).toFixed(1)}" r="4.5" fill="${col}"/></svg>`;
}
function renderBanca(){
  const s=bankStats();$('bankHero').hidden=!s;$('chartCard').hidden=!s;
  if(!s){$('stats').replaceChildren();renderTrades();renderCalc();return}
  const st=S.settings;
  $('bankSub').textContent='INICIAL '+money(+st.initial);countTo($('bankBal'),s.bal,money);
  const p=$('bankPnl');p.textContent=sgn(s.pnl)+' ('+(s.pnl>=0?'+':'')+(s.pnl/(+st.initial)*100).toFixed(1)+'%)';p.className='mono '+(s.pnl>0?'up':s.pnl<0?'dn':'');
  const t=$('todayPnl');t.textContent=sgn(s.today);t.className='mono '+(s.today>0?'up':s.today<0?'dn':'');
  const bar=$('todayBar');const pct=s.today>=0?(s.tgtAmt>0?Math.min(100,s.today/s.tgtAmt*100):0):(s.stopAmt>0?Math.min(100,-s.today/s.stopAmt*100):0);bar.style.width=pct+'%';bar.style.background=s.today>=0?'var(--em)':'var(--cr)';
  $('stopLbl').textContent='Stop −'+money(s.stopAmt);$('tgtLbl').textContent='Meta +'+money(s.tgtAmt);
  if(s.state==='target'&&S.lastState!=='target'&&S.entered&&S.tab==='banca')confetti(90);S.lastState=s.state;const ts=$('todayState');ts.replaceChildren();const b=el('span','bdg '+(s.state==='stop'?'no':s.state==='target'?'ad':'ok'),s.state==='stop'?'STOP DIÁRIO ATINGIDO':s.state==='target'?'META ATINGIDA':'DENTRO DOS LIMITES');ts.append(b);
  const cs=chartSvg(s.curve);$('chart').innerHTML=cs||'';if(!cs)$('chart').append(el('div','empty','Regista trades para veres a curva da banca.'));$('chartSub').textContent=s.n+' trades';
  const k=(l,v,c)=>{const d=el('div','kp');d.append(el('span','',l),el('b','mono '+(c||''),v));return d};const sb=$('stats');sb.replaceChildren();
  sb.append(k('Win rate',s.wr==null?'—':s.wr.toFixed(0)+'%'),k('Profit factor',s.pf==null?'—':s.pf===Infinity?'∞':s.pf.toFixed(2)),k('Drawdown máx.',s.mdd.toFixed(1)+'%',s.mdd>10?'dn':''),k('Ganhos/Perdas',s.w+' / '+s.l));
  renderTrades();renderCalc();
}
function renderTrades(){
  const l=$('tradeList');l.replaceChildren();
  if(!S.trades.length){l.append(el('div','empty','Ainda sem trades. Regista cada operação para a banca ficar sempre certa.'));return}
  S.trades.slice(0,30).forEach(x=>{
    const r=el('div','li');const res=x.pnl>0?'win':x.pnl<0?'loss':'be';r.append(el('div','tg '+res,x.side==='sell'?'SELL':'BUY'));
    const m=el('div');m.append(el('div','t1',(x.asset||'Trade')),el('div','t2',when(x.t)+(x.stake?' · risco '+money(x.stake):'')));r.append(m);
    const e=el('div');e.style.textAlign='right';const v=el('b','mono '+(x.pnl>0?'up':x.pnl<0?'dn':''),sgn(x.pnl));const d=el('button','x','');d.innerHTML=ic('x',14);d.title='Apagar';d.onclick=async()=>{if(confirmDel(d))await safe(()=>tradesC.del(x.id))};e.append(v,d);r.append(e);l.append(r)});
}
function confirmDel(b){if(b.dataset.c==='1')return true;b.dataset.c='1';b.textContent='Apagar?';setTimeout(()=>{b.dataset.c='';b.innerHTML=ic('x',14)},2500);return false}
function renderCalc(){
  const o=$('calcOut');const s=bankStats();o.replaceChildren();
  if(!s){o.append(el('div','empty','Define a banca primeiro para calcular o tamanho da posição.'));return}
  const risk=s.bal*(+S.settings.risk)/100,en=parseFloat($('cEntry').value),sl=parseFloat($('cStop').value);
  const g=el('div','plan');g.append(pc('en','Risco por trade',money(risk)));
  if(isFinite(en)&&isFinite(sl)&&en!==sl){const dist=Math.abs(en-sl);g.append(pc('tp','Tamanho (unidades)',(risk/dist).toLocaleString('pt-PT',{maximumFractionDigits:4})),pc('sl','Distância ao stop',(dist/en*100).toFixed(2)+'%'))}
  o.append(g);
}
['cEntry','cStop'].forEach(i=>$(i).addEventListener('input',renderCalc));
function fillCalc(){const r=S.last;if(!r||typeof r.entrada!=='number'){toast('Faz primeiro uma análise com sinal.');return}$('cEntry').value=r.entrada;$('cStop').value=r.stop_loss;renderCalc()}
$('calcFill').onclick=fillCalc;

/* folha para registar trade */
function openSheet(build){const s=$('sheet');s.replaceChildren();build(s);$('sheetbg').classList.add('on')}
function closeSheet(){$('sheetbg').classList.remove('on')}
$('sheetbg').addEventListener('click',e=>{if(e.target.id==='sheetbg')closeSheet()});
function tradeSheet(r){
  const bs=bankStats();const riskAmt=bs?bs.bal*(+S.settings.risk)/100:'';let side=r&&r.sinal==='VENDER'?'sell':'buy';
  openSheet(s=>{
    s.append(el('h3','','Registar trade'));
    s.append(field('Ativo','tAsset','EURUSD',20));$('tAsset').value=(r&&r.ativo)||'';
    const sf=el('div','f');sf.style.margin='12px 0';sf.append(el('label','','Direção'));const sg=el('div','seg');
    const b1=el('button','on','Compra'),b2=el('button','','Venda');const sync=()=>{b1.className=side==='buy'?'on':'';b2.className=side==='sell'?'on r':''};sync();b1.onclick=()=>{side='buy';sync()};b2.onclick=()=>{side='sell';sync()};sg.append(b1,b2);sf.append(sg);s.append(sf);
    const row=el('div','row2');const f1=el('div','f');f1.append(el('label','','Risco (em jogo)'),Object.assign(el('input'),{id:'tStake',type:'number',inputMode:'decimal',step:'any',value:riskAmt?(+riskAmt).toFixed(2):''}));
    const f2=el('div','f');f2.append(el('label','','Resultado (+/−)'),Object.assign(el('input'),{id:'tPnl',type:'number',inputMode:'decimal',step:'any',placeholder:'ex: 25 ou -10'}));row.append(f1,f2);s.append(row);
    s.append(el('div','note','Põe o resultado real da operação: positivo se ganhaste, negativo se perdeste.'));
    const b=el('button','btn full','GUARDAR TRADE');b.style.marginTop='14px';
    b.onclick=async()=>{const pnl=parseFloat($('tPnl').value);if(!isFinite(pnl)){toast('Indica o resultado da operação.');return}
      b.disabled=true;const ok=await safe(()=>tradesC.add({t:Date.now(),asset:$('tAsset').value.trim(),side,stake:parseFloat($('tStake').value)||0,pnl}));b.disabled=false;if(ok){closeSheet();toast('Trade registado ✓')}};
    s.append(b);
  });
}
$('addTrade').onclick=()=>tradeSheet(null);

/* ===== HISTÓRICO ===== */
function renderHist(){
  const l=$('histList');l.replaceChildren();
  if(!S.analyses.length){l.append(el('div','empty','As tuas análises ficam guardadas aqui.'));return}
  S.analyses.forEach(it=>{
    const r=it.r||{};const row=el('div','li hist-i');const im=el('img');if(typeof it.thumb==='string'&&it.thumb.startsWith('data:image/'))im.src=it.thumb;im.alt='';row.append(im);
    const m=el('div');m.append(el('div','t1',(r.sinal||'—')+(r.sinal&&r.sinal!=='ESPERAR'?' · '+fmtP(r.entrada):'')),el('div','t2',[r.ativo,r.timeframe].filter(Boolean).join(' · ')+((r.ativo||r.timeframe)?' · ':'')+when(it.t)+' · '+(r.confianca||0)+'%'));
    m.firstChild.style.color=r.sinal==='COMPRAR'?'var(--em)':r.sinal==='VENDER'?'var(--cr)':'var(--am)';row.append(m);
    const d=el('button','x','');d.innerHTML=ic('x',14);d.onclick=async e=>{e.stopPropagation();if(confirmDel(d))await safe(()=>analysesC.del(it.id))};row.append(d);
    row.onclick=()=>{go('analisar');render(r,it.thumb);out.scrollIntoView({behavior:'smooth'})};l.append(row);
  });
}


/* ===== atalhos, última escolha e primeiros passos ===== */
function chipsFor(id,inpId,list){const box=$(id);list.forEach(v=>{const b=el('button','',v);b.type='button';b.onclick=()=>{const i=$(inpId);i.value=i.value===v?'':v;sync()};box.append(b)});const sync=()=>[...box.children].forEach(b=>b.classList.toggle('on',b.textContent===$(inpId).value.trim()));$(inpId).addEventListener('input',sync);return sync}
const syncA=chipsFor('chAsset','asset',['EURUSD','GBPUSD','XAUUSD','BTCUSDT','NAS100','US30']),syncT=chipsFor('chTf','tf',['1m','5m','15m','1h','4h','1D']);
function applyLast(){const l=S.prefs.last;if(!l)return;if(l.asset)$('asset').value=l.asset;if(l.tf)$('tf').value=l.tf;['segStyle','segRR'].forEach((id,i)=>{const v=i?l.rr:l.style;if(!v)return;[...$(id).children].forEach(x=>x.classList.toggle('on',x.dataset.v===v));opt[i?'rr':'style']=v});syncA();syncT()}
function renderTodo(){
  const b=$('todo');b.replaceChildren();if(S.prefs.tip)return;
  const items=[['Configurar a banca',!!S.settings,'banca'],['Fazer a primeira análise',S.analyses.length>0,'analisar'],['Registar um trade',S.trades.length>0,'banca']];
  if(S.cloud)items.push(['Personalizar o perfil',!!(S.prof&&S.prof.av&&S.prof.av!=='👤'),'perfil']);
  const done=items.filter(x=>x[1]).length;if(done===items.length&&!S.todoShown)return;S.todoShown=true;
  const c=el('div','todo');const h=el('h3');h.append(el('span','','Primeiros passos · '+done+'/'+items.length));const x=el('button','','Esconder');x.onclick=()=>{savePrefs({tip:true});renderTodo()};h.append(x);
  const p=el('div','pbar');const i=el('i');i.style.width=(done/items.length*100)+'%';p.append(i);c.append(h,p);
  items.forEach(([t,ok,k])=>{const d=el('div','td'+(ok?' ok':''));d.append(el('i','',ok?'✓':''),document.createTextNode(t));if(!ok)d.onclick=()=>go(k);c.append(d)});
  b.append(c);
}


/* ===== navegação ===== */
const NAV=[['analisar','Analisar'],['banca','Banca'],['hist','Histórico'],['chat','Chat'],['perfil','Perfil']];
function buildNav(){
  const n=$('nav');n.replaceChildren();n.append(el('div','pill'));
  const items=S.user&&S.user.role==='admin'?[...NAV.slice(0,4),['admin','Admin'],NAV[4]]:NAV;items.forEach(([k,l])=>{const b=el('button');b.dataset.k=k;b.innerHTML='<svg viewBox="0 0 24 24">'+ICON[k]+'</svg>';b.append(l);b.onclick=()=>go(k);n.append(b)});
  addEventListener('resize',movePill);
  buildTop(items);
}
function buildTop(items){const t=$('tnav');if(!t)return;t.replaceChildren();items.forEach(([k,l])=>{const a=el('a');a.href='#';a.dataset.k=k;a.textContent=l;a.onclick=e=>{e.preventDefault();go(k)};if(S.tab===k)a.classList.add('on');t.append(a)})}
function movePill(){const b=document.querySelector('#nav button.on'),p=document.querySelector('#nav .pill');if(!b||!p)return;p.style.left=b.offsetLeft+'px';p.style.width=b.offsetWidth+'px'}
function go(k){
  S.tab=k;
  document.querySelectorAll('.scr').forEach(s=>s.classList.toggle('on',s.id==='s-'+k));
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.k===k));
  document.querySelectorAll('#tnav a').forEach(a=>a.classList.toggle('on',a.dataset.k===k));
  movePill();if(k==='perfil')renderPerfil();if(k==='chat'){chatUnread(false);const l=document.getElementById('chatList');if(l)l.scrollTop=l.scrollHeight}if(k==='admin')renderAdmin();window.scrollTo({top:0});
}

/* ===== perfil, password e terminar sessão ===== */
function initials(n){return (n||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase()}
function avatar(name,size,u){const a=el('div','av',initials(name));a.style.setProperty('--s',size+'px');a.style.fontSize=(size*.4)+'px';a.style.fontWeight='800';a.style.background='linear-gradient(135deg,#00E67655,#00E67618)';a.style.border='1px solid #00E67688';
  if(u&&u.av){const i=new Image();i.src='/api/avatar/'+(u.id||u.user_id)+'?v='+u.av;i.alt='';i.className='avimg';i.onload=()=>{a.textContent='';a.style.background='none';a.append(i)};}
  return a}
function paintChip(){const c=$('chip');c.replaceChildren();c.append(avatar(S.user.name,26,S.user),el('span','',S.user.name.split(' ')[0]));c.onclick=()=>go('perfil')}
async function logout(all){
  const r=await post(all?'/api/logout-all':'/api/logout');
  document.body.style.transition='opacity .35s';document.body.style.opacity='0';
  setTimeout(()=>{location.href='/'},350);
}
function renderPerfil(){
  const h=$('s-perfil');h.replaceChildren();const u=S.user;
  const top=el('div','cd');const tp=el('div','pad');const pf=el('div','pf');pf.append(avatar(u.name,64,u));const m=el('div');m.append(el('b','',u.name),el('span','',u.email),el('span','bdg '+(u.role==='admin'?'ad':'ok'),u.role==='admin'?'ADMIN':'MEMBRO'));m.children[1].style.cssText='display:block;color:var(--mu);font-size:13px';m.children[2].style.marginTop='4px';pf.append(m);tp.append(pf);
  const pr=el('div','phrow');const fi=el('input');fi.type='file';fi.accept='image/*';fi.hidden=true;
  const bt=el('button','btn sm ghost','');bt.innerHTML=ic('user',16)+' Mudar foto';bt.onclick=()=>fi.click();
  const bd=el('button','btn sm ghost','Remover foto');bd.style.display=u.av?'':'none';
  fi.onchange=async()=>{const f=fi.files&&fi.files[0];if(!f)return;bt.disabled=true;
    try{const bmp=await createImageBitmap(f);const S2=320,sq=Math.min(bmp.width,bmp.height);const c=document.createElement('canvas');c.width=c.height=S2;
      c.getContext('2d').drawImage(bmp,(bmp.width-sq)/2,(bmp.height-sq)/2,sq,sq,0,0,S2,S2);
      const r=await put('/api/profile/avatar',{image:c.toDataURL('image/jpeg',0.86)});
      if(!r.ok){toast(r.d.error||'Não consegui guardar a foto.')}else{S.user=r.d.user;paintChip();renderPerfil();toast('Foto atualizada ✓')}}
    catch(e){toast('Não consegui ler essa imagem.')}bt.disabled=false;fi.value=''};
  bd.onclick=async()=>{const r=await del('/api/profile/avatar');if(r.ok){S.user=r.d.user;paintChip();renderPerfil();toast('Foto removida')}};
  pr.append(bt,bd,fi);tp.append(pr);top.append(tp);

  const ed=el('div','cd');const eh=el('div','cd-h');eh.append(el('b','','Dados da conta'));ed.append(eh);
  const eb=el('div','pad');const nf=field('Nome','pfName','',40);nf.querySelector('input').value=u.name;eb.append(nf);
  const sv=el('button','btn full','GUARDAR NOME');sv.style.marginTop='14px';
  sv.onclick=async()=>{const n=$('pfName').value.trim();if(n.length<2){toast('O nome precisa de 2 letras.');return}sv.disabled=true;const r=await put('/api/profile',{name:n});sv.disabled=false;if(!r.ok){toast(r.d.error||'Não consegui guardar.');return}S.user=r.d.user;paintChip();{const h=$('hello');h.textContent='Olá, '+S.user.name.split(' ')[0]+' ';h.append(icoEl('hand',24,'hello-w'))};renderPerfil();toast('Nome guardado ✓')};
  eb.append(sv);ed.append(eb);

  const pw=el('div','cd');const ph=el('div','cd-h');ph.append(el('b','','Mudar password'));pw.append(ph);
  const pb=el('div','pad');const f1=field('Password atual','pwCur');const f2=field('Nova password (8+, letras e número)','pwNew');f2.style.marginTop='12px';
  f1.querySelector('input').type='password';f2.querySelector('input').type='password';f1.querySelector('input').autocomplete='current-password';f2.querySelector('input').autocomplete='new-password';
  const b2=el('button','btn full','ATUALIZAR PASSWORD');b2.style.marginTop='14px';
  b2.onclick=async()=>{b2.disabled=true;const r=await post('/api/password',{current:$('pwCur').value,next:$('pwNew').value});b2.disabled=false;if(!r.ok){toast(r.d.error||'Não consegui mudar.');return}$('pwCur').value=$('pwNew').value='';toast('Password atualizada ✓ (outras sessões terminadas)')};
  pb.append(f1,f2,b2);pw.append(pb);

  const ss=el('div','cd');const sh=el('div','cd-h');sh.append(el('b','','Sessão'));ss.append(sh);const sb=el('div','pad');
  const o1=el('button','btn full ghost','Terminar sessão');o1.onclick=()=>logout(false);
  const o2=el('button','btn full ghost','Terminar sessão em todos os dispositivos');o2.style.cssText='margin-top:10px;color:var(--cr)';o2.onclick=()=>logout(true);
  sb.append(o1,o2);ss.append(sb);

  const dt=el('div','cd');const dh=el('div','cd-h');dh.append(el('b','','Dados'),el('span','','GUARDADOS NA TUA CONTA'));dt.append(dh);const dbx=el('div','pad');
  const r1=el('div','row-i');const t1=el('div');t1.append(el('b','','Copiar trades (CSV)'),el('span','',S.trades.length+' trades registados'));const c1=el('button','btn sm ghost','Copiar');
  c1.onclick=async()=>{if(!S.trades.length){toast('Ainda não tens trades.');return}const csv='data,ativo,direcao,risco,resultado\n'+[...S.trades].sort((a,b)=>a.t-b.t).map(x=>[new Date(x.t).toISOString(),(x.asset||'').replace(/[",\n]/g,' '),x.side,x.stake||0,x.pnl].join(',')).join('\n');try{await navigator.clipboard.writeText(csv);toast('CSV copiado ✓')}catch(e){toast('Não consegui copiar.')}};
  r1.append(t1,c1);dbx.append(r1);dt.append(dbx);
  h.append(top,ed,pw,dt,ss);
}

/* ===== arranque ===== */
(async function start(){
  const r=await get('/api/me');if(!r.ok)return;S.user=r.d.user;
  $('logo').innerHTML=crownSvg();$('logo').onclick=()=>{const l=$('logo');l.classList.remove('pop');void l.offsetWidth;l.classList.add('pop')};
  {const h=$('hello');h.textContent='Olá, '+S.user.name.split(' ')[0]+' ';h.append(icoEl('hand',24,'hello-w'))};
  paintChip();buildNav();applyLast();startChat();go('analisar');await loadAll();{const n=await get('/api/notice');if(n.ok&&n.d.text){S.notice={text:n.d.text};renderNotice()}}
})();
