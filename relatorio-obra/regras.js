// O modelo lê as mensagens. Estas regras decidem o que entra no relatório e o que espera uma pessoa.
const NUMERICO = new Set(["producao", "efetivo", "chuva_horas", "slump_cm", "corpos_de_prova"]);

export function numeros(texto) {
  return (texto.match(/\d+(?:\.\d{3})*(?:,\d+)?/g) || []).map(n => Number(n.replace(/\./g, "").replace(",", ".")));
}

/** Por que um fato não pode ser usado, ou null. */
export function recusa(fato, texto) {
  if (!fato.trecho.trim() || !texto.includes(fato.trecho)) return "o trecho não está na mensagem";
  if (NUMERICO.has(fato.tipo)) {
    if (typeof fato.valor !== "number") return "o valor não é um número";
    if (!numeros(fato.trecho).includes(fato.valor)) return "o número não está no trecho";
  }
  if (fato.tipo === "ficha" && !["aprovada", "reprovada"].includes(fato.valor)) return "a ficha não diz aprovada nem reprovada";
  if (["producao", "ficha"].includes(fato.tipo) && !fato.item) return "falta o código do serviço";
  return null;
}

/** resolvido: respostas de uma pessoa, por exemplo { "ficha:5.1": "aprovada" } */
export function montar(obra, leitura, resolvido = {}) {
  const fatos = [], recusados = [], pendencias = [];
  for (const m of obra.mensagens) for (const f of leitura[m.id] || []) {
    const porque = recusa(f, m.texto);
    (porque ? recusados : fatos).push({ ...f, mensagem: m.id, dia: m.dia, ...(porque && { porque }) });
  }
  const doTipo = (tipo, item) => fatos.filter(f => f.tipo === tipo && (item === undefined || f.item === item));

  const servicos = obra.itens.map(item => {
    const feito = doTipo("producao", item.codigo);
    const quantidade = feito.reduce((s, f) => s + f.valor, 0);
    const linha = { ...item, feito, quantidade, medir: 0, motivo: "" };
    if (!quantidade) return linha;

    const ultimo = feito.map(f => f.dia).sort().at(-1);
    const ficha = doTipo("ficha", item.codigo).sort((a, b) => a.dia.localeCompare(b.dia)).at(-1);
    linha.ficha = ficha;
    const respondida = resolvido["ficha:" + item.codigo];
    // Ficha reprovada só deixa de valer com outra ficha. Serviço refeito depois dela precisa de nova conferência.
    const vale = respondida ? respondida === "aprovada" : ficha?.valor === "aprovada";
    if (!vale) {
      linha.motivo = !ficha ? "sem ficha de verificação" : ultimo > ficha.dia ? "refeito depois da ficha reprovada" : "ficha reprovada";
      pendencias.push({ id: "ficha:" + item.codigo, quem: "Qualidade", texto: `${item.nome}: ${linha.motivo}. Os ${fmt(quantidade)} ${item.unidade} ficam fora da medição até a nova conferência.`, acao: "Nova ficha aprovada", valor: "aprovada" });
      return linha;
    }
    if (item.concreto && (!doTipo("slump_cm").length || !doTipo("corpos_de_prova").length)) {
      linha.motivo = "sem ensaio registrado";
      pendencias.push({ id: "ensaio:" + item.codigo, quem: "Qualidade", texto: `${item.nome}: falta o slump ou os corpos de prova.` });
      return linha;
    }
    // "38 metros de parede" pode ser comprimento ou área. A regra pergunta em vez de escolher.
    if (item.unidade === "m²" && feito.some(f => /\bmetros?\b(?! quadrad)/i.test(f.trecho)) && !resolvido["unidade:" + item.codigo]) {
      linha.motivo = "metro linear ou m²?";
      pendencias.push({ id: "unidade:" + item.codigo, quem: "Mestre de obras", texto: `${item.nome}: a mensagem diz “${feito.at(-1).trecho}” e o contrato mede em m². Falta confirmar se ${fmt(quantidade)} é área ou comprimento.`, acao: "Confirmar: são m²", valor: "m²" });
      return linha;
    }
    const saldo = item.contratado - item.acumulado;
    linha.medir = Math.min(quantidade, saldo);
    if (quantidade > saldo) {
      linha.motivo = `passa ${fmt(quantidade - saldo)} ${item.unidade} do contrato`;
      if (!resolvido["excesso:" + item.codigo]) pendencias.push({ id: "excesso:" + item.codigo, quem: "Engenharia", texto: `${item.nome}: foram feitos ${fmt(quantidade)} ${item.unidade}, mas o contrato só tem saldo de ${fmt(saldo)}. A diferença de ${fmt(quantidade - saldo)} ${item.unidade} precisa de aditivo ou de nova contagem.`, acao: "Vou tratar em aditivo", valor: "aditivo" });
    }
    return linha;
  });

  const dias = obra.semana.map(dia => {
    const pessoas = doTipo("efetivo").filter(f => f.dia === dia);
    const chuva = doTipo("chuva_horas").filter(f => f.dia === dia);
    const tem = obra.mensagens.some(m => m.dia === dia);
    if (!tem) {
      const nota = resolvido["dia:" + dia];
      if (!nota) pendencias.push({ id: "dia:" + dia, quem: "Mestre de obras", texto: `Nenhuma mensagem em ${data(dia)}. O relatório não diz que a obra parou, só que falta o registro.`, acao: "Confirmar: não houve trabalho", valor: "Sem trabalho, confirmado pelo mestre de obras" });
      return { dia, pessoas: null, chuva: null, nota: nota || "Falta o registro do dia" };
    }
    return { dia, pessoas: pessoas[0] || null, chuva: chuva[0] || null, nota: "" };
  });

  return { obra: obra.obra, servicos, dias, pendencias, recusados,
    concreto: { slump: doTipo("slump_cm")[0] || null, corpos: doTipo("corpos_de_prova")[0] || null },
    ocorrencias: doTipo("ocorrencia") };
}

export const fmt = n => n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const data = d => d.split("-").reverse().slice(0, 2).join("/");
