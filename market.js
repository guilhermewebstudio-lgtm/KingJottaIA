/* Velas reais (gratuitas, sem chave): Binance (cripto) e Yahoo Finance (forex, ouro, índices). */
const CRYPTO = new Set(['BTC','ETH','SOL','XRP','BNB','DOGE','ADA','LTC','AVAX','LINK','DOT','TRX','SHIB','PEPE','TON','NEAR','ATOM','UNI','XLM','BCH','ETC','APT','ARB','OP','SUI','INJ']);
const CUR = new Set(['EUR','USD','GBP','JPY','CHF','AUD','NZD','CAD','SEK','NOK','MXN','ZAR','TRY','PLN','HKD','SGD']);
const ALIAS = { XAUUSD:'GC=F', GOLD:'GC=F', XAGUSD:'SI=F', SILVER:'SI=F', NAS100:'NQ=F', US100:'NQ=F', NDX:'NQ=F', NASDAQ:'NQ=F',
  US30:'YM=F', DJI:'YM=F', DOW:'YM=F', SPX500:'ES=F', US500:'ES=F', SPX:'ES=F', SP500:'ES=F', GER40:'^GDAXI', DE40:'^GDAXI', DAX:'^GDAXI',
  UK100:'^FTSE', FTSE:'^FTSE', JP225:'^N225', USOIL:'CL=F', WTI:'CL=F', OIL:'CL=F', UKOIL:'BZ=F', BRENT:'BZ=F' };
const TF = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };

function normTf(t) {
  const s = String(t || '').trim().toLowerCase().replace(/\s+/g, '');
  const m = { '1':'1m','m1':'1m','1min':'1m','5':'5m','m5':'5m','15':'15m','m15':'15m','60':'1h','h1':'1h','1hr':'1h','240':'4h','h4':'4h','d':'1d','d1':'1d','1day':'1d','daily':'1d','diario':'1d' };
  const v = m[s] || s;
  return TF[v] ? v : null;
}
function resolve(raw) {
  const s = String(raw || '').toUpperCase().replace(/[^A-Z0-9^=.]/g, '').replace(/\./g, '');
  if (!s) return null;
  if (ALIAS[s]) return { src: 'yahoo', sym: ALIAS[s], label: s };
  const q = /^(.+?)(USDT|USDC|BUSD)$/.exec(s);
  if (q && /^[A-Z0-9]{2,10}$/.test(q[1])) return { src: 'binance', sym: q[1] + 'USDT', label: s };
  const b = /^([A-Z0-9]{2,6}?)(USD)?$/.exec(s);
  if (b && CRYPTO.has(b[1])) return { src: 'binance', sym: b[1] + 'USDT', label: s };
  if (/^[A-Z]{6}$/.test(s) && CUR.has(s.slice(0, 3)) && CUR.has(s.slice(3))) return { src: 'yahoo', sym: s + '=X', label: s };
  return null;
}
const cache = new Map();
async function jget(url) {
  const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; KingJotta/1.0)', accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('http ' + r.status);
  return r.json();
}
async function binance(sym, tf) {
  const base = process.env.MARKET_BINANCE_BASE || 'https://data-api.binance.vision';
  const j = await jget(`${base}/api/v3/klines?symbol=${sym}&interval=${tf}&limit=300`);
  if (!Array.isArray(j)) throw new Error('resposta inválida');
  return j.map((k) => ({ t: k[0], o: +k[1], h: +k[2], l: +k[3], c: +k[4], v: +k[5] }));
}
async function yahoo(sym, tf) {
  const base = process.env.MARKET_YAHOO_BASE || 'https://query1.finance.yahoo.com';
  const iv = { '1m': ['1m', '5d'], '5m': ['5m', '5d'], '15m': ['15m', '1mo'], '1h': ['60m', '3mo'], '4h': ['60m', '6mo'], '1d': ['1d', '1y'] }[tf];
  const j = await jget(`${base}/v8/chart/${encodeURIComponent(sym)}?interval=${iv[0]}&range=${iv[1]}&includePrePost=false`);
  const r = j && j.chart && j.chart.result && j.chart.result[0];
  if (!r || !r.timestamp) throw new Error('sem dados');
  const q = r.indicators.quote[0];
  let out = [];
  r.timestamp.forEach((t, i) => {
    if ([q.open[i], q.high[i], q.low[i], q.close[i]].every((x) => x != null && isFinite(x))) out.push({ t: t * 1000, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i], v: q.volume ? q.volume[i] || 0 : 0 });
  });
  if (tf === '4h') { // agrega 4 velas de 1h (alinhadas às 0/4/8/12/16/20 UTC)
    const g = new Map();
    out.forEach((x) => { const k = Math.floor(x.t / 14400000); const a = g.get(k); if (!a) g.set(k, { ...x }); else { a.h = Math.max(a.h, x.h); a.l = Math.min(a.l, x.l); a.c = x.c; a.v += x.v; } });
    out = [...g.values()];
  }
  return out.slice(-300);
}
async function getCandles(asset, tfRaw) {
  const sym = resolve(asset), tf = normTf(tfRaw);
  if (!sym) { const e = new Error('Ativo não reconhecido. Usa por exemplo EURUSD, XAUUSD, NAS100, BTCUSDT.'); e.code = 'asset'; throw e; }
  if (!tf) { const e = new Error('Timeframe inválido. Usa 1m, 5m, 15m, 1h, 4h ou 1D.'); e.code = 'tf'; throw e; }
  const key = sym.src + sym.sym + tf, hit = cache.get(key);
  if (hit && Date.now() - hit.at < 20000) return hit.v;
  let c;
  try { c = sym.src === 'binance' ? await binance(sym.sym, tf) : await yahoo(sym.sym, tf); }
  catch (err) { const e = new Error('Não consegui obter as velas de ' + sym.label + ' agora. Tenta outra vez daqui a pouco.'); e.code = 'feed'; console.error('[market]', sym.src, sym.sym, tf, err.message); throw e; }
  if (c.length < 60) { const e = new Error('Poucas velas disponíveis para ' + sym.label + ' neste timeframe.'); e.code = 'feed'; throw e; }
  const v = { candles: c, label: sym.label, tf };
  cache.set(key, { at: Date.now(), v });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  return v;
}
module.exports = { getCandles, resolve, normTf };
