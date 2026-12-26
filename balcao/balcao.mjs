// O atendente do balcao: so responde o que esta no catalogo. O resto vai para uma pessoa.
export const limpa = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/ +/g, ' ').trim();
const raiz = p => p.replace(/(es|s)$/, '').slice(0, 7);
const reais = v => 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const F = {
  pt: {
    ola: 'Oi! Aqui é o atendente da distribuidora. Me diga o produto, a quantidade ou a sua cidade.',
    produto: (p) => `${p.pt} (${p.cod}): ${reais(p.preco)} a unidade. ${p.estoque ? `Temos ${p.estoque} em estoque.` : 'Está sem estoque agora.'}${p.volts ? ` Tensão: ${p.volts}.` : ''}`,
    quantas: ' Quantas você quer?',
    varios: l => `Tenho estas opções:\n${l.map(p => `${p.pt}: ${reais(p.preco)}`).join('\n')}\nQual delas?`,
    falta: (p, q) => `De ${p.pt} eu tenho ${p.estoque}, e você pediu ${q}. Vou chamar um vendedor para ver a reposição.`,
    somei: (p, q, t, m) => `Anotei ${q} × ${p.pt}. O pedido está em ${reais(t)}. ${t < m ? `Faltam ${reais(m - t)} para o pedido mínimo de ${reais(m)}.` : 'Já passou do mínimo. Quer mais alguma coisa ou posso fechar?'}`,
    minimo: m => `O pedido mínimo é de ${reais(m)}, e dá para misturar produtos.`,
    entrega: ([c, d]) => `Para ${c}, a entrega leva ${d} ${d > 1 ? 'dias úteis' : 'dia útil'} depois do pagamento.`,
    cidade: 'Para qual cidade?',
    longe: 'Não tenho o prazo para essa cidade. Vou chamar um vendedor para confirmar.',
    garantia: g => `A garantia é de ${g} meses contra defeito de fábrica, com a nota fiscal.`,
    abaixo: (t, m) => t ? `O pedido está em ${reais(t)} e o mínimo é ${reais(m)}. Quer completar com mais algum produto?` : 'O pedido ainda está vazio. Qual produto você quer?',
    fecha: t => `Fechado: ${reais(t)}. Um vendedor vai conferir o pedido e mandar o pagamento por aqui.`,
    desconto: 'Desconto quem decide é o vendedor. Já passei a conversa para ele, com o seu pedido.',
    problema: 'Sinto muito pelo problema. Já chamei uma pessoa da equipe para cuidar disso com você.',
    pessoa: 'Certo, já chamei um vendedor. Ele vai ver toda a nossa conversa.',
    naosei: 'Isso eu não encontrei no catálogo. Pode me dizer o produto com outras palavras?',
    desisto: 'Também não encontrei. Para não te passar nada errado, chamei um vendedor.'
  },
  es: {
    ola: '¡Hola! Soy el asistente de la distribuidora. Dígame el producto, la cantidad o su ciudad.',
    produto: (p) => `${p.es} (${p.cod}): ${reais(p.preco)} la unidad. ${p.estoque ? `Tenemos ${p.estoque} en stock.` : 'Ahora está sin stock.'}${p.volts ? ` Voltaje: ${p.volts.replace(' ou ', ' o ').replace('carregador', 'cargador')}.` : ''}`,
    quantas: ' ¿Cuántas unidades quiere?',
    varios: l => `Tengo estas opciones:\n${l.map(p => `${p.es}: ${reais(p.preco)}`).join('\n')}\n¿Cuál de ellas?`,
    falta: (p, q) => `De ${p.es} tengo ${p.estoque} y usted pidió ${q}. Llamo a un vendedor para ver la reposición.`,
    somei: (p, q, t, m) => `Anoté ${q} × ${p.es}. El pedido va en ${reais(t)}. ${t < m ? `Faltan ${reais(m - t)} para el pedido mínimo de ${reais(m)}.` : 'Ya pasó el mínimo. ¿Quiere algo más o lo cierro?'}`,
    minimo: m => `El pedido mínimo es de ${reais(m)} y puede mezclar productos.`,
    entrega: ([c, d]) => `A ${c}, la entrega tarda ${d} ${d > 1 ? 'días hábiles' : 'día hábil'} después del pago.`,
    cidade: '¿Para qué ciudad?',
    longe: 'No tengo el plazo para esa ciudad. Llamo a un vendedor para confirmarlo.',
    garantia: g => `La garantía es de ${g} meses por defecto de fábrica, con la factura.`,
    abaixo: (t, m) => t ? `El pedido va en ${reais(t)} y el mínimo es ${reais(m)}. ¿Quiere completarlo con otro producto?` : 'El pedido todavía está vacío. ¿Qué producto quiere?',
    fecha: t => `Listo: ${reais(t)}. Un vendedor va a revisar el pedido y enviarle el pago por aquí.`,
    desconto: 'El descuento lo decide el vendedor. Ya le pasé la conversación con su pedido.',
    problema: 'Lamento el problema. Ya llamé a una persona del equipo para que lo resuelva con usted.',
    pessoa: 'Claro, ya llamé a un vendedor. Va a ver toda nuestra conversación.',
    naosei: 'Eso no lo encontré en el catálogo. ¿Me dice el producto con otras palabras?',
    desisto: 'Tampoco lo encontré. Para no darle un dato equivocado, llamé a un vendedor.'
  }
};
export const saudacao = i => F[i].ola;
export const novo = () => ({ pedido: {}, cidade: null, ultimo: null, espera: null, erros: 0, motivo: null });
export const total = (e, cat) => Object.entries(e.pedido).reduce((s, [c, q]) => s + q * cat.produtos.find(p => p.cod === c).preco, 0);

export function acha(t, cat) {
  const ps = limpa(t).split(' ').filter(p => p.length > 3).map(raiz);
  const tem = campo => cat.produtos.map(p => [p, limpa(p[campo]).split(' ').filter(w => ps.includes(raiz(w))).length]).filter(x => x[1]);
  const lista = tem('termos').length ? tem('termos') : tem('uso');
  const max = Math.max(0, ...lista.map(x => x[1]));
  return lista.filter(x => x[1] === max).map(x => x[0]);
}

export function responder(antes, texto, cat, idioma = 'pt') {
  const e = structuredClone(antes), f = F[idioma], t = limpa(texto);
  const diz = (fala, fonte = null) => ({ estado: e, fala, fonte });
  const chama = (motivo, fala) => { e.motivo = motivo; e.espera = null; return diz(fala); };
  if (e.motivo) return diz(null); // uma pessoa assumiu: o atendente fica quieto
  if (/defeito|quebr|estrag|nao funciona|nao liga|errado|reclama|devolver|procon|defect|roto|rota|no funciona|no enciende|equivocad|reclamo/.test(t)) return chama('problema', f.problema);
  if (/desconto|descuento|mais barato|mas barato|fiado|boleto|parcel|cuotas|prazo para pagar/.test(t)) return chama('desconto', f.desconto);
  if (/\b(humano|atendente|vendedor|alguem|pessoa|persona|alguien)\b/.test(t)) return chama('pessoa', f.pessoa);
  if (/garantia/.test(t)) return diz(f.garantia(cat.garantiaMeses), 'garantia');
  if (/minim/.test(t)) return diz(f.minimo(cat.pedidoMinimo), 'pedido mínimo');

  const lugar = Object.keys(cat.entrega).find(c => t.includes(c));
  if (lugar) { e.cidade = cat.entrega[lugar][0]; e.espera = null; e.erros = 0; return diz(f.entrega(cat.entrega[lugar]), 'entrega'); }
  if (/entrega|frete|envio|envian|prazo|plazo|demora/.test(t)) { e.espera = 'cidade'; return diz(f.cidade); }

  // "3 furadeiras e 2 mascaras": cada parte com um produto e um numero entra no pedido
  const partes = texto.split(/,|;|\n| e | y /i).filter(x => limpa(x));
  if (partes.length > 1 && partes.every(x => acha(x, cat).length === 1 && /\d/.test(x))) {
    let r = { estado: antes }; const cods = [];
    for (const x of partes) { r = responder(r.estado, x, cat, idioma); cods.push(r.fonte); if (r.estado.motivo) break; }
    if (!r.estado.motivo) {
      const nome = cods.map(c => `${r.estado.pedido[c]} × ${cat.produtos.find(p => p.cod === c)[idioma]}`).join(idioma === 'es' ? ' y ' : ' e ').replace(/^\d+ × /, '');
      r.fala = f.somei({ pt: nome, es: nome }, r.estado.pedido[cods[0]], total(r.estado, cat), cat.pedidoMinimo);
    }
    return { ...r, fonte: cods.filter(Boolean).join(', ') || null };
  }
  const achados = acha(texto, cat);
  if (e.espera === 'cidade' && !achados.length) return chama('entrega', f.longe);
  // quantidade e numero solto; "21 V", "650 W" e "60 cm" sao medidas
  const n = t.match(/\b(\d{1,4})\b(?! ?(v|w|a|cm|volts|pecas|piezas|p)\b)/);
  const p = achados.length === 1 ? achados[0] : !achados.length && n && e.ultimo ? cat.produtos.find(x => x.cod === e.ultimo) : null;
  if (p) {
    e.ultimo = p.cod; e.erros = 0;
    if (!n) return diz(f.produto(p) + (p.estoque ? f.quantas : ''), p.cod);
    const q = +n[1];
    if (!q) return diz(f.produto(p) + f.quantas, p.cod);
    if (q > p.estoque) { e.faltou = [p.cod, q]; return chama('estoque', f.falta(p, q)); }
    e.pedido[p.cod] = q;
    return diz(f.somei(p, q, total(e, cat), cat.pedidoMinimo), p.cod);
  }
  if (achados.length > 1) { e.erros = 0; return diz(f.varios(achados), achados.map(x => x.cod).join(', ')); }
  if (/fech|finaliz|so isso|pode ser|cerra|cierr|solo eso|confirm/.test(t)) {
    const v = total(e, cat);
    return v < cat.pedidoMinimo ? diz(f.abaixo(v, cat.pedidoMinimo), 'pedido mínimo') : chama('fechar', f.fecha(v));
  }
  if (/^(oi|ola|bom dia|boa tarde|boa noite|hola|buen|hi)\b/.test(t)) return diz(f.ola);
  e.erros++;
  return e.erros > 1 ? chama('nao_sei', f.desisto) : diz(f.naosei);
}
