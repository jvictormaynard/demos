import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answer, HANDOVER, invented, prices, RULES, type Line, type Model } from '../src/assistant.ts';
import type { Shop } from '../src/shop.ts';

const cable = { reference: 'CABO-2', name: 'Cabo USB-C 2 m', about: 'Carrega até 100 W.', price: '9,90 €', stock: 'em stock' as const };
const shop = (over: Partial<Shop> = {}) => {
  const asked: string[] = [];
  return { asked, find: async (w: string) => { asked.push(w); return [cable]; }, order: async (r: string, e: string) => { asked.push(r + '|' + e); return { reference: r, placed: '2026-12-20', state: 'Enviado' }; }, ...over };
};
const says = (...replies: (object | string | Error)[]) => {
  const saw: string[] = [];
  const model: Model = async (_s, talk) => {
    saw.push(talk);
    const r = replies.shift() ?? { pessoa: 'fim do guião' };
    if (r instanceof Error) throw r;
    return typeof r === 'string' ? r : JSON.stringify(r);
  };
  return Object.assign(model, { saw });
};
const go = (model: Model, message: string, s: Shop = shop(), history: Line[] = []) => answer(s, model, RULES('Farol', ''), history, message);

test('looks in the shop first, then answers', async () => {
  const s = shop(), m = says({ procurar: 'cabo' }, 'Claro: {"responder":"O cabo custa 9,90 €."}');
  const a = await go(m, 'Quanto custa o cabo?', s);
  assert.equal(a.say, 'O cabo custa 9,90 €.');
  assert.deepEqual(s.asked, ['cabo']);
  assert.match(m.saw[1], /LOJA: pesquisa "cabo".*9,90 €/);
});
test('a price the shop never gave does not reach the customer', async () => {
  const m = says({ responder: 'Custa 7,50 €.' }, { procurar: 'cabo' }, { responder: 'Custa 9,90 €.' });
  assert.equal((await go(m, 'Preço do cabo?')).say, 'Custa 9,90 €.');
  assert.match(m.saw[1], /O preço 7.5 não está/);
  const b = await go(says({ responder: 'Custa 7,50 €.' }, { responder: 'São 7,50 euros.' }), 'Preço do cabo?');
  assert.deepEqual([b.say, !!b.person], [HANDOVER, true]);
});
test('a price invented earlier by the assistant does not count as known', async () => {
  const b = await go(says({ responder: 'Sim, 5 €.' }, { responder: 'Sim, 5 €.' }), 'É isso?', shop(), [{ who: 'assistente', text: 'Custa 5 €.' }]);
  assert.ok(b.person);
});
test('the customer may name a budget and hear it back', async () => {
  assert.equal((await go(says({ responder: 'Até 50 € não encontrei nada.' }), 'Tem algo até 50€?')).person, undefined);
});
test('reads amounts the way people write them', () => {
  assert.deepEqual(prices('9,90 € ou €12.50, 1.299,00€, 20 euros, 65 W, 2 m, 1.299 €'), [9.9, 12.5, 1299, 20, 1299]);
});
test('a total passes only when its parts are there and add up', () => {
  const shop = ['34,90 €', '9,90 €'];
  assert.equal(invented('O carregador custa 34,90 € e o cabo 9,90 €, 44,80 € no total.', shop), null);
  assert.equal(invented('34,90 € mais 9,90 € são 44,80 €. Portes grátis a partir de 50 €.', [...shop, '50 €']), null);
  assert.equal(invented('2 cabos a 9,90 € são 19,80 €.', shop), null);
  assert.equal(invented('Fica tudo por 44,80 €.', shop), 44.8);
  assert.equal(invented('São 34,90 € mais 9,90 €, ou seja 45,80 €.', shop), 45.8);
});
test('an order needs a reference and an e-mail the customer typed', async () => {
  const s = shop();
  await go(says({ encomenda: { referencia: 'FAROLANAA', email: 'ana@example.com' } }, { responder: 'Qual é o e-mail?' }), 'Onde anda a encomenda FAROLANAA?', s);
  assert.deepEqual(s.asked, []);
  await go(says({ encomenda: { referencia: 'FAROLANAA', email: 'ana@example.com' } }, { responder: 'Foi enviada.' }), 'ana@example.com', s, [{ who: 'cliente', text: 'Onde anda a farolanaa?' }]);
  assert.deepEqual(s.asked, ['FAROLANAA|ana@example.com']);
});
test('an answer that is not JSON gets one more chance, then a person', async () => {
  assert.equal((await go(says('Olá!', { responder: 'Olá, em que posso ajudar?' }), 'Olá')).person, undefined);
  assert.ok((await go(says('Olá!', 'Olá!'), 'Olá')).person);
});
test('a silent model or a shop that is down ends with a person', async () => {
  assert.equal((await go(says(new Error('x'), new Error('x')), 'Olá')).person, 'O modelo não respondeu');
  assert.equal((await go(says({ procurar: 'cabo' }), 'cabo', shop({ find: async () => { throw new Error('500'); } }))).person, 'A loja online não respondeu');
});
test('endless searching ends with a person', async () => {
  assert.ok((await go(says(...Array(9).fill({ procurar: 'x' })), 'x')).person);
});
