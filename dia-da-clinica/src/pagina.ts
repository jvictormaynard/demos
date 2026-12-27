import { concluir, curta, faltas, idade, porChamar, type Consulta, type Crianca } from "./regras.ts";
import { consultas, criancas, familias, HOJE } from "./dados.ts";

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...filhos: (Node | string)[]) => {
  const n = document.createElement(tag);
  Object.assign(n, props);
  n.append(...filhos);
  return n;
};
const caixa = (id: string) => document.getElementById(id)!;
const daCrianca = (id: string) => criancas.find((c) => c.id === id)!;
const daFamilia = (c: Crianca) => familias.find((f) => f.id === c.familia)!;
const falta = (c: Consulta) => (c.estado === "marcada" ? faltas(c, daCrianca(c.crianca), daFamilia(daCrianca(c.crianca)), HOJE) : []);
let aberta = "m3";

// Dentes de leite 51 a 85, com os primeiros molares definitivos nas pontas (16, 26, 36, 46).
const CIMA = [16, 55, 54, 53, 52, 51, 61, 62, 63, 64, 65, 26], BAIXO = [46, 85, 84, 83, 82, 81, 71, 72, 73, 74, 75, 36];
function boca(crianca: Crianca, hojeSo: number[]): SVGSVGElement {
  const svg = (tag: string, atr: Record<string, string | number>, texto = "") => {
    const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(atr)) n.setAttribute(k, String(v));
    n.textContent = texto;
    return n;
  };
  const s = svg("svg", { viewBox: "0 0 300 300", role: "img", "aria-label": "Dentes do plano: " + (crianca.plano.map((p) => `${p.dente} ${p.feito ? "tratado" : "por tratar"}`).join(", ") || "nenhum") }) as SVGSVGElement;
  [CIMA, BAIXO].forEach((arco, baixo) => arco.forEach((d, i) => {
    const t = Math.PI * (i + 0.5) / 12, x = 150 - 124 * Math.cos(t), y = baixo ? 168 + 104 * Math.sin(t) : 132 - 104 * Math.sin(t);
    const passos = crianca.plano.map((p, k) => ({ ...p, k })).filter((p) => p.dente === d);
    const estado = !passos.length ? "" : passos.every((p) => p.feito) ? "feito" : passos.some((p) => hojeSo.includes(p.k)) ? "hoje" : "aberto";
    const raio = [0, 1, 2, 9, 10, 11].includes(i) ? 14 : 12;
    s.append(svg("circle", { cx: x, cy: y, r: raio, class: "dente " + estado }), svg("text", { x, y: y + 4.2, class: "n " + estado }, String(d)));
  }));
  return s;
}

function dia() {
  caixa("dia").replaceChildren(...consultas.filter((c) => c.dia === HOJE).map((c) => {
    const f = falta(c), trava = f.some((x) => x.impede);
    const nota = c.estado === "feita" ? "Feita" : f.length ? `${f.length === 1 ? "Falta" : "Faltam"} ${f.length}` : "Pronta";
    const b = el("button", { type: "button", onclick: () => { aberta = c.id; mostrar(); } },
      el("time", { textContent: c.hora }), el("span", { className: "quem" }, el("b", { textContent: daCrianca(c.crianca).nome }), el("small", { textContent: `${c.motivo}, ${c.sala}` })),
      el("span", { className: "nota " + (c.estado === "feita" ? "ok" : trava ? "trava" : f.length ? "aviso" : "ok"), textContent: nota }));
    b.setAttribute("aria-pressed", String(c.id === aberta));
    return el("li", {}, b);
  }));
}

function ficha(aviso = "") {
  const c = consultas.find((x) => x.id === aberta)!, k = daCrianca(c.crianca), fam = daFamilia(k), lista = falta(c);
  // Cada falta tem um gesto da receção que a resolve. Depois dele, as regras decidem outra vez.
  const resolver = (texto: string): [string, () => void] | undefined => {
    const r = fam.responsaveis[0]!.nome;
    if (/^Consentimento|^O plano/.test(texto)) return [`${r} assinou agora`, () => { k.consentimento = { por: r, em: HOJE }; }];
    if (/^Orçamento/.test(texto)) return ["Foi aprovado", () => { k.orcamento!.aprovado = HOJE; }];
    if (/^Pesar/.test(texto)) return undefined;
    return ["Confirmei com a família", () => { k.alergiasEm = HOJE; }];
  };
  const linhas = lista.map((f) => {
    const li = el("li", { className: f.impede ? "trava" : "aviso" }, el("span", { textContent: f.texto }));
    const r = resolver(f.texto);
    if (r) li.append(el("button", { type: "button", textContent: r[0], onclick: () => { r[1](); mostrar(); } }));
    else {
      const kg = el("input", { type: "number", min: "3", max: "120", step: "0.1", required: true, id: "kg" });
      const form = el("form", { onsubmit: (e: Event) => { e.preventDefault(); k.peso = { kg: Number(kg.value), em: HOJE }; mostrar(); } },
        el("label", { htmlFor: "kg", textContent: "Peso hoje, em kg" }), kg, el("button", { textContent: "Guardar" }));
      li.append(form);
    }
    return li;
  });
  const passos = k.plano.map((p, i) => el("li", { className: p.feito ? "feito" : c.passos.includes(i) ? "hoje" : "aberto" },
    el("b", { textContent: String(p.dente) }), ` ${p.tratamento}`, el("small", { textContent: p.feito ? `feito a ${curta(p.feito)}` : c.passos.includes(i) ? "hoje" : "por marcar" })));
  const fechar = el("button", { type: "button", className: "fechar", textContent: c.estado === "feita" ? "Consulta fechada" : "Fechar consulta", disabled: c.estado === "feita",
    onclick: () => { const erro = concluir(c, k, fam, HOJE); mostrar(erro && `Ainda não dá para fechar: ${erro.toLowerCase()}.`); } });
  caixa("ficha").replaceChildren(
    el("header", {}, el("h2", { textContent: k.nome }), el("p", { textContent: `${idade(k.nascimento, HOJE)} anos. ${c.motivo} às ${c.hora}, ${c.com}.` })),
    el("dl", {}, el("dt", { textContent: "Alergias" }), el("dd", { textContent: k.alergias, className: k.alergias.startsWith("Nenhuma") ? "" : "alerta" }),
      el("dt", { textContent: "Peso" }), el("dd", { textContent: k.peso ? `${String(k.peso.kg).replace(".", ",")} kg, a ${curta(k.peso.em)}` : "Sem registo" }),
      el("dt", { textContent: "Família" }), el("dd", { textContent: fam.responsaveis.map((r) => r.nome).join(" e ") })),
    lista.length ? el("ul", { className: "faltas" }, ...linhas) : el("p", { className: "pronta", textContent: c.estado === "feita" ? "Consulta fechada hoje." : "Está tudo pronto para esta consulta." }),
    ...(k.plano.length ? [el("div", { className: "plano" }, boca(k, c.passos), el("ul", {}, ...passos))] : []),
    el("div", { className: "fim" }, fechar, el("p", { role: "status", textContent: aviso })));
}

function chamadas() {
  const l = porChamar(familias, criancas, consultas, HOJE);
  caixa("quantas").textContent = l.length ? `${l.length} ${l.length === 1 ? "família" : "famílias"}` : "";
  caixa("chamar").replaceChildren(...(l.length ? l.map((c) => el("li", {},
    el("div", {}, el("b", { textContent: c.familia.responsaveis[0]!.nome }), el("small", { textContent: c.familia.responsaveis[0]!.telefone })),
    el("div", {}, ...c.motivos.map((m) => el("p", {}, el("b", { textContent: `${m.crianca.nome}:` }), ` ${m.texto.toLowerCase().replace("faltou", "Faltou")}.`)), ...(c.aproveitar ? [el("p", { className: "junto", textContent: `${c.aproveitar}, dá para juntar.` })] : [])),
    el("button", { type: "button", textContent: "Já liguei", onclick: () => { c.familia.contactoEm = HOJE; mostrar(); } }))) : [el("li", {}, "Ninguém por chamar esta semana.")]));
}

function mostrar(aviso = "") { dia(); ficha(aviso); chamadas(); }
mostrar();
