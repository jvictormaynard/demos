// The model's answer comes in here. Nothing it says is used until it passes these checks.
const e = $('Check').first().json;
const out = (route, reason, facts = {}, draft = '') =>
  [{ json: { id: $('Save once').first().json.id, route, reason, facts: JSON.stringify(facts), draft } }];
const first = e.name.split(' ')[0];

if (e.danger) return out('call now', 'The message mentions gas or carbon monoxide.', {}, '');

let a;
try {
  const raw = $input.first().json.content[0].text;
  a = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
} catch {
  return out('person', 'The model gave no usable answer, so nobody has read this yet.');
}

const flat = (s) => String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const kinds = ['repair', 'quote', 'change', 'complaint', 'other', 'not a customer'];
if (!kinds.includes(a.kind)) return out('person', 'The model answered with a kind that is not on the list.');
if (!a.evidence || !flat(e.message).includes(flat(a.evidence)))
  return out('person', 'The words the model quoted are not in the message.');

// Facts are kept only when the customer wrote them.
const facts = {}, dropped = [];
for (const k of ['postcode', 'equipment', 'when']) {
  if (!a[k]) continue;
  if (flat(e.message).includes(flat(a[k]))) facts[k] = a[k]; else dropped.push(k);
}
if (a.kind === 'not a customer') return out('no reply', `“${a.evidence}”`, facts);

// A reply may ask or acknowledge. Prices, times and promises are for a person to write.
const promise = /[£$€]|\bfree\b|\bguarantee|\b(we'll|we will|we can|someone will)\b.{0,40}\b(today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d)/i;
let draft = String(a.reply ?? '').trim(), note = '';
// A phone number the customer didn't write came from the model's memory, even when it happens to be right.
const digits = (s) => s.replace(/(?<=\d)[ -](?=\d)/g, '').match(/\d{5,}/g) ?? [];
const ownNumber = digits(draft).some((d) => !digits(e.message).includes(d));
if (!draft || draft.length > 600 || ownNumber || promise.test(draft)) {
  note = ' The drafted reply had a promise, a price or a number nobody gave it, so this is the standard one.';
  draft = `Hi ${first}, thanks for getting in touch. We have your message and will come back to you.`;
}
if (dropped.length) note += ` Left out, not in the message: ${dropped.join(', ')}.`;
return out(['other', 'complaint'].includes(a.kind) ? 'person' : a.kind, `“${a.evidence}”${note}`, facts, draft);
