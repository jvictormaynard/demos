// Finds the sentence in the chapter that answers a learner's question, or says the chapter does not cover it.
// Everything runs on the device. No language model: the answer is always a sentence from the book.
export const CHAPTER = {
  title: 'Where does rain come from?',
  parts: [
    { id: 'sun', head: 'The sun warms the water', text: [
      'The sun warms the water in rivers, dams and the sea.',
      'Some of the warm water turns into a gas called water vapour.',
      'This change from liquid to gas is called evaporation.',
      'You cannot see water vapour, but it is in the air all around you.',
      'Washing dries faster on a hot, windy day because the water evaporates more quickly.' ] },
    { id: 'cloud', head: 'Clouds form', text: [
      'Warm air carries the water vapour up into the sky.',
      'High up, the air is colder.',
      'The cold turns the water vapour back into tiny drops of liquid water.',
      'This change from gas to liquid is called condensation.',
      'Millions of tiny drops together make a cloud.' ] },
    { id: 'rain', head: 'Rain falls', text: [
      'The tiny drops in a cloud bump into each other and grow bigger.',
      'When the drops are too heavy to float, they fall as rain.',
      'If the air is very cold, they fall as snow or hail.',
      'Rain, snow and hail are all called precipitation.' ] },
    { id: 'ground', head: 'Back to the river', text: [
      'Some rain runs over the ground into streams and rivers.',
      'Some rain soaks into the soil, where plants drink it with their roots.',
      'Water that sinks deep under the ground is called groundwater.',
      'People reach groundwater by drilling a borehole.',
      'Rivers carry the water back to the sea, and the water cycle starts again.' ] },
  ],
};

const STOP = new Set(`a an the of to in on at by for from with and or but is are was were be been it its this that these those they them their there he she you your we our i me my do does did can could will would should
  what which who whom when where why how many much some any all called call name mean means tell about explain please give say said happen happens get gets go goes come comes make makes made into up out if so then than as not no word wat`.split(/\s+/));
// Words a learner may use for something the chapter says in another way. A teacher or editor keeps this list.
const SAME = { steam: 'vapour', disappear: 'evaporates', disappears: 'evaporates', dry: 'dries', clothes: 'washing', laundry: 'washing', ice: 'hail', well: 'borehole', trees: 'plants', dirt: 'soil', earth: 'ground', ocean: 'sea', lake: 'dams', invisible: 'see', vapor: 'vapour', underground: 'groundwater', wind: 'windy', dig: 'drilling', falling: 'fall', drink: 'drink', heat: 'warms' };

export const words = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z]+/).filter(w => w.length > 1 && !STOP.has(w));
export function stem(w) {
  if (w.length < 4) return w;
  w = w.replace(/ies$/, 'y').replace(/(ations?|ates?|ated|ating)$/, 'at').replace(/([^s])s$/, '$1');
  for (const e of ['ing', 'ed', 'er', 'e', 'y']) if (w.endsWith(e) && w.length - e.length >= 3) { w = w.slice(0, -e.length); break; }
  return w.replace(/([bdgmnprt])\1$/, '$1');
}
// Letters to change, add, drop or swap to turn one word into the other.
export function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
}

export function build(chapter, least = 0.6) {
  const lines = chapter.parts.flatMap(p => p.text.map((text, n) => ({ part: p.id, head: p.head, n, text, own: new Set(words(text).map(stem)), near: new Set(words(p.head).map(stem)) })));
  for (const l of lines) for (const m of lines) if (m.part === l.part && Math.abs(m.n - l.n) === 1) m.own.forEach(w => l.near.add(w));
  const vocab = new Map();
  for (const l of lines) for (const w of words(l.head + ' ' + l.text)) vocab.set(w, stem(w));
  const known = new Set(vocab.values());
  const weight = t => Math.log(1 + lines.length / (0.5 + lines.filter(l => l.own.has(t)).length));

  function read(word) {
    if (SAME[word]) return { word, stem: stem(SAME[word]) };
    if (known.has(stem(word))) return { word, stem: stem(word) };
    const room = word.length >= 8 ? 2 : word.length >= 5 ? 1 : 0;
    let best = null;
    if (room) for (const [v, s] of vocab) { const d = distance(word, v); if (d <= room && v[0] === word[0] && (!best || d < best.d)) best = { d, v, s }; }
    return best ? { word, stem: best.s, readAs: best.v } : { word, stem: null };
  }

  return function ask(question) {
    const seen = [...new Set(words(question))].map(read);
    // "How big", "how old", "how far" ask for a measurement. This chapter has none, so any sentence would be a guess.
    if (/\bhow (big|hot|cold|old|deep|far|long|heavy|high|tall|fast|much|many)\b/i.test(question) && !lines.some(l => /\d/.test(l.text))) return { found: false, measure: true, readAs: [], unknown: [] };
    if (!seen.length) return { found: false, readAs: [], unknown: [] };
    const all = seen.reduce((t, x) => t + (x.stem ? weight(x.stem) : weight('?')), 0);
    let top = null;
    for (const l of lines) {
      let p = 0, own = 0;
      for (const x of seen) if (x.stem) { if (l.own.has(x.stem)) { p += weight(x.stem); own++; } else if (l.near.has(x.stem)) p += weight(x.stem) * 0.6; }
      if (/\b(called|word|name)\b/i.test(question) && / called /.test(l.text)) p += 0.8;
      if (/^\s*why\b/i.test(question) && /because|too heavy/.test(l.text)) p += 0.4;
      if (own && (!top || p > top.p + 1e-9)) top = { p, l };
    }
    const sure = top ? Math.min(1, top.p / all) : 0;
    const readAs = seen.filter(x => x.readAs).map(x => [x.word, x.readAs]), unknown = seen.filter(x => !x.stem).map(x => x.word);
    if (sure < least) return { found: false, readAs, unknown };
    return { found: true, part: top.l.part, n: top.l.n, text: top.l.text, head: top.l.head, readAs, unknown };
  };
}

// Questions with the sentence that should come back. null: the chapter does not answer it.
export const TESTS = [
  ['What is evaporation?', 'sun', 2], ['what is evapration', 'sun', 2], ['Can we see water vapour?', 'sun', 3],
  ['Why do clothes dry fast when it is hot?', 'sun', 4], ['What does the sun do to the sea?', 'sun', 0],
  ['What is condensation?', 'cloud', 3], ['wat is condensashun', 'cloud', 3], ['What is a cloud made of?', 'cloud', 4],
  ['Is the air cold high up?', 'cloud', 1], ['Why does rain fall?', 'rain', 1], ['When does snow fall?', 'rain', 2],
  ['What is precipitation?', 'rain', 3], ['How do plants drink water?', 'ground', 1], ['How do people get groundwater?', 'ground', 3],
  ['What is water deep under the ground called?', 'ground', 2], ['Where do rivers carry the water?', 'ground', 4],
  ['What makes thunder?', null], ['How deep is the sea?', null], ['Who invented the umbrella?', null], ['What is photosynthesis?', null],
  ['How much rain falls in Durban?', null], ['Is it safe to drink river water?', null], ['What is the capital of Kenya?', null], ['Why is the sky blue?', null],
  ['How do clouds form?', 'cloud', 4], ['What is hail?', 'rain', 2], ['What is a borehole for?', 'ground', 3],
  ['What do roots do?', 'ground', 1], ['how is rain made', 'rain', 1], ['What is the water cycle?', 'ground', 4],
  ['does snow come from clouds', 'rain', 2], ['How hot is the sun?', null], ['How big is a drop?', null],
  ['Where do fish live?', null], ['What colour is a cloud?', null], ['why is the sea salty', null],
];
export function check(ask) {
  return TESTS.map(([q, part, n]) => { const r = ask(q); return { q, part, n, got: r, ok: part ? r.found && r.part === part && r.n === n : !r.found }; });
}
