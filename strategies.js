/* Estratégias KING JOTTA — regras nossas.
   Cada estratégia é uma checklist com pesos. A IA lê o gráfico e responde sim/não a cada ponto;
   o SERVIDOR calcula a pontuação e o risco/retorno e corta o sinal se as regras não passarem. */
const STRATEGIES = [
  {
    id: 'KJ1', nome: 'KJ Pullback de Tendência', min: 70,
    quando: 'Tendência clara (HH/HL ou LH/LL) e o preço recua a um nível/zona/média antes de retomar.',
    entrada: 'Na vela de confirmação do recuo, a favor da tendência.',
    stop: 'Além do último swing do recuo (lado invalidado).', alvo: 'Último topo/fundo da tendência e depois o próximo nível.',
    checklist: [
      ['tendencia_clara', 'Estrutura de tendência clara (pelo menos 2 topos/fundos sucessivos)', 25],
      ['recuo_nivel', 'O recuo chegou a um suporte/resistência, zona ou média já respeitada', 25],
      ['vela_confirmacao', 'Vela de confirmação no nível (rejeição, pin bar, engolfo)', 25],
      ['espaco_alvo', 'Há espaço livre até ao alvo sem nível forte pelo meio', 15],
      ['volume_momentum', 'Volume/momentum (RSI, MACD, velas) a favor da retoma', 10],
    ],
  },
  {
    id: 'KJ2', nome: 'KJ Reteste de Rompimento', min: 70,
    quando: 'O preço rompeu um nível importante com fecho claro e volta a testá-lo do outro lado.',
    entrada: 'No reteste, na vela que confirma que o nível mudou de papel.',
    stop: 'Do outro lado do nível rompido.', alvo: 'Medida do range rompido ou próximo nível.',
    checklist: [
      ['nivel_testado', 'Nível horizontal testado 2 ou mais vezes antes do rompimento', 25],
      ['fecho_rompimento', 'Rompimento com fecho de vela claro (não só pavio)', 25],
      ['reteste', 'O preço está a retestar o nível rompido', 25],
      ['confirmacao_reteste', 'Vela de rejeição no reteste', 15],
      ['sem_nivel_perto', 'Sem nível forte colado ao alvo', 10],
    ],
  },
  {
    id: 'KJ3', nome: 'KJ Rejeição em Nível', min: 75,
    quando: 'O preço toca um nível/zona forte (vários toques) e mostra rejeição clara.',
    entrada: 'No fecho da vela de rejeição.', stop: 'Além do pavio da vela de rejeição e do nível.',
    alvo: 'Meio do range e depois o nível oposto.',
    checklist: [
      ['nivel_forte', 'Nível/zona com 3 ou mais toques ou confluência com HTF', 30],
      ['rejeicao', 'Pavio longo/engolfo/estrela com fecho de volta para dentro', 30],
      ['contexto_range', 'Mercado em range ou nível a favor da tendência maior', 20],
      ['espaco_alvo', 'Espaço até ao alvo >= risco x mínimo pedido', 20],
    ],
  },
  {
    id: 'KJ4', nome: 'KJ Falso Rompimento (Sweep)', min: 75,
    quando: 'O preço fura um topo/fundo óbvio, apanha stops e volta rapidamente para dentro.',
    entrada: 'No fecho da vela que volta para dentro do nível.', stop: 'Além do extremo do pavio do sweep.',
    alvo: 'Lado oposto do range ou liquidez seguinte.',
    checklist: [
      ['liquidez_obvia', 'Topo/fundo óbvio com stops acumulados (toques iguais)', 25],
      ['sweep', 'Pavio fura o nível mas o fecho fica de volta dentro', 30],
      ['reversao_forte', 'Vela de reversão forte (corpo grande no sentido oposto)', 25],
      ['contra_rompimento', 'Sem fecho consecutivo fora do nível (não é rompimento real)', 20],
    ],
  },
];

const order = (id) => STRATEGIES.find((s) => s.id === id);

function promptBlock() {
  return STRATEGIES.map((s) =>
    `${s.id} · ${s.nome} (pontuação mínima ${s.min})\n  Quando: ${s.quando}\n  Entrada: ${s.entrada}\n  Stop: ${s.stop}\n  Alvo: ${s.alvo}\n  Checklist (responde true/false a cada id):\n` +
    s.checklist.map(([id, t, p]) => `   - ${id} (${p}): ${t}`).join('\n')).join('\n');
}

/* Regras duras aplicadas DEPOIS da IA. Devolve o resultado corrigido. */
function enforce(r, rrMin, soft) {
  const out = { ...r };
  const sinal = ['COMPRAR', 'VENDER', 'ESPERAR'].includes(out.sinal) ? out.sinal : 'ESPERAR';
  const cut = (why) => {
    out.sinal = 'ESPERAR'; out.tipo_entrada = 'nenhuma'; out.entrada = null; out.stop_loss = null; out.take_profits = [];
    out.contra = [...(Array.isArray(out.contra) ? out.contra : []), why];
    out.confianca = Math.min(+out.confianca || 0, 40);
    if (!out.o_que_esperar) out.o_que_esperar = 'Espera que uma estratégia KJ fique completa: ' + why;
    return out;
  };
  const weak = (why, cap) => { out.contra = [...(Array.isArray(out.contra) ? out.contra : []), why]; out.confianca = Math.min(+out.confianca || 0, cap); return null; };
  const st = order(out.estrategia && out.estrategia.id);
  if (st && out.estrategia && out.estrategia.checklist) {
    const ck = out.estrategia.checklist;
    out.score = st.checklist.reduce((a, [id, , p]) => a + (ck[id] === true ? p : 0), 0);
    out.estrategia_nome = st.nome;
  } else { out.score = 0; }
  out.sinal = sinal;
  if (out.legivel === false) out.problema_imagem = ((out.problema_imagem || 'A imagem não tem informação suficiente.') + ' Dica: usa uma print do teu gráfico real, com o eixo de preços (números do lado direito) visível.').slice(0, 400);
  if (sinal === 'ESPERAR') return out;
  let soften = false;
  if (!st) { if (!soft) return cut('Nenhuma estratégia KJ aplicável a este gráfico.'); soften = true; out.estrategia_nome = 'Viés técnico (sem estratégia KJ completa)'; weak('Nenhuma estratégia KJ completa: entrada de risco maior, usa tamanho reduzido.', 55); }
  else if (out.score < st.min) { if (!soft) return cut(`${st.nome}: pontuação ${out.score}/${st.min} (regras incompletas).`); soften = true; weak(`${st.nome}: pontuação ${out.score}/${st.min}, regras incompletas. Entrada de risco maior, usa tamanho reduzido.`, 55); }
  const e = +out.entrada, s = +out.stop_loss, tps = (out.take_profits || []).map(Number).filter((x) => isFinite(x));
  if (![e, s].every(isFinite) || !tps.length) return cut('Plano incompleto (entrada, stop ou alvos em falta).');
  const long = sinal === 'COMPRAR';
  if (long ? !(s < e) : !(s > e)) return cut('Stop do lado errado da entrada.');
  if (tps.some((t) => (long ? t <= e : t >= e))) return cut('Alvo do lado errado da entrada.');
  const risk = Math.abs(e - s), reward = Math.abs(tps[tps.length - 1] - e);
  const rr = risk > 0 ? reward / risk : 0;
  out.risco_retorno = Math.round(rr * 100) / 100;
  if (rr < rrMin) { if (!soft) return cut(`Risco/retorno ${out.risco_retorno} abaixo do mínimo ${rrMin}.`); weak(`Risco/retorno ${out.risco_retorno} abaixo do mínimo ${rrMin}.`, 50); }
  if (!soften) out.confianca = Math.min(+out.confianca || 0, Math.max(30, Math.round(out.score - 5)));
  return out;
}

module.exports = { STRATEGIES, promptBlock, enforce };
