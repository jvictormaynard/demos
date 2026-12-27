// As regras da receção, sem ecrã e sem base de dados. A página e os testes usam este mesmo ficheiro.
// As datas são texto "2027-01-06": comparam-se com < e não mudam com o fuso do computador.

export type Dia = string;
export interface Passo { dente: number; tratamento: string; anestesia?: boolean; feito?: Dia }
export interface Crianca {
  id: string; nome: string; nascimento: Dia; familia: string; risco: "alto" | "normal";
  ultima: Dia; alergias: string; alergiasEm: Dia; peso?: { kg: number; em: Dia };
  plano: Passo[]; planoEm?: Dia; consentimento?: { por: string; em: Dia }; orcamento?: { valor: number; aprovado?: Dia };
}
export interface Familia { id: string; responsaveis: { nome: string; telefone: string }[]; contactoEm?: Dia }
export interface Consulta {
  id: string; crianca: string; dia: Dia; hora: string; sala: string; com: string; motivo: string;
  passos: number[]; estado: "marcada" | "feita" | "faltou";
}
export interface Falta { texto: string; impede: boolean }
export interface Chamada { familia: Familia; motivos: { crianca: Crianca; texto: string }[]; espera: number; aproveitar?: string }

const DIA = 86_400_000;
export const dias = (de: Dia, ate: Dia) => Math.round((Date.parse(ate) - Date.parse(de)) / DIA);
export const curta = (d: Dia) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;

/** 31 de agosto mais seis meses é 28 de fevereiro, e não 3 de março. */
export function maisMeses(d: Dia, meses: number): Dia {
  const [a, m, dia] = d.split("-").map(Number) as [number, number, number];
  const ultimo = new Date(Date.UTC(a, m + meses, 0)).getUTCDate();
  return new Date(Date.UTC(a, m - 1 + meses, Math.min(dia, ultimo))).toISOString().slice(0, 10);
}

export function idade(nascimento: Dia, hoje: Dia): number {
  return Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4)) - (hoje.slice(5) < nascimento.slice(5) ? 1 : 0);
}

/** O que falta resolver antes de a criança se sentar. */
export function faltas(c: Consulta, crianca: Crianca, familia: Familia, hoje: Dia): Falta[] {
  const lista: Falta[] = [];
  const passos = c.passos.map((i) => crianca.plano[i]!);
  if (passos.length) {
    const s = crianca.consentimento;
    if (!s) lista.push({ texto: "Consentimento por assinar", impede: true });
    else if (!familia.responsaveis.some((r) => r.nome === s.por)) lista.push({ texto: `Consentimento assinado por ${s.por}, que não está na ficha`, impede: true });
    else if (crianca.planoEm && s.em < crianca.planoEm) lista.push({ texto: `O plano mudou a ${curta(crianca.planoEm)}, depois da assinatura`, impede: true });
    if (crianca.orcamento && !crianca.orcamento.aprovado) lista.push({ texto: `Orçamento de ${crianca.orcamento.valor} € por aprovar`, impede: false });
  }
  if (passos.some((p) => p.anestesia) && (!crianca.peso || maisMeses(crianca.peso.em, 3) < hoje)) {
    lista.push({ texto: crianca.peso ? `Pesar antes da anestesia, último peso a ${curta(crianca.peso.em)}` : "Pesar antes da anestesia, sem peso na ficha", impede: true });
  }
  if (maisMeses(crianca.alergiasEm, 6) < hoje) lista.push({ texto: `Confirmar alergias, última vez a ${curta(crianca.alergiasEm)}`, impede: false });
  return lista;
}

/** Fecha a consulta. Recusa enquanto houver uma falta que impede o tratamento. */
export function concluir(c: Consulta, crianca: Crianca, familia: Familia, hoje: Dia): string {
  if (c.estado !== "marcada") return "Esta consulta já foi fechada";
  if (c.dia !== hoje) return "Só se fecham consultas de hoje";
  const trava = faltas(c, crianca, familia, hoje).find((f) => f.impede);
  if (trava) return trava.texto;
  for (const i of c.passos) crianca.plano[i]!.feito = hoje;
  c.estado = "feita";
  crianca.ultima = hoje;
  return "";
}

const juntar = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l.at(-1)}`);

/** Quem devia voltar e não tem nada marcado. Uma família, uma chamada, com todos os irmãos. */
export function porChamar(familias: Familia[], criancas: Crianca[], consultas: Consulta[], hoje: Dia): Chamada[] {
  const chamadas: Chamada[] = [];
  const marcada = (id: string) => consultas.filter((c) => c.crianca === id && c.estado === "marcada" && c.dia >= hoje).sort((a, b) => (a.dia < b.dia ? -1 : 1))[0];
  for (const familia of familias) {
    if (familia.contactoEm && dias(familia.contactoEm, hoje) < 7) continue;
    const irmaos = criancas.filter((c) => c.familia === familia.id);
    const motivos: Chamada["motivos"] = [];
    let espera = 0;
    for (const crianca of irmaos) {
      if (marcada(crianca.id)) continue;
      const abertos = crianca.plano.filter((p) => !p.feito).map((p) => `o ${p.dente}`);
      const controlo = maisMeses(crianca.ultima, crianca.risco === "alto" ? 3 : 6);
      const faltou = consultas.filter((c) => c.crianca === crianca.id && c.estado === "faltou" && c.dia > crianca.ultima).map((c) => c.dia).sort().at(-1);
      if (abertos.length) motivos.push({ crianca, texto: `Plano a meio, ${abertos.length > 1 ? "faltam" : "falta"} ${juntar(abertos)}${faltou ? `. Faltou a ${curta(faltou)}` : ""}` });
      else if (controlo <= hoje) motivos.push({ crianca, texto: `Controlo em atraso desde ${curta(controlo)}${faltou ? `. Faltou a ${curta(faltou)}` : ""}` });
      else continue;
      espera = Math.max(espera, dias(crianca.ultima, hoje) + (abertos.length ? 1000 : 0));
    }
    if (!motivos.length) continue;
    const irmao = irmaos.find((c) => marcada(c.id));
    const vem = irmao && marcada(irmao.id)!;
    chamadas.push({ familia, motivos, espera, ...(vem ? { aproveitar: `${irmao.nome} vem ${vem.dia === hoje ? `hoje às ${vem.hora}` : `a ${curta(vem.dia)}`}` } : {}) });
  }
  return chamadas.sort((a, b) => b.espera - a.espera);
}
