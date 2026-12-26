import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { novo, responder, total, acha } from './balcao.mjs';
const cat = JSON.parse(readFileSync(new URL('./catalogo.json', import.meta.url)));
const fala = (msgs, i = 'pt') => msgs.reduce((r, m) => { const x = responder(r.estado, m, cat, i); return { ...x, falas: [...r.falas, x.fala] }; }, { estado: novo(), falas: [] });

test('preço e estoque saem do catálogo', () => {
  const r = fala(['quanto custa a furadeira?']);
  assert.match(r.fala, /R\$ 189,90/); assert.match(r.fala, /64/); assert.equal(r.fonte, 'FU-13');
});
test('pedido completo vai para o vendedor com total certo', () => {
  const r = fala(['quero 3 furadeiras', 'e 2 máscaras de solda', 'pode fechar']);
  assert.deepEqual(r.estado.pedido, { 'FU-13': 3, 'MS-20': 2 });
  assert.equal(total(r.estado, cat).toFixed(2), '727.50'); assert.equal(r.estado.motivo, 'fechar');
});
test('abaixo do mínimo não fecha', () => {
  const r = fala(['quero 2 jogos de soquete', 'pode fechar']);
  assert.equal(r.estado.motivo, null); assert.match(r.fala, /mínimo/);
});
test('mais do que o estoque chama uma pessoa e não anota', () => {
  const r = fala(['preciso de 10 chaves de impacto']);
  assert.equal(r.estado.motivo, 'estoque'); assert.deepEqual(r.estado.pedido, {});
});
test('medida não vira quantidade', () => {
  assert.deepEqual(fala(['tem parafusadeira de 21 v?']).estado.pedido, {});
  assert.deepEqual(fala(['furadeira de 650w']).estado.pedido, {});
});
test('número sozinho vale para o último produto', () => {
  assert.deepEqual(fala(['tem lavadora?', '4']).estado.pedido, { 'LV-14': 4 });
});
test('desconto, defeito e cidade fora da lista vão para uma pessoa', () => {
  assert.equal(fala(['tem desconto para 50?']).estado.motivo, 'desconto');
  assert.equal(fala(['a furadeira veio com defeito']).estado.motivo, 'problema');
  assert.equal(fala(['quanto demora a entrega?', 'Manaus']).estado.motivo, 'entrega');
});
test('depois que uma pessoa assume, o atendente não fala', () => {
  assert.equal(fala(['quero falar com um vendedor', 'quanto custa a furadeira?']).fala, null);
});
test('o que não está no catálogo não ganha preço', () => {
  const r = fala(['vocês têm betoneira?', 'betoneira de 400 litros']);
  assert.equal(r.estado.motivo, 'nao_sei'); assert.ok(r.falas.every(x => !/R\$/.test(x)));
});
test('uso leva às opções certas', () => {
  assert.deepEqual(acha('algo para soldar portão', cat).map(p => p.cod), ['MS-20', 'IN-16']);
});
test('em espanhol', () => {
  const r = fala(['necesito 4 taladros', '¿cuánto tarda el envío a Curitiba?', 'ciérralo'], 'es');
  assert.match(r.falas[0], /759,60/); assert.match(r.falas[1], /4 días hábiles/); assert.equal(r.estado.motivo, 'fechar');
});
test('dois produtos na mesma mensagem entram os dois', () => {
  const r = fala(['quero 3 furadeiras e 2 máscaras']);
  assert.deepEqual(r.estado.pedido, { 'FU-13': 3, 'MS-20': 2 }); assert.match(r.fala, /3 × Furadeira.* e 2 × Máscara.*727,50/);
});
