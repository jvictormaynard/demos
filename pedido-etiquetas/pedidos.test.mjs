import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from './pedidos.mjs';
const ped = (s, n) => s.pedidos.find(p => p.n === n);

test('o preço por peça cai nas faixas certas', () => {
  assert.equal(P.preco('decalque', 499).un, 1.9);
  assert.equal(P.preco('decalque', 500).un, 1.35);
  assert.equal(P.preco('decalque', 2000).total, 1960);
  assert.throws(() => P.preco('decalque', 0));
  assert.throws(() => P.preco('decalque', 1.5));
});
test('orçamento novo recebe o próximo número e não mexe no estoque', () => {
  const a = P.inicial(), s = P.orcar(a, { cliente: ' Spa Lua ', produto: 'termo', qtd: 700 });
  assert.equal(ped(s, 325).cliente, 'Spa Lua');
  assert.deepEqual(s.materiais, a.materiais);
  assert.equal(a.pedidos.length, 7);
});
test('aprovar com material reserva e marca o prazo em dias úteis', () => {
  const s = P.aprovar(P.inicial(), 324);
  assert.equal(ped(s, 324).etapa, 'impressao');
  assert.equal(ped(s, 324).prazo, '2027-01-13');
  assert.equal(s.materiais.filme.reservado, 36);
  assert.equal(s.materiais.filme.saldo, 140);
});
test('aprovar sem material para o pedido e não reserva nada', () => {
  const s = P.aprovar(P.inicial(), 323);
  assert.equal(ped(s, 323).etapa, 'espera');
  assert.equal(s.materiais.chip.reservado, 0);
  assert.deepEqual(P.falta(s, ped(s, 323)), [{ id: 'chip', qtd: 2400, falta: 1500 }]);
});
test('a compra sugerida cobre o pedido parado e repõe o mínimo', () => {
  const s = P.aprovar(P.inicial(), 323), a = P.resumo(s).avisos.find(a => a.id === 'chip');
  assert.equal(a.comprar, 2000);
  assert.deepEqual(a.parados, [323]);
  const r = P.receber(s, 'chip', a.comprar);
  assert.equal(ped(r, 323).etapa, 'impressao');
  assert.equal(P.livre(r.materiais.chip), 500);
  assert.equal(P.resumo(r).avisos.some(a => a.id === 'chip'), false);
});
test('chegada parcial não libera o pedido', () => {
  assert.equal(ped(P.receber(P.aprovar(P.inicial(), 323), 'chip', 100), 323).etapa, 'espera');
});
test('material que chega vai primeiro para o pedido mais antigo', () => {
  let s = P.orcar(P.inicial(), { cliente: 'B', produto: 'rfid', qtd: 1000 });
  s = P.aprovar(P.aprovar(s, 325), 323);
  s = P.receber(s, 'chip', 1500);
  assert.equal(ped(s, 323).etapa, 'impressao');
  assert.equal(ped(s, 325).etapa, 'espera');
});
test('imprimir dá baixa no estoque uma vez só', () => {
  let s = P.imprimir(P.inicial(), 320);
  assert.equal(s.materiais.filme.saldo, 110);
  assert.equal(s.materiais.filme.reservado, 0);
  s = P.imprimir(P.conferir(s, 320, 1400), 320);
  assert.equal(s.materiais.filme.saldo, 108);
});
test('peça com defeito volta para a impressão só com o que falta', () => {
  let s = P.conferir(P.inicial(), 319, 560);
  assert.equal(ped(s, 319).etapa, 'impressao');
  assert.match(ped(s, 319).historico.at(-1).texto, /40 para refazer/);
  s = P.conferir(P.imprimir(s, 319), 319, 40);
  assert.equal(ped(s, 319).etapa, 'expedicao');
  assert.throws(() => P.conferir(P.inicial(), 319, 601));
});
test('nada sai sem conferência', () => {
  assert.throws(() => P.despachar(P.inicial(), 320));
  assert.equal(ped(P.despachar(P.inicial(), 322), 322).etapa, 'entregue');
});
test('o atraso aparece até o pedido sair', () => {
  let s = P.inicial();
  assert.deepEqual(P.resumo(s).avisos.filter(a => a.tipo === 'atraso').map(a => a.n), [319]);
  s = P.despachar(P.conferir(s, 319, 600), 319);
  assert.equal(P.resumo(s).avisos.some(a => a.tipo === 'atraso'), false);
});
