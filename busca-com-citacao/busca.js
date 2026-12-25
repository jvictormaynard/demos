// Busca com citação: referência direta (livro, capítulo, versículo) e busca por palavras (BM25) em janelas de versículos.
(function (raiz) {
  const PARE = new Set(('a o as os um uma uns umas de do da dos das em no na nos nas por pelo pela pelos pelas para pra com sem sob sobre e ou mas que se como quando onde qual quais quem quanto quantos quanta quantas porque ao aos à às ' +
    'ele ela eles elas eu tu voce nos vos meu minha meus minhas seu sua seus suas teu tua isso isto aquilo este esta esse essa aquele aquela era eram foi foram ser sao esta estao estava tem ter tinha ha havia fez fazer fizeram faz ' +
    'diz dizem dizer disse fala falam falar conta acontece aconteceu segundo texto devo deve posso pode podia muito mais menos ja nao sim lhe lhes me te lo la antes depois durante algum alguma alguem existe verdade ir ia vai').split(' '));
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Radical simples: tira plural e as terminações mais comuns do português.
  function radical(w) {
    if (w.length < 4 || /\d/.test(w)) return w;
    w = w.replace(/oes$|aes$|aos$/, 'ao').replace(/eis$/, 'el').replace(/ais$/, 'al').replace(/ns$/, 'm').replace(/([^s])s$/, '$1');
    for (const f of ['amentos', 'amento', 'imento', 'idade', 'mente', 'aram', 'eram', 'iram', 'ando', 'endo', 'indo', 'ados', 'idos', 'ada', 'ida', 'ado', 'ido', 'ava', 'ou', 'eu', 'iu', 'ar', 'er', 'ir', 'am', 'em', 'a', 'e', 'o'])
      if (w.endsWith(f) && w.length - f.length >= 3) return w.slice(0, -f.length);
    return w;
  }
  // O texto é do século 18. Quem pergunta hoje usa outras palavras.
  const SINONIMOS = {
    cachorro: 'cão', cegueira: 'cego olhos', remedio: 'fel medicamento', curou: 'sarou sararão', matou: 'morto mortos degolou passou espada cortou cabeça', madeira: 'pau lenho', riqueza: 'riquezas ouro prata',
    fofoca: 'língua mexeriqueiro detração murmuração', rezar: 'orar oração', orar: 'oração', briga: 'contenda', dinheiro: 'prata talentos', torturados: 'atormentando açoites', esmagado: 'debaixo caiu',
    acordo: 'aliança tratado amizade', lutar: 'pelejar batalha atacar', companheiro: 'anjo', viagem: 'caminho', velho: 'velhice', medo: 'temor temais', escondeu: 'tapou caverna', levado: 'trasladado arrebatado',
    'livre-arbitrio': 'conselho deixado mão', humano: 'homem', errado: 'embriaguez pecado', durou: 'dias', festa: 'celebraram', reconhecer: 'achou prova', fabrica: 'artífice fez', idolos: 'ídolo deuses', deuses: 'ídolos',
    escreveu: 'escrito palavras livro', morreu: 'morte acabou', socorro: 'misericórdia', tratar: 'honra ampara', confiar: 'confiança', filhos: 'filho', casamento: 'mulher esposa', inveja: 'invejoso', preguica: 'preguiçoso'
  };
  const LIVROS = { TOB: 'tobias|tobit|tb|tob', JDT: 'judite|jt|jdt', WIS: 'sabedoria|sab|sb', SIR: 'eclesiastico|sirac|siracida|eclo|sir', BAR: 'baruc|baruque|br|bar', '1MA': '(?:1|i|primeiro) ?(?:macabeus|mac|mc)', '2MA': '(?:2|ii|segundo) ?(?:macabeus|mac|mc)' };
  const termos = s => norm(s).split(/[^a-z0-9-]+/).filter(w => w.length > 1 && !PARE.has(w));

  function criar(livros, op) {
    op = Object.assign({ janela: 3, minimo: 0.5, k1: 1.2, b: 0.6, peso: 0.7 }, op);
    const janelas = [], df = new Map(), porRef = new Map();
    for (const l of livros) for (let i = 0; i < l.v.length; i++) {
      porRef.set(l.id + ' ' + l.v[i][0] + ',' + l.v[i][1], { l, i });
      const vs = []; for (let j = i; j < l.v.length && j < i + op.janela && l.v[j][0] === l.v[i][0]; j++) vs.push(l.v[j]);
      const tf = new Map(); let n = 0;
      for (const v of vs) for (const w of termos(v[2])) { const r = radical(w); tf.set(r, (tf.get(r) || 0) + 1); n++; }
      for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
      janelas.push({ l, cap: vs[0][0], de: vs[0][1], ate: vs[vs.length - 1][1], vs, tf, n });
    }
    const N = janelas.length, media = janelas.reduce((s, j) => s + j.n, 0) / N;
    const idf = t => Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));

    function referencia(q) {
      const s = norm(q).trim().replace(/[?.!]+$/, '');
      for (const id in LIVROS) {
        const m = s.match(new RegExp('(?:^|\\s)(?:' + LIVROS[id] + ')\\s*(\\d{1,2})(?:\\s*[,:. ]\\s*(\\d{1,2})(?:\\s*(?:-|a|ate)\\s*(\\d{1,2}))?)?$'));
        if (!m) continue;
        const l = livros.find(x => x.id === id), cap = +m[1], de = m[2] ? +m[2] : 1, ate = m[3] ? +m[3] : m[2] ? de : 999;
        const vs = l.v.filter(v => v[0] === cap && v[1] >= de && v[1] <= ate);
        return { tipo: 'referencia', pedido: l.nome + ' ' + cap + (m[2] ? ',' + m[2] + (m[3] ? '-' + m[3] : '') : ''), achados: vs.length ? [{ l, cap, de: vs[0][1], ate: vs[vs.length - 1][1], vs, marcas: [] }] : [] };
      }
    }

    function buscar(q, quantos) {
      const ref = referencia(q); if (ref) return ref;
      let so = null, texto = norm(q);
      for (const id in LIVROS) { const m = texto.match(new RegExp('livro (?:de|da|do) (?:' + LIVROS[id] + ')\\b')); if (m) { so = id; } }
      const grupos = [...new Set(termos(texto))].map(w => {
        const m = new Map([[radical(w), 1]]);
        for (const s of termos(SINONIMOS[w] || '')) if (!m.has(radical(s))) m.set(radical(s), op.peso);
        return { w, m, idf: idf(radical(w)) };
      });
      if (!grupos.length) return { tipo: 'vazio', achados: [] };
      const total = grupos.reduce((s, g) => s + g.idf, 0), pontos = [];
      for (const j of janelas) {
        if (so && j.l.id !== so) continue;
        let p = 0, cob = 0; const marcas = [];
        for (const g of grupos) {
          let melhor = 0, forca = 0;
          for (const [t, peso] of g.m) {
            const f = j.tf.get(t); if (!f) continue;
            const x = peso * idf(t) * f * (op.k1 + 1) / (f + op.k1 * (1 - op.b + op.b * j.n / media));
            if (x > melhor) melhor = x; if (peso > forca) forca = peso; marcas.push(t);
          }
          p += melhor; cob += forca * g.idf;
        }
        if (p) pontos.push({ ...j, p: p * (0.5 + cob / total / 2), cobertura: cob / total, marcas });
      }
      pontos.sort((a, b) => b.p - a.p);
      const achados = [];
      for (const x of pontos) {
        if (achados.length >= (quantos || 3)) break;
        if (!achados.some(a => a.l === x.l && a.cap === x.cap && a.de <= x.ate && x.de <= a.ate)) achados.push(x);
      }
      const faltam = grupos.filter(g => ![...g.m.keys()].some(t => df.has(t))).map(g => g.w);
      const certeza = achados.length ? achados[0].cobertura : 0;
      return { tipo: 'busca', certeza, sustenta: certeza >= op.minimo, faltam, achados };
    }
    return { buscar, total: porRef.size };
  }

  // Um acerto: a passagem esperada está entre as três primeiras, ou o buscador recusou quando não havia resposta.
  function conferir(r, ref) {
    const ok = r.tipo === 'referencia' ? r.achados.length > 0 : !!r.sustenta;
    if (!ref) return !ok;
    if (!ok) return false;
    return ref.split(';').some(x => { const m = x.match(/(\w+) (\d+),(\d+)(?:-(\d+))?/), a = +m[3], b = +(m[4] || m[3]); return r.achados.some(y => y.l.id === m[1] && y.cap === +m[2] && y.de <= b && y.ate >= a); });
  }
  const api = { criar, conferir, norm, radical };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Busca = api;
})(this);
