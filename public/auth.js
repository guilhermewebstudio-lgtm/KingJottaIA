const $ = (id) => document.getElementById(id);
$('heroCrown').innerHTML = crownImg({big:true});
document.querySelectorAll('[data-ic]').forEach(e=>e.innerHTML=ic(e.dataset.ic,e.classList.contains('mail')?54:24));
$('swCrown').innerHTML = crownImg({stars:10});
tilt3d();

/* ---------- fundo animado de velas ---------- */
(function bg() {
  const c = $('bg'), g = c.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let W, H, dpr, candles = [], ma = [], x0 = 0;
  const CW = 16, GAP = 7, STEP = CW + GAP;
  let price = 0, vol = 0;
  function next() {
    const o = price, drift = Math.sin(candles.length / 23) * 0.35;
    vol = vol * 0.8 + (Math.random() - 0.5) * 7;
    const cl = o + vol + drift * 3;
    const hi = Math.max(o, cl) + Math.random() * 6, lo = Math.min(o, cl) - Math.random() * 6;
    price = cl;
    return { o, c: cl, h: hi, l: lo };
  }
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; c.width = W * dpr; c.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const need = Math.ceil(W / STEP) + 6;
    if (!candles.length) price = 0;
    while (candles.length < need) candles.push(next());
  }
  addEventListener('resize', size); size();
  function draw() {
    g.clearRect(0, 0, W, H);
    // grelha
    g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 1;
    for (let x = (-x0 % 80); x < W; x += 80) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let y = 0; y < H; y += 80) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    const vis = candles.slice(0, Math.ceil(W / STEP) + 3);
    const mn = Math.min(...vis.map((k) => k.l)), mx = Math.max(...vis.map((k) => k.h));
    const top = H * 0.18, bot = H * 0.82, sc = (bot - top) / ((mx - mn) || 1);
    const Y = (p) => bot - (p - mn) * sc;
    const pts = [];
    vis.forEach((k, i) => {
      const x = i * STEP - (x0 % STEP), up = k.c >= k.o, col = up ? '0,230,118' : '255,59,105';
      g.strokeStyle = `rgba(${col},.30)`; g.fillStyle = `rgba(${col},.16)`;
      g.beginPath(); g.moveTo(x + CW / 2, Y(k.h)); g.lineTo(x + CW / 2, Y(k.l)); g.stroke();
      const t = Math.min(Y(k.o), Y(k.c)), h = Math.max(2, Math.abs(Y(k.o) - Y(k.c)));
      g.fillRect(x, t, CW, h); g.strokeRect(x + .5, t + .5, CW - 1, h - 1);
      pts.push([x + CW / 2, Y(k.c)]);
    });
    // linha brilhante (média)
    const sm = pts.map((p, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 6); j <= i; j++) { s += pts[j][1]; n++; } return [p[0], s / n]; });
    g.lineWidth = 2.2; g.strokeStyle = 'rgba(79,140,255,.55)'; g.shadowColor = 'rgba(79,140,255,.8)'; g.shadowBlur = 14;
    g.beginPath(); sm.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); g.shadowBlur = 0;
    const last = sm[sm.length - 8]; if (last) { g.fillStyle = 'rgba(79,140,255,.9)'; g.beginPath(); g.arc(last[0], last[1], 4, 0, 7); g.fill(); }
  }
  let last = performance.now();
  function tick(t) {
    const dt = Math.min(50, t - last); last = t;
    x0 += dt * 0.018;
    while (x0 >= STEP) { x0 -= STEP; candles.shift(); candles.push(next()); }
    draw(); if (!reduce) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();

/* ---------- ajudas ---------- */
async function api(path, body) {
  try {
    const r = await fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    let d = {}; try { d = await r.json(); } catch (e) {}
    return { ok: r.ok, status: r.status, d };
  } catch (e) { return { ok: false, status: 0, d: { error: 'Sem ligação ao servidor. Verifica a internet e tenta outra vez.' } }; }
}
function say(id, kind, text) { const a = $(id); a.className = 'alert' + (text ? ' on ' + kind : ''); a.textContent = text || ''; }
function bad(inputId, text) { const f = $(inputId).closest('.fld'); f.classList.remove('bad'); void f.offsetWidth; f.classList.add('bad'); f.querySelector('.em').textContent = text; $(inputId).focus(); }
function clearBad(form) { form.querySelectorAll('.fld').forEach((f) => f.classList.remove('bad')); }
document.addEventListener('input', (e) => { const f = e.target.closest && e.target.closest('.fld'); if (f) f.classList.remove('bad'); });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function pwProblem(p) { if (p.length < 8) return 'Pelo menos 8 caracteres.'; if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Usa letras e pelo menos um número.'; return ''; }
function busy(btn, on, label) { btn.disabled = on; btn.classList.toggle('busy', on); if (label) btn.dataset.l = btn.dataset.l || btn.textContent; btn.textContent = on ? (label || 'A PROCESSAR…') : (btn.dataset.l || btn.textContent); }
function strength(id, barId) {
  const bar = $(barId), is = bar.querySelectorAll('i'), sp = bar.querySelector('span');
  $(id).addEventListener('input', () => {
    const p = $(id).value; let s = 0;
    if (p.length >= 8) s++; if (p.length >= 12) s++; if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++; if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
    if (!p) s = 0;
    const col = ['#212a3b', '#FF3B69', '#ffc24d', '#4f8cff', '#00E676'][s];
    is.forEach((x, i) => (x.style.background = i < s ? col : '#212a3b'));
    sp.textContent = p ? ['', 'FRACA', 'OK', 'BOA', 'FORTE'][s] : ''; sp.style.color = col;
  });
}
strength('rPass', 'rStr'); strength('nPass', 'nStr');
document.querySelectorAll('[data-eye]').forEach((b) => (b.onclick = () => { const i = $(b.dataset.eye); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.textContent = show ? 'ESCONDER' : 'VER'; }));

/* ---------- vistas ---------- */
const views = { main: $('vMain'), forgot: $('vForgot'), reset: $('vReset'), done: $('vDone') };
function show(v) { Object.entries(views).forEach(([k, el]) => el.classList.toggle('on', k === v)); }
document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => { show(b.dataset.go); if (b.dataset.go === 'main') { $('forgotForm').hidden = false; $('forgotDone').hidden = true; } }));
function tab(t) {
  const reg = t === 'register';
  $('tabs').classList.toggle('r', reg);
  $('tabs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.t === t));
  $('fLogin').hidden = reg; $('fReg').hidden = !reg; say('msg');
  document.title = 'KING JOTTA I.A · ' + (reg ? 'Criar conta' : 'Entrar');
}
$('tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) tab(b.dataset.t); });
$('toForgot').onclick = () => { $('fEmail').value = $('lEmail').value; show('forgot'); };

function enterApp() { $('sw').classList.add('on'); setTimeout(() => (location.href = '/app'), 1300); }

/* ---------- entrar ---------- */
$('fLogin').addEventListener('submit', async (e) => {
  e.preventDefault(); clearBad($('fLogin')); say('msg');
  const email = $('lEmail').value.trim(), password = $('lPass').value;
  if (!EMAIL_RE.test(email)) return bad('lEmail', 'Escreve um email válido.');
  if (!password) return bad('lPass', 'Escreve a tua password.');
  busy($('bLogin'), true, 'A ENTRAR…');
  const r = await api('/api/login', { email, password });
  if (r.ok) return enterApp();
  busy($('bLogin'), false); say('msg', 'err', r.d.error || 'Não consegui entrar.');
});

/* ---------- criar conta ---------- */
$('fReg').addEventListener('submit', async (e) => {
  e.preventDefault(); clearBad($('fReg')); say('msg');
  const name = $('rName').value.trim(), email = $('rEmail').value.trim(), p = $('rPass').value;
  if (name.length < 2) return bad('rName', 'Escreve o teu nome.');
  if (!EMAIL_RE.test(email)) return bad('rEmail', 'Escreve um email válido.');
  const pp = pwProblem(p); if (pp) return bad('rPass', pp);
  if (p !== $('rPass2').value) return bad('rPass2', 'As passwords não coincidem.');
  busy($('bReg'), true, 'A CRIAR CONTA…');
  const r = await api('/api/register', { name, email, password: p });
  if (r.ok) return enterApp();
  busy($('bReg'), false);
  if (r.d.field && { name: 'rName', email: 'rEmail', password: 'rPass' }[r.d.field]) bad({ name: 'rName', email: 'rEmail', password: 'rPass' }[r.d.field], r.d.error);
  else say('msg', 'err', r.d.error || 'Não consegui criar a conta.');
});

/* ---------- esqueci a password ---------- */
$('fForgot').addEventListener('submit', async (e) => {
  e.preventDefault(); clearBad($('fForgot')); say('msgF');
  const email = $('fEmail').value.trim();
  if (!EMAIL_RE.test(email)) return bad('fEmail', 'Escreve um email válido.');
  busy($('bForgot'), true, 'A ENVIAR…');
  const r = await api('/api/forgot', { email });
  busy($('bForgot'), false);
  if (r.status === 429 || (!r.ok && r.status === 0)) return say('msgF', 'err', r.d.error);
  $('sentTo').textContent = email; $('forgotForm').hidden = true; $('forgotDone').hidden = false;
});

/* ---------- link do email: nova password ---------- */
let resetToken = '';
if (location.pathname === '/reset') {
  resetToken = new URLSearchParams(location.search).get('token') || '';
  history.replaceState(null, '', '/reset'); // tira o token do endereço
  show('reset'); document.title = 'KING JOTTA I.A · Nova password';
  if (!resetToken) { say('msgR', 'err', 'Este link não é válido. Pede um novo em "Esqueci a password".'); $('bReset').disabled = true; }
}
$('fReset').addEventListener('submit', async (e) => {
  e.preventDefault(); clearBad($('fReset')); say('msgR');
  const p = $('nPass').value; const pp = pwProblem(p); if (pp) return bad('nPass', pp);
  if (p !== $('nPass2').value) return bad('nPass2', 'As passwords não coincidem.');
  busy($('bReset'), true, 'A GUARDAR…');
  const r = await api('/api/reset', { token: resetToken, password: p });
  busy($('bReset'), false);
  if (!r.ok) return say('msgR', 'err', r.d.error || 'Não consegui guardar.');
  $('doneT').textContent = 'Password alterada'; $('doneP').textContent = 'Por segurança terminámos todas as sessões antigas. Entra com a nova password.';
  $('doneB').onclick = () => (location.href = '/'); show('done');
});

/* ---- cabeçalho: ligações e janelas ---- */
(function(){
  const M={
   how:{pt:['Como funciona',['1. Envia a print','Tira uma captura do teu gráfico, com o eixo de preços visível, e larga-a na app.'],['2. A IA lê o gráfico','Estrutura, níveis, padrões e indicadores, aplicados às nossas estratégias KJ.'],['3. Recebes o plano','Entrada, stop loss e alvos com as razões, e só se o risco/retorno compensar.']],
        en:['How it works',['1. Send the screenshot','Take a screenshot of your chart, with the price axis visible, and drop it in the app.'],['2. The AI reads the chart','Structure, levels, patterns and indicators, applied to our KJ strategies.'],['3. Get your plan','Entry, stop loss and targets with the reasons, and only if the risk/reward is worth it.']],
        es:['Cómo funciona',['1. Envía la captura','Haz una captura de tu gráfico, con el eje de precios visible, y súbela a la app.'],['2. La IA lee el gráfico','Estructura, niveles, patrones e indicadores, aplicados a nuestras estrategias KJ.'],['3. Recibes el plan','Entrada, stop loss y objetivos con las razones, y solo si el riesgo/beneficio compensa.']],
        fr:['Comment ça marche',['1. Envoie la capture',"Fais une capture de ton graphique, avec l'axe des prix visible, et dépose-la dans l'app."],["2. L'IA lit le graphique",'Structure, niveaux, modèles et indicateurs, appliqués à nos stratégies KJ.'],['3. Reçois ton plan',"Entrée, stop loss et objectifs avec les raisons, et seulement si le risque/gain en vaut la peine."]]},
   strat:{pt:['Estratégias KING JOTTA',['KJ1 · Pullback de Tendência','Entrada no recuo a um nível, a favor da tendência, com vela de confirmação.'],['KJ2 · Reteste de Rompimento','Rompimento com fecho claro e reteste do nível que mudou de papel.'],['KJ3 · Rejeição em Nível','Zona forte com vários toques e rejeição clara da vela.'],['KJ4 · Falso Rompimento','O preço fura um extremo óbvio e volta para dentro do nível.']],
        en:['KING JOTTA strategies',['KJ1 · Trend Pullback','Entry on a pullback to a level, with the trend, after a confirmation candle.'],['KJ2 · Breakout Retest','A clean-close breakout and a retest of the level that flipped roles.'],['KJ3 · Level Rejection','A strong zone with several touches and a clear candle rejection.'],['KJ4 · False Breakout','Price pokes through an obvious extreme and closes back inside the level.']],
        es:['Estrategias KING JOTTA',['KJ1 · Pullback de Tendencia','Entrada en el retroceso a un nivel, a favor de la tendencia, con vela de confirmación.'],['KJ2 · Retest de Ruptura','Ruptura con cierre claro y retest del nivel que cambió de papel.'],['KJ3 · Rechazo en Nivel','Zona fuerte con varios toques y rechazo claro de la vela.'],['KJ4 · Falsa Ruptura','El precio perfora un extremo obvio y vuelve dentro del nivel.']],
        fr:['Stratégies KING JOTTA',['KJ1 · Pullback de tendance',"Entrée sur un repli vers un niveau, dans le sens de la tendance, avec bougie de confirmation."],['KJ2 · Retest de cassure',"Cassure avec clôture nette et retest du niveau qui a changé de rôle."],['KJ3 · Rejet sur un niveau',"Zone forte avec plusieurs touches et rejet net de la bougie."],['KJ4 · Fausse cassure',"Le prix perce un extrême évident puis referme à l'intérieur du niveau."]]}};
  const mdl=document.getElementById('mdl'),body=document.getElementById('mdlBody');
  const open=k=>{const d=M[k][kjLang()]||M[k].pt;body.replaceChildren();const h=document.createElement('h3');h.textContent=d[0];body.append(h);
    d.slice(1).forEach(([t,x])=>{const c=document.createElement('div');c.className='mi';const b=document.createElement('b');b.textContent=t;const p=document.createElement('p');p.textContent=x;c.append(b,p);body.append(c)});mdl.classList.add('on')};
  const close=()=>mdl.classList.remove('on');
  document.querySelectorAll('.tnav a').forEach(a=>a.onclick=e=>{e.preventDefault();const k=a.dataset.m;if(k==='feat'){const f=document.querySelector('.feat');if(f&&f.offsetParent){f.scrollIntoView({behavior:'smooth',block:'center'});f.classList.add('flash');setTimeout(()=>f.classList.remove('flash'),1600)}else open('how')}else open(k)});
  document.getElementById('mdlX').onclick=close;mdl.addEventListener('click',e=>{if(e.target===mdl)close()});addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  const goTab=t=>{show('main');tab(t);document.querySelector('.card,.panel,#tabs')?.scrollIntoView({behavior:'smooth',block:'center'})};
  document.getElementById('topIn').onclick=()=>goTab('login');document.getElementById('topUp').onclick=()=>goTab('register');
})();
