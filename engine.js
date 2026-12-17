/* Motor KING JOTTA: deteta KJ1-KJ4 em velas reais, só com regras (sem IA).
   Devolve o mesmo formato que a interface já mostra. A pontuação e o risco/retorno passam por KJ.enforce. */
const KJ = require('./strategies');

const ema = (v, p) => { const k = 2 / (p + 1); let e = v[0]; return v.map((x, i) => (e = i ? x * k + e * (1 - k) : x)); };
function atrArr(C, p = 14) { const tr = C.map((x, i) => (i ? Math.max(x.h - x.l, Math.abs(x.h - C[i - 1].c), Math.abs(x.l - C[i - 1].c)) : x.h - x.l)); const out = []; let a = 0; tr.forEach((t, i) => { a = i < p ? (a * i + t) / (i + 1) : (a * (p - 1) + t) / p; out.push(a); }); return out; }
function rsiArr(cl, p = 14) { const out = [50]; let g = 0, l = 0; for (let i = 1; i < cl.length; i++) { const d = cl[i] - cl[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0); if (i <= p) { g += u / p; l += w / p; } else { g = (g * (p - 1) + u) / p; l = (l * (p - 1) + w) / p; } out.push(l === 0 ? 100 : 100 - 100 / (1 + g / l)); } return out; }
const mirror = (C) => C.map((x) => ({ t: x.t, o: -x.o, h: -x.l, l: -x.h, c: -x.c, v: x.v }));

function pivots(C, k = 3) {
  const H = [], L = [];
  for (let i = k; i < C.length - k; i++) {
    let hi = true, lo = true;
    for (let j = 1; j <= k; j++) {
      if (!(C[i].h > C[i - j].h && C[i].h >= C[i + j].h)) hi = false;
      if (!(C[i].l < C[i - j].l && C[i].l <= C[i + j].l)) lo = false;
    }
    if (hi) H.push({ i, p: C[i].h }); if (lo) L.push({ i, p: C[i].l });
  }
  return { H, L };
}
function levelsOf(C, A, from) {
  const pv = pivots(C), pts = [...pv.H, ...pv.L].filter((x) => x.i >= from).sort((a, b) => a.p - b.p);
  const tol = 0.3 * A, out = [];
  pts.forEach((x) => {
    const g = out[out.length - 1];
    if (g && Math.abs(x.p - g.sum / g.n) <= tol) { g.sum += x.p; g.n++; g.idx.push(x.i); } else out.push({ sum: x.p, n: 1, idx: [x.i] });
  });
  return out.map((g) => { const ix = [...g.idx].sort((a, b) => a - b); let t = 1; for (let q = 1; q < ix.length; q++) if (ix[q] - ix[q - 1] >= 5) t++; return { p: g.sum / g.n, touches: t, idx: ix, last: ix[ix.length - 1] }; });
}
const body = (x) => Math.abs(x.c - x.o), rng = (x) => (x.h - x.l) || 1e-12;
const loW = (x) => Math.min(x.o, x.c) - x.l;
function bullConfirm(x, p, A) {
  if (!(x.c > x.o) || rng(x) < 1.0 * A) return false;
  const pin = loW(x) >= 1.2 * body(x) && loW(x) >= 0.4 * rng(x);
  const eng = p.c < p.o && x.c > p.o && x.o <= p.c;
  const strong = body(x) >= 0.55 * rng(x) && x.c >= x.h - 0.3 * rng(x);
  return pin || eng || strong;
}
const patName = (x, p) => {
  if (x.c > x.o && p.c < p.o && x.c > p.o && x.o <= p.c) return 'Engolfo de alta';
  if (x.c > x.o && loW(x) >= 1.2 * body(x) && loW(x) >= 0.4 * rng(x)) return 'Pin bar / martelo (rejeição em baixo)';
  if (x.c > x.o && body(x) >= 0.55 * rng(x)) return 'Vela forte de alta';
  return null;
};

/* Procura setups LONG em C (para SHORT corre-se sobre o gráfico espelhado). */
function scanLong(C, rrMin) {
  const n = C.length, i = n - 1, c = C[i], p = C[i - 1];
  const cl = C.map((x) => x.c), e20 = ema(cl, 20), e50 = ema(cl, 50), at = atrArr(C), rs = rsiArr(cl);
  const A = at[i], from = Math.max(0, n - 150), lv = levelsOf(C, A, from), pv = pivots(C);
  const H = pv.H.filter((x) => x.i >= from).slice(-3), L = pv.L.filter((x) => x.i >= from).slice(-3);
  const up = (a) => a.length >= 2 && a[a.length - 1].p > a[a.length - 2].p;
  const trend = up(H) && up(L) && e20[i] > e50[i] && c.c > e50[i] && e50[i] - e50[Math.max(0, i - 10)] > 0.6 * A;
  const volAvg = C.slice(-21, -1).reduce((s, x) => s + x.v, 0) / 20;
  const momentum = (rs[i] > 40 && rs[i] < 72 && rs[i] > rs[i - 1]) || (volAvg > 0 && c.v > 1.1 * volAvg && c.c > c.o);
  const strongLv = lv.filter((x) => x.touches >= 2);
  const out = [];
  const plan = (stop0, minRisk) => {
    const entry = c.c; let stop = stop0; if (entry - stop < minRisk * A) stop = entry - minRisk * A;
    const R = entry - stop;
    const blocker = strongLv.find((x) => x.p > entry + 0.3 * A && x.p - entry < rrMin * R);
    const far = strongLv.find((x) => x.p - entry >= Math.max(rrMin, 2) * R && x.p - entry <= 6 * R);
    const tps = [...new Set([entry + R, entry + rrMin * R, far ? far.p : entry + (Math.max(rrMin, 2) + 0.5) * R].map((x) => +x.toFixed(10)))].sort((a, b) => a - b);
    return { entry, stop, R, tps, blocker };
  };
  const near = (price, tol) => lv.find((x) => Math.abs(price - x.p) <= tol);
  const low3 = Math.min(C[i].l, C[i - 1].l, C[i - 2].l), low4 = Math.min(low3, C[i - 3].l);

  // KJ1 pullback de tendência
  {
    const hiRecent = Math.max(...C.slice(-12).map((x) => x.h));
    const touchE = low3 <= e20[i] + 0.3 * A || low3 <= e50[i] + 0.3 * A;
    const touchL = lv.some((x) => x.p <= c.c && Math.abs(low3 - x.p) <= 0.4 * A);
    const pulled = hiRecent - low3 >= 1.5 * A;
    const pl = plan(low4 - 0.25 * A, 0.6);
    const ck = { tendencia_clara: trend, recuo_nivel: pulled && (touchE || touchL), vela_confirmacao: bullConfirm(c, p, A) && c.c > e50[i], espaco_alvo: !pl.blocker, volume_momentum: momentum };
    out.push({ id: 'KJ1', ck, pl, nota: touchL ? 'recuo a um nível' : 'recuo às médias', nivel: touchL ? near(low3, 0.4 * A) : null });
  }
  // KJ2 reteste de rompimento (resistência rompida que passa a suporte)
  {
    let best = null;
    strongLv.forEach((x) => {
      for (let j = i - 2; j >= Math.max(1, i - 25); j--) {
        if (C[j].c > x.p + 0.15 * A && C[j - 1].c <= x.p + 0.05 * A) {
          const after = C.slice(j + 1);
          if (after.some((y) => y.c < x.p - 0.3 * A)) return;
          if (!best || x.touches > best.x.touches) best = { x, j };
          return;
        }
      }
    });
    if (best) {
      const { x, j } = best, bj = C[j];
      const retest = low3 <= x.p + 0.35 * A && c.c > x.p && c.l >= x.p - 0.5 * A;
      const pl = plan(Math.min(low3, x.p) - 0.25 * A, 0.6);
      const ck = { nivel_testado: x.touches >= 2, fecho_rompimento: body(bj) >= 0.4 * rng(bj), reteste: retest, confirmacao_reteste: bullConfirm(c, p, A), sem_nivel_perto: !pl.blocker };
      out.push({ id: 'KJ2', ck, pl, nota: 'reteste do nível rompido', nivel: x });
    }
  }
  // KJ3 rejeição em suporte forte
  {
    const x = strongLv.filter((y) => Math.abs(c.l - y.p) <= 0.35 * A && c.c > y.p).sort((a, b) => b.touches - a.touches)[0];
    if (x) {
      const big = rng(c) >= 1.0 * A, pin = big && c.c > c.o && loW(c) >= 1.5 * body(c) && loW(c) >= 0.4 * rng(c), eng = big && c.c > c.o && p.c < p.o && c.c > p.o && c.o <= p.c;
      const pl = plan(Math.min(c.l, x.p) - 0.25 * A, 0.6);
      const flat = Math.abs(e50[i] - e50[Math.max(0, i - 20)]) < 1.5 * A;
      const ck = { nivel_forte: x.touches >= 3, rejeicao: (pin || eng) && c.l <= x.p + 0.3 * A, contexto_range: flat || trend, espaco_alvo: !pl.blocker };
      out.push({ id: 'KJ3', ck, pl, nota: 'rejeição em suporte', nivel: x });
    }
  }
  // KJ4 falso rompimento (sweep) de mínimos iguais
  {
    for (const k of [i, i - 1]) {
      const x = strongLv.filter((y) => y.p < C[k].c + 0.5 * A && C[k].l < y.p - 0.2 * A && C[k].c >= y.p).sort((a, b) => b.touches - a.touches)[0];
      if (!x) continue;
      const K = C[k];
      const rev = rng(K) >= 1.0 * A && (k === i ? (K.c > K.o && body(K) >= 0.5 * rng(K)) || (K.c > K.o && loW(K) >= 1.5 * body(K)) : (c.c > c.o && body(c) >= 0.5 * rng(c) && c.c > K.h));
      const pl = plan(K.l - 0.15 * A, 0.5);
      const ck = { liquidez_obvia: x.touches >= 2, sweep: true, reversao_forte: rev, contra_rompimento: !(C[k - 1] && C[k - 1].c < x.p - 0.1 * A) };
      out.push({ id: 'KJ4', ck, pl, nota: 'sweep de mínimos', nivel: x });
      break;
    }
  }
  return { cands: out, ctx: { A, e20: e20[i], e50: e50[i], rsi: rs[i], trend, lv, c } };
}

const dpOf = (p) => (p < 1 ? 6 : p < 10 ? 5 : p < 100 ? 4 : p < 1000 ? 3 : 2);
const T = {
  buy: 'compra', sell: 'venda',
};
function analyze(candles, opt) {
  const rr = [1.5, 2, 3].includes(+opt.rr) ? +opt.rr : 2;
  const live = candles[candles.length - 1], C = candles.slice(0, -1); // a última vela ainda está a formar
  const dp = dpOf(live.c), R = (x) => (x == null ? x : +(+x).toFixed(dp));
  const up = scanLong(C, rr), dn = scanLong(mirror(C), rr);
  const A = up.ctx.A;
  const un = (v) => -v;
  const must = { KJ1: 'vela_confirmacao', KJ2: 'confirmacao_reteste', KJ3: 'rejeicao', KJ4: 'reversao_forte' };
  const results = [];
  const mk = (cd, long) => {
    const pl = cd.pl, s = long ? 1 : -1, f = long ? (v) => v : un;
    const st = KJ.STRATEGIES.find((x) => x.id === cd.id);
    const sinal = long ? 'COMPRAR' : 'VENDER';
    return KJ.enforce({
      legivel: true, sinal, confianca: 100, tipo_entrada: 'mercado',
      entrada: f(pl.entry), stop_loss: f(pl.stop), take_profits: pl.tps.map(f),
      estrategia: { id: cd.id, checklist: cd.ck },
      _long: long, _nota: cd.nota, _nivel: cd.nivel ? f(cd.nivel.p) : null, _st: st,
    }, rr);
  };
  up.cands.filter((cd) => cd.ck[must[cd.id]] && !(dn.ctx.trend && cd.id !== 'KJ3')).forEach((cd) => results.push(mk(cd, true)));
  dn.cands.filter((cd) => cd.ck[must[cd.id]] && !(up.ctx.trend && cd.id !== 'KJ3')).forEach((cd) => results.push(mk(cd, false)));
  const live_ = results.filter((r) => r.sinal !== 'ESPERAR').sort((a, b) => b.score - a.score)[0];
  const best = live_ || results.sort((a, b) => b.score - a.score)[0];

  const price = live.c, cl = C.map((x) => x.c), e20 = ema(cl, 20), e50 = ema(cl, 50), i = C.length - 1;
  const lvAll = up.ctx.lv, sup = lvAll.filter((x) => x.p < price).sort((a, b) => b.p - a.p).slice(0, 3).map((x) => R(x.p));
  const res = lvAll.filter((x) => x.p > price).sort((a, b) => a.p - b.p).slice(0, 3).map((x) => R(x.p));
  const dirTxt = up.ctx.trend ? 'Tendência de alta: topos e fundos a subir, preço acima da EMA50.' : dn.ctx.trend ? 'Tendência de baixa: topos e fundos a descer, preço abaixo da EMA50.' : 'Sem tendência clara: estrutura lateral ou mista.';
  const pats = [patName(C[i], C[i - 1]), (() => { const m = mirror([C[i - 1], C[i]]); const q = patName(m[1], m[0]); return q ? q.replace('alta', 'baixa').replace('em baixo', 'em cima').replace('martelo', 'estrela cadente') : null; })()].filter(Boolean);
  const rsiV = up.ctx.rsi;
  const out = {
    legivel: true, ativo: opt.label, timeframe: opt.tf.toUpperCase().replace('1D', '1D'), preco_atual: R(price),
    sinal: 'ESPERAR', confianca: 0, tipo_entrada: 'nenhuma', entrada: null, stop_loss: null, take_profits: [], risco_retorno: null,
    tendencia: dirTxt,
    estrutura: `EMA20 ${e20[i] > e50[i] ? 'acima' : 'abaixo'} da EMA50 · RSI ${rsiV.toFixed(0)} · ATR ${R(A)}`,
    suportes: sup, resistencias: res,
    padroes: pats.length ? pats : ['Sem padrão de vela relevante na última vela fechada'],
    indicadores: [`EMA20 ${R(e20[i])} · EMA50 ${R(e50[i])}`, `RSI(14): ${rsiV.toFixed(0)}`, `ATR(14): ${R(A)}`],
    confluencias: [], contra: [],
    velas: C.slice(-70).concat([live]).map((x) => [x.t, R(x.o), R(x.h), R(x.l), R(x.c)]),
    fonte: 'velas reais',
  };
  if (!best) { out.o_que_esperar = 'Nenhuma estratégia KJ está perto de ficar completa. Espera que o preço chegue a um nível (' + (sup[0] ? 'suporte ' + sup[0] : 'sem suporte claro') + (res[0] ? ' / resistência ' + res[0] : '') + ') e mostre rejeição.'; return out; }
  const st = best._st, ck = best.estrategia.checklist, dir = best._long ? 'compra' : 'venda';
  out.estrategia = best.estrategia; out.estrategia_nome = st.nome; out.score = best.score;
  out.confluencias = st.checklist.filter(([id]) => ck[id] === true).map(([, t]) => t);
  const missing = st.checklist.filter(([id]) => ck[id] !== true).map(([, t]) => t);
  if (best.sinal !== 'ESPERAR') {
    Object.assign(out, { sinal: best.sinal, confianca: best.confianca, tipo_entrada: 'mercado', entrada: R(best.entrada), stop_loss: R(best.stop_loss), take_profits: best.take_profits.map(R), risco_retorno: best.risco_retorno });
    out.contra = missing.map((t) => 'Não confirmado: ' + t);
    out.invalidacao = `Fecho de vela ${best._long ? 'abaixo' : 'acima'} do stop (${R(best.stop_loss)}) invalida o setup.`;
    out.resumo = `${st.nome} (${dir}): ${best._nota}. Realiza parte em ${R(best.take_profits[0])} (1:1) e move o stop para a entrada.`;
    out.confianca = Math.max(35, Math.min(out.confianca, 90));
    return out;
  }
  out.confianca = Math.min(40, best.score);
  out.contra = best.contra || [];
  const lvl = best._nivel ? ` perto de ${R(best._nivel)}` : '';
  out.o_que_esperar = best.score >= 25
    ? `Mais perto: ${st.nome} (${dir})${lvl}, ${best.score}/${st.min} pontos. Falta: ${missing.slice(0, 3).join('; ')}.`
    : `Nenhuma estratégia KJ está completa. Vigia ${sup[0] ? 'o suporte ' + sup[0] : ''}${sup[0] && res[0] ? ' e ' : ''}${res[0] ? 'a resistência ' + res[0] : ''} à espera de rejeição, reteste ou falso rompimento.`;
  out.resumo = 'Sem entrada agora: só entramos quando uma estratégia KJ fica completa.';
  return out;
}
module.exports = { analyze };
