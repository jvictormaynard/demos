// Decide o que cada conversa pede hoje. Nao usa modelo: sao horarios, prazos e textos fixos.
export const AGORA = "2027-01-08 10:00";
// Horarios inventados para o exemplo. No sistema de verdade vem do cadastro da empresa.
export const DESEMBARQUE = 60;
export const PARA_ILHA = { "Galeão": { estrada: 180, ultimaLancha: "17:30" }, "Santos Dumont": { estrada: 195, ultimaLancha: "17:30" } };
export const ESPERA_HORAS = 48;

const min = (h) => +h.slice(0, 2) * 60 + +h.slice(3);
const hora = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const horas = (de, ate) => (Date.parse(ate.replace(" ", "T") + "Z") - Date.parse(de.replace(" ", "T") + "Z")) / 36e5;
const dia = (d, idioma) => new Intl.DateTimeFormat({ pt: "pt-BR", en: "en-GB", es: "es-AR" }[idioma], { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(d + "T00:00Z"));

/** Hora em que o cliente chega ao cais e se ainda ha lancha. Null quando nao se aplica ou falta a hora do voo. */
export function lancha(v) {
  const r = v.destino === "Ilha Grande" && v.chegada && PARA_ILHA[v.origem];
  if (!r) return null;
  const cais = min(v.chegada) + DESEMBARQUE + r.estrada;
  return { cais: cais >= 1440 ? `${hora(cais)} do dia seguinte` : hora(cais), ultima: r.ultimaLancha, alcanca: cais <= min(r.ultimaLancha) };
}

const T = {
  pt: {
    falta: (n, v, f) => `Oi, ${n}! Temos sim${v.destino ? `, para ${v.destino}` : ""}. Para passar o valor certo, me diga ${f}.`,
    lancha: (n, v) => `Oi, ${n}! No dia ${dia(v.data, "pt")} o voo ${v.voo} pousa às ${v.chegada}, e com a estrada não dá tempo de pegar a última lancha, às ${lancha(v).ultima}. A melhor opção é dormir no Rio e sair na manhã seguinte. Quer que eu veja os dois valores?`,
    volta: (n, v) => `Oi, ${n}! Conseguiu ver com o pessoal? O transfer para ${v.destino} no dia ${dia(v.data, "pt")} ainda está de pé, para ${v.pessoas} pessoas. Reservo para vocês?`,
    pagar: (n, v) => `Fechado, ${n}! Vou mandar o link de pagamento do transfer para ${v.destino}, dia ${dia(v.data, "pt")}, ${v.pessoas} pessoas. Assim que cair, confirmo a reserva por aqui.`,
    campos: { pessoas: "quantas pessoas são", data: "o dia", voo: "o número do voo e a hora em que ele pousa" }, e: " e ",
  },
  en: {
    falta: (n, v, f) => `Hi ${n}! Yes, we do${v.destino ? `, to ${v.destino}` : ""}. To give you the right price, please tell me ${f}.`,
    lancha: (n, v) => `Hi ${n}! On ${dia(v.data, "en")} your flight ${v.voo} lands at ${v.chegada}. After the drive you would miss the last boat to the island, at ${lancha(v).ultima}. The easiest plan is one night in Rio and leaving the next morning. Shall I send you the price for that?`,
    volta: (n, v) => `Hi ${n}! Did you have time to think about the transfer to ${v.destino} on ${dia(v.data, "en")}? It is still available for ${v.pessoas}. Shall I book it?`,
    pagar: (n, v) => `Great, ${n}! I will send you the payment link for the transfer to ${v.destino} on ${dia(v.data, "en")}, for ${v.pessoas}. Once it is paid, I will confirm your booking here.`,
    campos: { pessoas: "how many people are travelling", data: "the date", voo: "the flight number and landing time" }, e: " and ",
  },
  es: {
    falta: (n, v, f) => `¡Hola, ${n}! Sí, tenemos${v.destino ? ` traslado a ${v.destino}` : ""}. Para pasarte el precio correcto, decime ${f}.`,
    lancha: (n, v) => `¡Hola, ${n}! El ${dia(v.data, "es")} el vuelo ${v.voo} llega a las ${v.chegada} y, con el viaje, no alcanza la última lancha, a las ${lancha(v).ultima}. Lo mejor es dormir en Río y salir a la mañana siguiente. ¿Te paso el precio?`,
    volta: (n, v) => `¡Hola, ${n}! ¿Pudiste ver lo del traslado a ${v.destino} el ${dia(v.data, "es")}? Sigue disponible para ${v.pessoas}. ¿Lo reservo?`,
    pagar: (n, v) => `¡Listo, ${n}! Te mando el enlace de pago del traslado a ${v.destino}, el ${dia(v.data, "es")}, para ${v.pessoas}. Cuando se acredite, te confirmo la reserva por acá.`,
    campos: { pessoas: "cuántas personas son", data: "la fecha", voo: "el número de vuelo y la hora de llegada" }, e: " y ",
  },
};

const AEROPORTO = /^(Galeão|Santos Dumont)$/;
export function faltando(v) {
  const f = [];
  if (!v.pessoas) f.push("pessoas");
  if (!v.data) f.push("data");
  if (AEROPORTO.test(v.origem ?? "") && (!v.voo || !v.chegada)) f.push("voo");
  return f;
}

/** ordem: 0 agora, 0.5 quem quer pagar, 1 hoje, 2 esperar, 3 nada a fazer. */
export function decidir(c, v, agora = AGORA) {
  const t = T[v.idioma], n = c.nome, ultima = c.msgs.at(-1), parada = horas(ultima[1], agora);
  if (v.situacao === "problema") return { ordem: 0, faz: "Ligar agora", porque: "Tem viagem acontecendo. O sistema não responde, só avisa uma pessoa.", msg: null };
  if (v.situacao === "desistiu") return { ordem: 3, faz: "Não escrever", porque: "A pessoa já resolveu de outro jeito.", msg: null };
  if (v.situacao === "confirmado") return { ordem: 3, faz: "Tudo certo", porque: "Pago e confirmado.", msg: null };
  const l = lancha(v);
  if (l && !l.alcanca) return { ordem: 1, faz: "Avisar da lancha", porque: `Chegaria ao cais às ${l.cais}. A última lancha sai às ${l.ultima}.`, msg: t.lancha(n, v) };
  if (v.situacao === "aceitou") return { ordem: 0.5, faz: "Mandar o pagamento", porque: l ? `Aceitou. Chega ao cais às ${l.cais}, a tempo da lancha.` : "Aceitou e ainda não pagou.", msg: t.pagar(n, v) };
  const f = faltando(v);
  if (v.situacao === "pedido") return f.length
    ? { ordem: 1, faz: "Pedir o que falta", porque: "Ainda não dá para passar o preço.", msg: t.falta(n, v, f.map((k) => t.campos[k]).join(t.e)) }
    : { ordem: 1, faz: "Passar o preço", porque: "O pedido está completo.", msg: null };
  if (parada < ESPERA_HORAS) return { ordem: 2, faz: "Esperar", porque: `O preço foi há ${Math.round(parada * 60) < 120 ? `${Math.round(parada * 60)} minutos` : `${Math.round(parada)} horas`}.`, msg: null };
  return { ordem: 1, faz: "Retomar", porque: `Parado há ${Math.round(parada / 24)} dias, e a viagem é dia ${dia(v.data, "pt")}.`, msg: t.volta(n, v) };
}

export const lista = (conversas, leitura, agora) => conversas.map((c) => ({ ...c, v: leitura[c.id], ...decidir(c, leitura[c.id], agora) })).sort((a, b) => a.ordem - b.ordem);
