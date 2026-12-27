// Regras do sistema: orçamento, estoque, produção e expedição. Sem tela e sem rede, para poder testar.
export const HOJE = '2027-01-05';

export const PRODUTOS = {
  decalque: { nome: 'Decalque com logotipo', faixas: [[1, 1.9], [500, 1.35], [2000, 0.98]], dias: 6, usa: { filme: 0.02, cola: 0.004 } },
  termo: { nome: 'Etiqueta termoadesiva', faixas: [[1, 0.85], [500, 0.6], [2000, 0.44]], dias: 5, usa: { fita: 0.05 } },
  rfid: { nome: 'Etiqueta RFID', faixas: [[1, 6.4], [500, 5.2], [2000, 4.55]], dias: 9, usa: { chip: 1, fita: 0.05 } },
  reparo: { nome: 'Reparo termoadesivo', faixas: [[1, 1.2], [500, 0.92], [2000, 0.7]], dias: 4, usa: { tecido: 0.01, cola: 0.003 } },
};
export const ETAPAS = ['orcamento', 'espera', 'impressao', 'conferencia', 'expedicao', 'entregue'];

const arred = (v, casas = 2) => Math.round((v + Number.EPSILON) * 10 ** casas) / 10 ** casas;
const copia = s => structuredClone(s);
const pega = (s, n) => { const p = s.pedidos.find(p => p.n === n); if (!p) throw new Error(`Pedido ${n} não existe`); return p; };
const anota = (p, texto) => p.historico.push({ dia: HOJE, texto });
export const nMil = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export function somaDiasUteis(data, dias) {
  const d = new Date(data + 'T12:00:00Z');
  while (dias > 0) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6) dias--; }
  return d.toISOString().slice(0, 10);
}
export function preco(produto, qtd) {
  if (!Number.isInteger(qtd) || qtd < 1) throw new Error('A quantidade precisa ser um número inteiro maior que zero');
  const un = PRODUTOS[produto].faixas.filter(([min]) => qtd >= min).at(-1)[1];
  return { un, total: arred(un * qtd) };
}
export const precisa = (produto, qtd) => Object.entries(PRODUTOS[produto].usa).map(([id, un]) => ({ id, qtd: arred(un * qtd, 1) }));
export const livre = m => arred(m.saldo - m.reservado, 1);

export function orcar(estado, { cliente, produto, qtd }) {
  if (!cliente?.trim()) throw new Error('Falta o nome do cliente');
  const s = copia(estado), n = Math.max(...s.pedidos.map(p => p.n)) + 1;
  const p = { n, cliente: cliente.trim(), produto, qtd, ...preco(produto, qtd), etapa: 'orcamento', boas: 0, prazo: null, historico: [] };
  anota(p, 'Orçamento feito');
  s.pedidos.push(p);
  return s;
}
export function falta(estado, p) {
  return precisa(p.produto, p.qtd).map(x => ({ ...x, falta: arred(x.qtd - livre(estado.materiais[x.id]), 1) })).filter(x => x.falta > 0);
}
function reserva(s, p) {
  for (const x of precisa(p.produto, p.qtd)) s.materiais[x.id].reservado = arred(s.materiais[x.id].reservado + x.qtd, 1);
  p.etapa = 'impressao';
  p.prazo = somaDiasUteis(HOJE, PRODUTOS[p.produto].dias);
  anota(p, 'Material reservado, entrou na produção');
}
export function aprovar(estado, n) {
  const s = copia(estado), p = pega(s, n);
  if (p.etapa !== 'orcamento') throw new Error('Só um orçamento pode ser aprovado');
  anota(p, 'Cliente aprovou');
  if (falta(s, p).length) { p.etapa = 'espera'; anota(p, 'Falta material, esperando a compra'); } else reserva(s, p);
  return s;
}
// Chegou material: entra no estoque e libera os pedidos parados, na ordem em que foram feitos.
export function receber(estado, id, qtd) {
  if (!(qtd > 0)) throw new Error('A quantidade precisa ser maior que zero');
  const s = copia(estado);
  s.materiais[id].saldo = arred(s.materiais[id].saldo + qtd, 1);
  for (const p of s.pedidos.filter(p => p.etapa === 'espera').sort((a, b) => a.n - b.n)) if (!falta(s, p).length) reserva(s, p);
  return s;
}
export function imprimir(estado, n) {
  const s = copia(estado), p = pega(s, n);
  if (p.etapa !== 'impressao') throw new Error('O pedido não está na impressão');
  if (!p.baixado) {
    for (const x of precisa(p.produto, p.qtd)) { const m = s.materiais[x.id]; m.saldo = arred(m.saldo - x.qtd, 1); m.reservado = arred(m.reservado - x.qtd, 1); }
    p.baixado = true;
  }
  p.etapa = 'conferencia';
  anota(p, `Impressas ${nMil(p.qtd - p.boas)} peças`);
  return s;
}
// Peça com defeito não vai para o cliente: o pedido volta para a impressão só com o que falta.
export function conferir(estado, n, boas) {
  const s = copia(estado), p = pega(s, n);
  if (p.etapa !== 'conferencia') throw new Error('O pedido não está na conferência');
  const resta = p.qtd - p.boas;
  if (!Number.isInteger(boas) || boas < 0 || boas > resta) throw new Error(`Informe de 0 a ${nMil(resta)} peças boas`);
  p.boas += boas;
  const refazer = p.qtd - p.boas;
  p.etapa = refazer ? 'impressao' : 'expedicao';
  anota(p, refazer ? `${nMil(boas)} boas, ${nMil(refazer)} para refazer` : 'Conferido, quantidade completa');
  if (refazer) {
    for (const x of precisa(p.produto, refazer)) { const m = s.materiais[x.id]; m.saldo = arred(Math.max(m.reservado, m.saldo - x.qtd), 1); }
  }
  return s;
}
export function despachar(estado, n) {
  const s = copia(estado), p = pega(s, n);
  if (p.etapa !== 'expedicao') throw new Error('O pedido ainda não passou pela conferência');
  p.etapa = 'entregue';
  anota(p, `Despachado com ${nMil(p.boas)} peças`);
  return s;
}
export function resumo(s) {
  const abertos = s.pedidos.filter(p => ['impressao', 'conferencia', 'expedicao'].includes(p.etapa));
  const avisos = [];
  for (const p of abertos.filter(p => p.prazo < HOJE)) avisos.push({ tipo: 'atraso', n: p.n });
  const compra = {};
  for (const p of s.pedidos.filter(p => p.etapa === 'espera')) for (const x of precisa(p.produto, p.qtd)) compra[x.id] = arred((compra[x.id] ?? 0) + x.qtd, 1);
  for (const [id, m] of Object.entries(s.materiais)) {
    const comprar = arred((compra[id] ?? 0) + m.minimo - livre(m), 1);
    if (comprar > 0) avisos.push({ tipo: 'compra', id, comprar, parados: s.pedidos.filter(p => p.etapa === 'espera' && falta(s, p).some(x => x.id === id)).map(p => p.n) });
  }
  return { avisos, emProducao: arred(abertos.reduce((t, p) => t + p.total, 0)), entregue: arred(s.pedidos.filter(p => p.etapa === 'entregue').reduce((t, p) => t + p.total, 0)) };
}

export function inicial() {
  const m = (nome, un, saldo, reservado, minimo) => ({ nome, un, saldo, reservado, minimo });
  const p = (n, cliente, produto, qtd, etapa, prazo, historico, extra = {}) => ({ n, cliente, produto, qtd, ...preco(produto, qtd), etapa, boas: 0, prazo, historico: historico.map(([dia, texto]) => ({ dia, texto })), ...extra });
  return {
    materiais: { filme: m('Filme de transferência', 'm', 140, 30, 60), fita: m('Fita de poliéster', 'm', 410, 60, 120), chip: m('Chip RFID', 'un', 900, 0, 500), cola: m('Cola em pó', 'kg', 21, 6, 8), tecido: m('Tecido adesivo', 'm', 38, 0, 15) },
    pedidos: [
      p(318, 'Hospital Santa Lídia', 'reparo', 800, 'entregue', '2027-01-04', [['2026-12-28', 'Cliente aprovou'], ['2027-01-04', 'Despachado com 800 peças']], { boas: 800, baixado: true }),
      p(319, 'Hotel Mirante', 'decalque', 600, 'conferencia', '2027-01-04', [['2026-12-23', 'Cliente aprovou'], ['2026-12-30', 'Impressas 600 peças']], { baixado: true }),
      p(320, 'Lavanderia Ponto Alto', 'decalque', 1500, 'impressao', '2027-01-11', [['2026-12-30', 'Cliente aprovou'], ['2026-12-30', 'Material reservado, entrou na produção']]),
      p(321, 'Clínica Aurora', 'termo', 1200, 'impressao', '2027-01-08', [['2026-12-30', 'Cliente aprovou'], ['2026-12-30', 'Material reservado, entrou na produção']]),
      p(322, 'Uniformes Barra', 'termo', 450, 'expedicao', '2027-01-07', [['2026-12-29', 'Cliente aprovou'], ['2027-01-04', 'Conferido, quantidade completa']], { boas: 450, baixado: true }),
      p(323, 'Rede Hospitalar Ipê', 'rfid', 2400, 'orcamento', null, [['2027-01-04', 'Orçamento feito']]),
      p(324, 'Pousada do Farol', 'decalque', 300, 'orcamento', null, [['2027-01-05', 'Orçamento feito']]),
    ],
  };
}
