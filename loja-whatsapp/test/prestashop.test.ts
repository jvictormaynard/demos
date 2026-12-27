// Runs against the PrestaShop that up.sh starts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { PrestaShop } from '../src/shop.ts';

const URL_ = 'http://127.0.0.1:5699', KEY = 'READONLYFORTRYING'.padEnd(32, '0');
const shop = new PrestaShop(URL_, KEY);
const auth = { authorization: 'Basic ' + Buffer.from(KEY + ':').toString('base64') };

test('the price is what the customer pays, tax included', async () => {
  const [p] = await shop.find('carregador 65');
  assert.deepEqual([p.reference, p.price, p.before, p.stock], ['USBC-65', '34,90 €', undefined, 'em stock']);
});
test('a discount shows the new price and the old one', async () => {
  const [p] = await shop.find('auscultadores');
  assert.deepEqual([p.price, p.before], ['31,92 €', '39,90 €']);
});
test('sold out, nearly gone and out of sale are told apart', async () => {
  const mare = await shop.find('colunas maré');
  assert.deepEqual(mare.map((p) => [p.reference, p.stock]).sort(), [['MARE-20', 'em stock'], ['MARE-40', 'esgotado']]);
  const radios = await shop.find('RADIO');
  assert.deepEqual(radios.map((p) => [p.reference, p.stock]), [['FAROL-FM', 'últimas unidades']]);
});
test('nothing found is an empty list', async () => assert.deepEqual(await shop.find('frigorífico'), []));
test('an order opens with its own e-mail', async () => {
  const o = await shop.order(' farolanaa', 'Ana.Ramos@example.com');
  assert.equal(o?.tracking, 'PT000123456');
  assert.match(o!.state, /shipped|enviad/i);
});
test('an order stays shut with another e-mail, an unknown reference or a strange one', async () => {
  assert.equal(await shop.order('FAROLANAA', 'someone@example.com'), null);
  assert.equal(await shop.order('ZZZZZZZZZ', 'ana.ramos@example.com'), null);
  assert.equal(await shop.order('A]|[1', 'ana.ramos@example.com'), null);
});
test('the key cannot write', async () => {
  for (const method of ['POST', 'PUT', 'DELETE']) {
    const r = await fetch(`${URL_}/api/products/1`, { method, headers: auth, body: method === 'DELETE' ? undefined : '<prestashop/>' });
    assert.equal(r.status, 405, method);
  }
});
test('a wrong key is an error, not an empty shop', async () => {
  await assert.rejects(new PrestaShop(URL_, 'X'.repeat(32)).find('cabo'), /answered 401/);
});
test('keeps what the shop answered, for the recorded conversations', async () => {
  const kept: Record<string, unknown[]> = {};
  const real = new PrestaShop(URL_, KEY), get = real.get.bind(real);
  real.get = async (resource, ask) => (kept[resource] = await get(resource, ask));
  await real.find('coluna radio usb auscultador bluetooth cabo carregador');
  await real.order('FAROLANAA', 'ana.ramos@example.com');
  kept.stock_availables = await get('stock_availables', { display: '[id_product,quantity]', 'filter[id_product_attribute]': '[0]', 'filter[id_product]': `[${kept.products.map((p: any) => p.id).join('|')}]` });
  assert.equal(kept.products.length, 6);
  assert.equal(kept.stock_availables.length, 6);
  if (process.env.KEEP) writeFileSync(process.env.KEEP, JSON.stringify(kept, null, 1) + '\n');
});
