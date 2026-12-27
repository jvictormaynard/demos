// What code can know for sure, before any model reads the message.
const b = $input.first().json.body ?? {};
const text = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const name = text(b.name, 80), contact = text(b.contact, 120), message = text(b.message, 2000);
const missing = [];
if (!name) missing.push('name');
if (!/^\S+@\S+\.\S+$/.test(contact) && contact.replace(/\D/g, '').length < 9) missing.push('contact');
if (message.length < 5) missing.push('message');

// The form sends a delivery id. Without one, the same words from the same person count as the same enquiry.
const key = text(b.delivery_id, 100) || [contact, message].join('|').toLowerCase();
// A gas or carbon monoxide report never waits for a model.
const danger = /smell(s|ing)?\b.{0,20}\bgas\b|\bgas (leak|smell)|carbon monoxide|\bco alarm/i.test(message);
return [{ json: { name, contact, message, key, danger, missing, ok: missing.length === 0 } }];
