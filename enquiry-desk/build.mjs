// Puts code/*.js and prompt.md into the workflow files that n8n imports.
// MODEL_URL lets the tests point at a stand-in for the model.
import { readFileSync as read, writeFileSync as write, mkdirSync } from 'node:fs';
const here = (p) => new URL(p, import.meta.url);
const file = (p) => read(here(p), 'utf8');
const url = process.env.MODEL_URL || 'https://api.anthropic.com/v1/messages';
const dir = process.env.OUT || 'workflows';

const pg = { postgres: { id: 'deskpostgres0001', name: 'Desk database' } };
let col = 0;
const node = (name, type, typeVersion, parameters, extra = {}) =>
  ({ id: name.toLowerCase().replace(/\W+/g, '-'), name, type: `n8n-nodes-base.${type}`, typeVersion, parameters, position: [220 * col++, 0], ...extra });
const sql = (name, query, values, extra) => node(name, 'postgres', 2.6,
  { operation: 'executeQuery', query, options: values ? { queryReplacement: `={{ ${values} }}` } : {} }, { credentials: pg, ...extra });
const yes = (name, value) => node(name, 'if', 2.2, { conditions: {
  options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, combinator: 'and',
  conditions: [{ id: name, leftValue: `={{ ${value} }}`, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }] }, looseTypeValidation: true, options: {} });
const reply = (name, code, body) => node(name, 'respondToWebhook', 1.4,
  { respondWith: 'json', responseBody: `={{ JSON.stringify(${body}) }}`, options: { responseCode: code } });
const hook = (name, method, path, lock) => node(name, 'webhook', 2,
  { httpMethod: method, path, responseMode: 'responseNode', options: {}, ...(lock && { authentication: 'headerAuth' }) },
  { webhookId: path, ...(lock && { credentials: { httpHeaderAuth: { id: 'deskstaffkey0001', name: 'Staff key' } } }) });
const code = (name, f) => node(name, 'code', 2, { jsCode: file(`code/${f}`) });

function save(f, id, name, nodes, links) {
  const connections = {};
  for (const [from, to, output = 0] of links) {
    const main = (connections[from] ??= { main: [] }).main;
    while (main.length <= output) main.push([]);
    main[output].push({ node: to, type: 'main', index: 0 });
    // A refusal sits right under the question that led to it.
    const at = (n) => nodes.find((x) => x.name === n);
    if (output && at(to).type.endsWith('respondToWebhook')) at(to).position = [at(from).position[0] + 60, 220];
  }
  mkdirSync(here(`${dir}/`), { recursive: true });
  write(here(`${dir}/${f}`), JSON.stringify({ id, name, nodes, connections, settings: { executionOrder: 'v1' } }, null, 2) + '\n');
  col = 0;
}

save('1-intake.json', 'deskintake000001', 'Enquiry desk 1: intake', [
  hook('New enquiry', 'POST', 'enquiry'),
  code('Check', 'check.js'),
  yes('Complete?', '$json.ok'),
  sql('Save once', 'insert into enquiries (key, name, contact, message) values ($1, $2, $3, $4) on conflict (key) do nothing returning id',
    '[$json.key, $json.name, $json.contact, $json.message]', { alwaysOutputData: true }),
  yes('First time?', '!!$json.id'),
  reply('Say it arrived', 202, '{ received: true, id: $json.id }'),
  yes('Safe to wait?', "!$('Check').first().json.danger"),
  node('Ask the model', 'httpRequest', 4.2, {
    method: 'POST', url, authentication: 'genericCredentialType', genericAuthType: 'httpHeaderAuth',
    sendHeaders: true, headerParameters: { parameters: [{ name: 'anthropic-version', value: '2023-06-01' }] },
    sendBody: true, specifyBody: 'json',
    jsonBody: `={{ JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 600, system: ${JSON.stringify(file('prompt.md'))}, messages: [{ role: 'user', content: 'Message:\\n' + $('Check').first().json.message }] }) }}`,
    options: { timeout: 30000 },
  }, { credentials: { httpHeaderAuth: { id: 'deskmodelkey0001', name: 'Model key' } }, retryOnFail: true, maxTries: 3, waitBetweenTries: 1000, onError: 'continueRegularOutput' }),
  code('Decide', 'decide.js'),
  sql('Put on the desk', "update enquiries set route = $2, reason = $3, facts = $4::jsonb, draft = $5, status = 'waiting' where id = $1 and status = 'received'",
    '[$json.id, $json.route, $json.reason, $json.facts, $json.draft]'),
  reply('Ask again', 400, '{ received: false, missing: $json.missing }'),
  reply('Already here', 200, '{ received: true, repeated: true }'),
], [
  ['New enquiry', 'Check'], ['Check', 'Complete?'], ['Complete?', 'Save once'], ['Complete?', 'Ask again', 1],
  ['Save once', 'First time?'], ['First time?', 'Say it arrived'], ['First time?', 'Already here', 1],
  ['Say it arrived', 'Safe to wait?'], ['Safe to wait?', 'Ask the model'], ['Safe to wait?', 'Decide', 1],
  ['Ask the model', 'Decide'], ['Decide', 'Put on the desk'],
]);

save('2-send.json', 'desksend00000001', 'Enquiry desk 2: a person sends', [
  hook('Send pressed', 'POST', 'send', true),
  sql('Claim it', `with claimed as (
  update enquiries set status = 'sent', sent_at = now(), sent_by = $2, draft = $3
  where id = $1 and status = 'waiting' and $2 <> '' and $3 <> '' returning id, contact, draft)
insert into outbox (enquiry_id, contact, body) select id, contact, draft from claimed returning enquiry_id`,
    "[Number($json.body.id) || 0, String($json.body.by ?? '').trim(), String($json.body.text ?? '').trim()]", { alwaysOutputData: true }),
  yes('Was it mine to send?', '!!$json.enquiry_id'),
  reply('Sent', 200, '{ sent: true }'),
  reply('Not sent', 409, "{ sent: false, why: 'Already sent, not ready, or missing a name or text.' }"),
], [['Send pressed', 'Claim it'], ['Claim it', 'Was it mine to send?'], ['Was it mine to send?', 'Sent'], ['Was it mine to send?', 'Not sent', 1]]);

save('3-left-behind.json', 'deskbehind000001', 'Enquiry desk 3: nothing left behind', [
  node('Every minute', 'scheduleTrigger', 1.2, { rule: { interval: [{ field: 'minutes', minutesInterval: 1 }] } }),
  sql('Hand to a person', "update enquiries set status = 'waiting', route = 'person', reason = 'The run stopped before a decision.' where status = 'received' and received_at < now() - interval '3 minutes'"),
], [['Every minute', 'Hand to a person']]);
