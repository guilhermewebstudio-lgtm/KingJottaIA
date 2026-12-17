const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { sendMail, resetEmail } = require('./mailer');

const PORT = +process.env.PORT || 3000;
const PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const BASE_URL = (process.env.BASE_URL || '').replace(/\/$/, '');
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const RESET_MINUTES = 60;
const SESSION_DAYS = 30;
const COOKIE = 'kj_sid';

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new Database(path.join(DATA_DIR, 'kj.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, pass_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user', created_at INTEGER NOT NULL, last_login INTEGER);
CREATE TABLE IF NOT EXISTS sessions(
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, ua TEXT);
CREATE TABLE IF NOT EXISTS resets(
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS chat(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, json TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS trades(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  t INTEGER NOT NULL, asset TEXT, side TEXT, stake REAL, pnl REAL NOT NULL);
CREATE TABLE IF NOT EXISTS analyses(
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  t INTEGER NOT NULL, r TEXT NOT NULL, thumb TEXT);
CREATE INDEX IF NOT EXISTS ix_trades ON trades(user_id,t);
CREATE INDEX IF NOT EXISTS ix_an ON analyses(user_id,t);
`);

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const now = () => Date.now();
// hash falso para gastar o mesmo tempo quando o email não existe (evita enumeração por tempo)
const DUMMY = bcrypt.hashSync('dummy-password-for-timing', 12);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (PROD) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});
app.use(express.json({ limit: '9mb' }));

/* ---------- utilidades ---------- */
function parseCookies(req) {
  const o = {};
  (req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return o;
}
function setSessionCookie(res, token) {
  const parts = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${SESSION_DAYS * 86400}`];
  if (PROD) parts.push('Secure');
  res.append('Set-Cookie', parts.join('; '));
}
function clearSessionCookie(res) {
  res.append('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${PROD ? '; Secure' : ''}`);
}
function createSession(res, userId, req) {
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions(id,user_id,created_at,expires_at,ua) VALUES(?,?,?,?,?)').run(
    sha(token), userId, now(), now() + SESSION_DAYS * 864e5, String(req.headers['user-agent'] || '').slice(0, 200));
  setSessionCookie(res, token);
}
function userFromReq(req) {
  const tok = parseCookies(req)[COOKIE];
  if (!tok) return null;
  const row = db.prepare(
    'SELECT u.id,u.email,u.name,u.role,u.avatar_ts,s.expires_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=?').get(sha(tok));
  if (!row) return null;
  if (row.expires_at < now()) {
    db.prepare('DELETE FROM sessions WHERE id=?').run(sha(tok));
    return null;
  }
  return row;
}
const publicUser = (u) => ({ id: u.id, email: u.email, name: u.name, role: u.role, av: u.avatar_ts || 0 });
const requireAuth = (req, res, next) => {
  const u = userFromReq(req);
  if (!u) return res.status(401).json({ error: 'Sessão expirada. Entra outra vez.' });
  req.user = u;
  next();
};
// POST/PUT/DELETE só com JSON e da mesma origem (proteção CSRF)
app.use('/api', (req, res, next) => {
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
    const origin = req.headers.origin;
    if (origin) {
      let ok = false;
      try { ok = new URL(origin).host === req.headers.host; } catch (e) {}
      if (!ok) return res.status(403).json({ error: 'Origem não permitida.' });
    }
    if (req.method !== 'DELETE' && !/^application\/json/i.test(req.headers['content-type'] || ''))
      return res.status(415).json({ error: 'Pedido inválido.' });
  }
  next();
});

// limitador simples em memória, por IP + rota
const buckets = new Map();
function limit(name, max, windowMs) {
  return (req, res, next) => {
    const k = name + '|' + req.ip;
    const t = now();
    let b = buckets.get(k);
    if (!b || b.reset < t) b = { n: 0, reset: t + windowMs };
    b.n++;
    buckets.set(k, b);
    if (b.n > max) {
      res.set('Retry-After', String(Math.ceil((b.reset - t) / 1000)));
      return res.status(429).json({ error: 'Demasiadas tentativas. Espera uns minutos e tenta outra vez.' });
    }
    next();
  };
}
setInterval(() => { const t = now(); for (const [k, b] of buckets) if (b.reset < t) buckets.delete(k); db.prepare('DELETE FROM sessions WHERE expires_at<?').run(t); db.prepare('DELETE FROM resets WHERE expires_at<?').run(t); }, 600000).unref();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function checkPassword(p) {
  if (typeof p !== 'string' || p.length < 8) return 'A password precisa de pelo menos 8 caracteres.';
  if (Buffer.byteLength(p) > 72) return 'A password é demasiado longa (máximo 72 caracteres).';
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return 'Usa letras e pelo menos um número.';
  return null;
}
const baseUrl = (req) => BASE_URL || `${req.protocol}://${req.get('host')}`;

/* ---------- autenticação ---------- */
app.post('/api/register', limit('reg', 8, 3600e3), async (req, res) => {
  const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = req.body.password;
  if (name.length < 2 || name.length > 40) return res.status(400).json({ error: 'Escreve o teu nome (2 a 40 letras).', field: 'name' });
  if (!EMAIL_RE.test(email) || email.length > 120) return res.status(400).json({ error: 'Este email não parece válido.', field: 'email' });
  const pe = checkPassword(password);
  if (pe) return res.status(400).json({ error: pe, field: 'password' });
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(email))
    return res.status(409).json({ error: 'Já existe uma conta com este email. Tenta entrar.', field: 'email' });
  const hash = await bcrypt.hash(password, 12);
  const isFirst = db.prepare('SELECT COUNT(*) c FROM users').get().c === 0;
  const role = isFirst || (ADMIN_EMAIL && email === ADMIN_EMAIL) ? 'admin' : 'user';
  const info = db.prepare('INSERT INTO users(email,name,pass_hash,role,created_at,last_login) VALUES(?,?,?,?,?,?)').run(email, name, hash, role, now(), now());
  createSession(res, info.lastInsertRowid, req);
  res.json({ user: { id: info.lastInsertRowid, email, name, role } });
});

app.post('/api/login', limit('login', 12, 15 * 60e3), async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const u = db.prepare('SELECT * FROM users WHERE email=?').get(email);
  const ok = await bcrypt.compare(password.slice(0, 200), u ? u.pass_hash : DUMMY);
  if (!u || !ok) return res.status(401).json({ error: 'Email ou password incorretos.' });
  db.prepare('UPDATE users SET last_login=? WHERE id=?').run(now(), u.id);
  createSession(res, u.id, req);
  res.json({ user: publicUser(u) });
});

app.post('/api/logout', (req, res) => {
  const tok = parseCookies(req)[COOKIE];
  if (tok) db.prepare('DELETE FROM sessions WHERE id=?').run(sha(tok));
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.post('/api/logout-all', requireAuth, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(req.user.id);
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/me', (req, res) => {
  const u = userFromReq(req);
  if (!u) return res.status(401).json({ error: 'Sem sessão.' });
  res.json({ user: publicUser(u) });
});

// Pede o email de redefinição. Responde sempre o mesmo, exista a conta ou não.
app.post('/api/forgot', limit('forgot', 5, 3600e3), (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  res.json({ ok: true });
  if (!EMAIL_RE.test(email)) return;
  const u = db.prepare('SELECT id,name,email FROM users WHERE email=?').get(email);
  if (!u) return;
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM resets WHERE user_id=?').run(u.id);
  db.prepare('INSERT INTO resets(token_hash,user_id,expires_at) VALUES(?,?,?)').run(sha(token), u.id, now() + RESET_MINUTES * 60e3);
  const link = `${baseUrl(req)}/reset?token=${token}`;
  const mail = resetEmail({ name: u.name, link, minutes: RESET_MINUTES });
  sendMail({ to: u.email, ...mail }).catch((e) => console.error('[email] falhou:', e.message));
});

app.post('/api/reset', limit('reset', 10, 3600e3), async (req, res) => {
  const token = String(req.body.token || '');
  const pe = checkPassword(req.body.password);
  if (pe) return res.status(400).json({ error: pe });
  const row = db.prepare('SELECT * FROM resets WHERE token_hash=?').get(sha(token));
  if (!row || row.expires_at < now()) return res.status(400).json({ error: 'Este link expirou ou já foi usado. Pede um novo.', expired: true });
  const hash = await bcrypt.hash(req.body.password, 12);
  db.transaction(() => {
    db.prepare('UPDATE users SET pass_hash=? WHERE id=?').run(hash, row.user_id);
    db.prepare('DELETE FROM resets WHERE user_id=?').run(row.user_id);
    db.prepare('DELETE FROM sessions WHERE user_id=?').run(row.user_id); // termina todas as sessões antigas
  })();
  res.json({ ok: true });
});

app.post('/api/password', requireAuth, limit('pw', 10, 3600e3), async (req, res) => {
  const u = db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id);
  if (!(await bcrypt.compare(String(req.body.current || '').slice(0, 200), u.pass_hash))) return res.status(400).json({ error: 'A password atual está errada.' });
  const pe = checkPassword(req.body.next);
  if (pe) return res.status(400).json({ error: pe });
  const hash = await bcrypt.hash(req.body.next, 12);
  const keep = sha(parseCookies(req)[COOKIE]);
  db.prepare('UPDATE users SET pass_hash=? WHERE id=?').run(hash, u.id);
  db.prepare('DELETE FROM sessions WHERE user_id=? AND id<>?').run(u.id, keep);
  res.json({ ok: true });
});

app.put('/api/profile', requireAuth, (req, res) => {
  const name = String(req.body.name || '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 40) return res.status(400).json({ error: 'O nome precisa de 2 a 40 letras.' });
  db.prepare('UPDATE users SET name=? WHERE id=?').run(name, req.user.id);
  res.json({ user: { ...publicUser(req.user), name } });
});

/* ---------- dados do utilizador ---------- */
app.get('/api/settings', requireAuth, (req, res) => {
  const r = db.prepare('SELECT json FROM settings WHERE user_id=?').get(req.user.id);
  res.json({ settings: r ? JSON.parse(r.json) : null });
});
app.put('/api/settings', requireAuth, (req, res) => {
  const s = req.body || {};
  const o = { initial: +s.initial, sym: String(s.sym || '€').slice(0, 5), risk: +s.risk, stop: +s.stop || 0, target: +s.target || 0 };
  if (!(o.initial > 0) || !(o.risk > 0 && o.risk <= 100)) return res.status(400).json({ error: 'Valores inválidos.' });
  db.prepare('INSERT INTO settings(user_id,json) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET json=excluded.json').run(req.user.id, JSON.stringify(o));
  res.json({ settings: o });
});
app.get('/api/trades', requireAuth, (req, res) => {
  res.json({ trades: db.prepare('SELECT id,t,asset,side,stake,pnl FROM trades WHERE user_id=? ORDER BY t DESC LIMIT 500').all(req.user.id) });
});
app.post('/api/trades', requireAuth, (req, res) => {
  const pnl = +req.body.pnl;
  if (!isFinite(pnl)) return res.status(400).json({ error: 'Resultado inválido.' });
  const info = db.prepare('INSERT INTO trades(user_id,t,asset,side,stake,pnl) VALUES(?,?,?,?,?,?)').run(
    req.user.id, now(), String(req.body.asset || '').slice(0, 20), req.body.side === 'sell' ? 'sell' : 'buy', +req.body.stake || 0, pnl);
  res.json({ id: info.lastInsertRowid });
});
app.delete('/api/trades/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM trades WHERE id=? AND user_id=?').run(+req.params.id, req.user.id);
  res.json({ ok: true });
});
app.get('/api/analyses', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT id,t,r,thumb FROM analyses WHERE user_id=? ORDER BY t DESC LIMIT 30').all(req.user.id);
  res.json({ analyses: rows.map((x) => ({ id: x.id, t: x.t, r: JSON.parse(x.r), thumb: x.thumb })) });
});
app.post('/api/analyses', requireAuth, (req, res) => {
  const thumb = typeof req.body.thumb === 'string' && req.body.thumb.startsWith('data:image/') && req.body.thumb.length < 60000 ? req.body.thumb : null;
  const info = db.prepare('INSERT INTO analyses(user_id,t,r,thumb) VALUES(?,?,?,?)').run(req.user.id, now(), JSON.stringify(req.body.r || {}), thumb);
  db.prepare('DELETE FROM analyses WHERE user_id=? AND id NOT IN (SELECT id FROM analyses WHERE user_id=? ORDER BY t DESC LIMIT 30)').run(req.user.id, req.user.id);
  res.json({ id: info.lastInsertRowid });
});
app.delete('/api/analyses/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM analyses WHERE id=? AND user_id=?').run(+req.params.id, req.user.id);
  res.json({ ok: true });
});

/* ---------- análise por IA (precisa de ANTHROPIC_API_KEY) ---------- */
const KJ = require('./strategies');
const rrOf = (o) => ([1.5, 2, 3].includes(+o.rr) ? +o.rr : 2);
function buildPrompt(o) {
  const st = { scalp: 'scalping (operações de minutos)', day: 'day trade (operações de horas, dentro do dia)', swing: 'swing trade (operações de dias)' }[o.style] || 'day trade';
  const clean = (s) => String(s || 'n/d').replace(/["\n\r]/g, ' ').slice(0, 30);
  return `És um analista técnico profissional de mercados financeiros (forex, cripto, índices, ações). Analisa a imagem de gráfico fornecida e devolve um plano de trade rigoroso.

Contexto dado pelo utilizador (pode estar vazio): ativo="${clean(o.asset)}", timeframe="${clean(o.tf)}", estilo=${st}, risco/retorno mínimo=${[1.5, 2, 3].includes(+o.rr) ? +o.rr : 2}.

Regras:
- Lê os preços SÓ a partir do eixo de preços e das etiquetas visíveis na imagem. Nunca inventes valores. Se o eixo não for legível, devolve legivel=false.
- Analisa: estrutura de mercado (HH/HL/LH/LL, BOS/CHoCH), tendência, suportes e resistências, zonas de oferta/procura, padrões de velas e de preço, e qualquer indicador visível (médias móveis, RSI, MACD, volume, Bollinger, etc.).
- O utilizador quer SEMPRE uma direção clara. Dá COMPRAR ou VENDER sempre que o gráfico legível tenha um viés minimamente defensável (tendência, estrutura, nível). ESPERAR só é permitido se a imagem for ilegível ou o preço estiver mesmo no meio de um range sem qualquer viés; nesse caso usa em vez disso uma ordem limite (tipo_entrada=limite) no nível onde queres entrar e dá o plano completo. Se o setup é menos limpo, baixa a confiança e diz porquê em vez de dar ESPERAR.
- O stop loss deve ficar do lado invalidado da estrutura (além do último swing/zona relevante), não um valor arbitrário.
- A confiança (0-100) tem de ser honesta e conservadora: 80+ só em setups muito limpos. Se a imagem tem pouco contexto (poucas velas, sem timeframe), baixa a confiança e diz isso.
- Usa SÓ as estratégias KING JOTTA abaixo. Escolhe a que melhor encaixa no gráfico (ou nenhuma) e preenche a checklist com true/false, de forma honesta: marca true apenas o que se vê claramente. O servidor calcula a pontuação e corta o sinal se as regras não passarem.
ESTRATÉGIAS KING JOTTA:
${KJ.promptBlock()}
- Método geral (price action com confluência: tendência + nível + sinal): 1) define a tendência pela estrutura; 2) marca os níveis (suportes, resistências, zonas) onde o preço já reagiu mais de uma vez; 3) só procura entrada quando uma vela de confirmação (rejeição, engolfo, pin bar, fecho além do nível) aparece num nível, a favor da tendência.
- Prefere entrar em recuos/reteste de nível rompido, não a perseguir o preço longe do nível. Desconfia de rompimentos sem fecho claro (falsos rompimentos). No meio de um range, sem nível perto, propõe uma ordem limite no nível mais próximo a favor da tendência maior (não dês ESPERAR).
- Tendência contra o sinal, vela de confirmação ausente ou alvo logo contra um nível forte contam como argumentos contra e baixam a confiança.
- Propõe take profits no próximo nível real e sugere realizar parte em 1:1 e mover o stop para a entrada.
- Entradas em ordem a mercado usam o preço atual visível; entradas limite usam um nível de reteste.
- Frases curtas e diretas. Responde em ${({ pt: 'português europeu', en: 'English', es: 'español', fr: 'français' })[o.lang] || 'português europeu'} (todos os textos do JSON, exceto os ids e os valores fixos COMPRAR/VENDER/ESPERAR e os ids da checklist).

Devolve APENAS JSON com este formato:
{"legivel":true,"problema_imagem":null,"ativo":"","timeframe":"","preco_atual":0,"sinal":"COMPRAR|VENDER|ESPERAR","confianca":0,"tipo_entrada":"mercado|limite|nenhuma","entrada":null,"stop_loss":null,"take_profits":[],"risco_retorno":null,"tendencia":"","estrutura":"","suportes":[],"resistencias":[],"padroes":[],"indicadores":[],"estrategia":{"id":"KJ1|KJ2|KJ3|KJ4|null","checklist":{"id_do_ponto":true}},"confluencias":[],"contra":[],"invalidacao":"","resumo":"","o_que_esperar":""}
Campos numéricos são números (sem texto). Se sinal=ESPERAR, entrada/stop/take_profits podem ser null/[].`;
}
app.post('/api/analyze', requireAuth, limit('an', 120, 3600e3), async (req, res) => {
  const akey = process.env.ANTHROPIC_API_KEY, gkey = process.env.GEMINI_API_KEY;
  if (!akey && !gkey) return res.status(503).json({ error: 'A análise por IA ainda não está ligada neste servidor (falta a chave GEMINI_API_KEY ou ANTHROPIC_API_KEY).' });
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.image || ''));
  if (!m) return res.status(400).json({ error: 'Imagem inválida.' });
  try {
    let text = '';
    if (gkey) { // Google Gemini (tem plano gratuito)
      const base = process.env.GEMINI_BASE || 'https://generativelanguage.googleapis.com';
      // corre os dois modelos rápidos EM PARALELO e fica com o primeiro que responder (limites são por modelo)
      const models = [process.env.GEMINI_MODEL || 'gemini-2.5-flash', 'gemini-flash-lite-latest'];
      const mk = (think) => JSON.stringify({
        contents: [{ parts: [{ text: buildPrompt(req.body) }, { inline_data: { mime_type: 'image/' + m[1], data: m[2] } }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 1800, temperature: 0.2, ...(think ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
      });
      const ac = new AbortController();
      const call = (model, think) => fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'x-goog-api-key': gkey, 'content-type': 'application/json' }, body: mk(think),
        signal: AbortSignal.any([ac.signal, AbortSignal.timeout(20000)]),
      });
      let lastStatus = 504;
      const one = async (model) => {
        const t0 = Date.now();
        let r = await call(model, true);
        if (r.status === 400) r = await call(model, false);
        const jj = await r.json();
        console.log('[gemini]', model, r.status, Date.now() - t0 + 'ms');
        if (!r.ok) { lastStatus = r.status; console.error('[gemini]', model, r.status, JSON.stringify(jj).slice(0, 300)); throw new Error('http ' + r.status); }
        return jj;
      };
      let j;
      try { j = await Promise.any(models.map(one)); ac.abort(); }
      catch (e) {
        console.error('[gemini] todos falharam');
        const st = lastStatus;
        return res.status(st === 429 ? 429 : 502).json({ error: st === 429 ? 'Limite gratuito da IA atingido. Espera um minuto e tenta outra vez.' : st === 504 ? 'A IA demorou demais a responder. Tenta outra vez.' : st === 400 || st === 403 ? 'A chave da IA (GEMINI_API_KEY) foi recusada pelo Google. Verifica se está completa.' : 'O serviço de IA recusou o pedido. Tenta outra vez daqui a pouco.' });
      }
      text = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map((c) => c.text || '').join('');
    } else {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': akey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
          model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
          max_tokens: 2500,
          messages: [{ role: 'user', content: [
            { type: 'image', source: { type: 'base64', media_type: 'image/' + m[1], data: m[2] } },
            { type: 'text', text: buildPrompt(req.body) }] }],
        }),
      });
      const j = await r.json();
      if (!r.ok) { console.error('[anthropic]', r.status, JSON.stringify(j).slice(0, 300)); return res.status(502).json({ error: 'O serviço de IA recusou o pedido. Tenta outra vez daqui a pouco.' }); }
      text = (j.content || []).map((c) => c.text || '').join('');
    }
    const a = text.indexOf('{'), b = text.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('sem JSON');
    res.json({ result: KJ.enforce(JSON.parse(text.slice(a, b + 1)), rrOf(req.body), true) });
  } catch (e) {
    console.error('[analyze]', e.message);
    res.status(502).json({ error: 'Não consegui ler a resposta da IA. Tenta outra vez.' });
  }
});

/* ---------- sinais por regras (velas reais, sem IA) ---------- */
const MK = require('./market'), ENG = require('./engine');
app.post('/api/signal', requireAuth, limit('sig', 240, 3600e3), async (req, res) => {
  try {
    const d = await MK.getCandles(req.body && req.body.asset, req.body && req.body.tf);
    res.json({ result: ENG.analyze(d.candles, { rr: rrOf(req.body || {}), label: d.label, tf: d.tf }) });
  } catch (e) {
    if (e.code === 'asset' || e.code === 'tf') return res.status(400).json({ error: e.message });
    if (e.code === 'feed') return res.status(502).json({ error: e.message });
    console.error('[signal]', e.stack || e.message);
    res.status(500).json({ error: 'Não consegui analisar agora. Tenta outra vez.' });
  }
});

/* ---------- páginas ---------- */
const PUB = path.join(__dirname, 'public');

/* ---------- foto de perfil ---------- */
for (const c of ['avatar BLOB', 'avatar_ts INTEGER']) { try { db.exec('ALTER TABLE users ADD COLUMN ' + c); } catch (e) { /* já existe */ } }
app.put('/api/profile/avatar', requireAuth, limit('avatar', 20, 3600e3), (req, res) => {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String((req.body && req.body.image) || ''));
  if (!m) return res.status(400).json({ error: 'Imagem inválida.' });
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length < 100 || buf.length > 300 * 1024 || buf[0] !== 0xff || buf[1] !== 0xd8) return res.status(400).json({ error: 'Foto inválida ou demasiado grande.' });
  const ts = now();
  db.prepare('UPDATE users SET avatar=?, avatar_ts=? WHERE id=?').run(buf, ts, req.user.id);
  res.json({ user: { ...publicUser(req.user), av: ts } });
});
app.delete('/api/profile/avatar', requireAuth, (req, res) => {
  db.prepare('UPDATE users SET avatar=NULL, avatar_ts=NULL WHERE id=?').run(req.user.id);
  res.json({ user: { ...publicUser(req.user), av: 0 } });
});
app.get('/api/avatar/:id', requireAuth, (req, res) => {
  const r = db.prepare('SELECT avatar FROM users WHERE id=?').get(Number(req.params.id));
  if (!r || !r.avatar) return res.status(404).end();
  res.set({ 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
  res.send(r.avatar);
});

/* ---------- chat da comunidade ---------- */
const isAdmin = (req, res, next) => (req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Só para admins.' }));
app.get('/api/chat', requireAuth, (req, res) => {
  const after = parseInt(req.query.after, 10) || 0;
  const rows = db.prepare('SELECT c.id,c.text,c.ts,c.user_id,u.name,u.role,COALESCE(u.avatar_ts,0) AS av FROM chat c JOIN users u ON u.id=c.user_id WHERE c.id>? ORDER BY c.id DESC LIMIT 80').all(after).reverse();
  res.json({ messages: rows, me: req.user.id });
});
app.post('/api/chat', requireAuth, limit('chat', 20, 60e3), (req, res) => {
  const text = String((req.body && req.body.text) || '').trim().slice(0, 500);
  if (!text) return res.status(400).json({ error: 'Mensagem vazia.' });
  const info = db.prepare('INSERT INTO chat(user_id,text,ts) VALUES(?,?,?)').run(req.user.id, text, now());
  res.json({ id: info.lastInsertRowid });
});
app.delete('/api/chat/:id', requireAuth, (req, res) => {
  const m = db.prepare('SELECT user_id FROM chat WHERE id=?').get(req.params.id);
  if (!m) return res.json({ ok: true });
  if (m.user_id !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Sem permissão.' });
  db.prepare('DELETE FROM chat WHERE id=?').run(req.params.id);
  res.json({ ok: true });
});
/* ---------- aviso e painel de admin ---------- */
app.get('/api/notice', requireAuth, (req, res) => {
  const r = db.prepare("SELECT v FROM meta WHERE k='notice'").get();
  res.json({ text: r ? r.v : '' });
});
app.put('/api/notice', requireAuth, isAdmin, (req, res) => {
  const t = String((req.body && req.body.text) || '').trim().slice(0, 300);
  if (!t) db.prepare("DELETE FROM meta WHERE k='notice'").run();
  else db.prepare("INSERT INTO meta(k,v) VALUES('notice',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(t);
  res.json({ text: t });
});
app.get('/api/admin/users', requireAuth, isAdmin, (req, res) => {
  const users = db.prepare(`SELECT u.id,u.email,u.name,u.role,COALESCE(u.avatar_ts,0) AS av,u.created_at,u.last_login,
    (SELECT COUNT(*) FROM trades t WHERE t.user_id=u.id) AS trades,
    (SELECT COUNT(*) FROM analyses a WHERE a.user_id=u.id) AS analyses
    FROM users u ORDER BY u.created_at DESC LIMIT 500`).all();
  const day = now() - 864e5;
  res.json({ users, stats: {
    users: users.length, admins: users.filter((u) => u.role === 'admin').length,
    active24: users.filter((u) => (u.last_login || 0) > day).length,
    analyses: db.prepare('SELECT COUNT(*) c FROM analyses').get().c,
    trades: db.prepare('SELECT COUNT(*) c FROM trades').get().c } });
});
app.post('/api/admin/users/:id/role', requireAuth, isAdmin, (req, res) => {
  const id = Number(req.params.id), role = req.body && req.body.role === 'admin' ? 'admin' : 'user';
  if (id === req.user.id) return res.status(400).json({ error: 'Não podes mudar o teu próprio cargo.' });
  db.prepare('UPDATE users SET role=? WHERE id=?').run(role, id);
  res.json({ ok: true });
});
app.post('/api/admin/users/:id/logout', requireAuth, isAdmin, (req, res) => {
  db.prepare('DELETE FROM sessions WHERE user_id=?').run(Number(req.params.id));
  res.json({ ok: true });
});
app.delete('/api/admin/users/:id', requireAuth, isAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ error: 'Não podes apagar a tua própria conta aqui.' });
  db.prepare('DELETE FROM users WHERE id=?').run(id);
  res.json({ ok: true });
});
app.get('/health', (req, res) => res.json({ ok: true }));
app.get('/', (req, res) => (userFromReq(req) ? res.redirect('/app') : res.sendFile(path.join(PUB, 'auth.html'))));
app.get('/reset', (req, res) => res.sendFile(path.join(PUB, 'auth.html')));
app.get('/app', (req, res) => (userFromReq(req) ? res.sendFile(path.join(PUB, 'app.html')) : res.redirect('/')));
app.use(express.static(PUB, { index: false, maxAge: 0, setHeaders: (res, f) => { if (/\.(png|jpe?g|webp|svg)$/.test(f)) res.setHeader('Cache-Control', 'public, max-age=86400'); else res.setHeader('Cache-Control', 'no-cache'); } }));
app.use('/api', (req, res) => res.status(404).json({ error: 'Não encontrado.' }));
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Imagem demasiado grande.' });
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Pedido inválido.' });
  console.error(err);
  res.status(500).json({ error: 'Erro no servidor.' });
});

app.listen(PORT, () => console.log(`KING JOTTA I.A a correr em http://localhost:${PORT}`));
