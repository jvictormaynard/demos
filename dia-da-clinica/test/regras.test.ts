import test from "node:test";
import assert from "node:assert/strict";
import { concluir, faltas, idade, maisMeses, porChamar, type Consulta, type Crianca, type Familia } from "../src/regras.ts";
import * as exemplo from "../src/dados.ts";

const HOJE = "2027-01-06";
const mae = { nome: "Mãe", telefone: "910" };
const familia = (x: Partial<Familia> = {}): Familia => ({ id: "f", responsaveis: [mae], ...x });
const crianca = (x: Partial<Crianca> = {}): Crianca => ({ id: "c", nome: "Zé", nascimento: "2020-01-07", familia: "f", risco: "normal", ultima: "2026-12-01", alergias: "Nenhuma", alergiasEm: "2026-12-01", peso: { kg: 20, em: "2026-12-01" },
  plano: [{ dente: 75, tratamento: "Restauração", anestesia: true }], planoEm: "2026-12-01", consentimento: { por: "Mãe", em: "2026-12-01" }, ...x });
const consulta = (x: Partial<Consulta> = {}): Consulta => ({ id: "m", crianca: "c", dia: HOJE, hora: "09:00", sala: "1", com: "Dra.", motivo: "", passos: [0], estado: "marcada", ...x });
const textos = (c: Crianca, m = consulta(), f = familia()) => faltas(m, c, f, HOJE).map((x) => x.texto).join(" | ");

test("com tudo em dia não falta nada", () => assert.equal(textos(crianca()), ""));
test("sem assinatura não há tratamento", () => assert.match(textos(crianca({ consentimento: undefined })), /por assinar/));
test("a assinatura de quem não está na ficha não vale", () => assert.match(textos(crianca({ consentimento: { por: "Avó", em: "2026-12-01" } })), /Avó, que não está/));
test("se o plano mudou depois, assina-se outra vez", () => {
  assert.match(textos(crianca({ planoEm: "2026-12-02" })), /plano mudou a 02\/12\/2026/);
  assert.equal(textos(crianca({ planoEm: "2026-12-01" })), "");
});
test("um peso com mais de três meses não serve para a anestesia", () => {
  assert.equal(textos(crianca({ peso: { kg: 20, em: "2026-10-06" } })), "");
  assert.match(textos(crianca({ peso: { kg: 20, em: "2026-10-05" } })), /Pesar/);
  assert.match(textos(crianca({ peso: undefined })), /sem peso/);
});
test("sem anestesia ninguém pede o peso", () => assert.equal(textos(crianca({ peso: undefined, plano: [{ dente: 16, tratamento: "Selante" }] })), ""));
test("uma consulta sem tratamento não pede consentimento nem orçamento", () => {
  assert.equal(textos(crianca({ consentimento: undefined, orcamento: { valor: 90 } }), consulta({ passos: [] })), "");
});
test("alergias confirmam-se de seis em seis meses, sem travar a consulta", () => {
  const f = faltas(consulta(), crianca({ alergiasEm: "2026-07-05" }), familia(), HOJE);
  assert.deepEqual(f.map((x) => x.impede), [false]);
  assert.equal(textos(crianca({ alergiasEm: "2026-07-06" })), "");
});
test("uma falta que impede não deixa fechar, e nada muda", () => {
  const c = crianca({ consentimento: undefined }), m = consulta();
  assert.match(concluir(m, c, familia(), HOJE), /Consentimento/);
  assert.equal(m.estado, "marcada");
  assert.equal(c.plano[0]!.feito, undefined);
});
test("fechar regista só os dentes desta consulta, uma vez", () => {
  const c = crianca({ plano: [{ dente: 75, tratamento: "Restauração" }, { dente: 84, tratamento: "Restauração" }] }), m = consulta();
  assert.equal(concluir(m, c, familia(), HOJE), "");
  assert.deepEqual(c.plano.map((p) => p.feito), [HOJE, undefined]);
  assert.equal(c.ultima, HOJE);
  assert.match(concluir(m, c, familia(), HOJE), /já foi fechada/);
});
test("não se fecha hoje a consulta de amanhã", () => assert.match(concluir(consulta({ dia: "2027-01-07" }), crianca(), familia(), HOJE), /hoje/));
test("plano a meio e sem marcação vai para a lista, com os dentes que faltam", () => {
  const c = crianca({ plano: [{ dente: 75, tratamento: "x", feito: "2026-12-01" }, { dente: 84, tratamento: "x" }, { dente: 85, tratamento: "x" }] });
  assert.match(porChamar([familia()], [c], [], HOJE)[0]!.motivos[0]!.texto, /faltam o 84 e o 85/);
  assert.equal(porChamar([familia()], [c], [consulta({ dia: "2027-02-01" })], HOJE).length, 0);
});
test("risco alto volta aos três meses, os outros aos seis", () => {
  const c = (risco: "alto" | "normal", ultima: string) => porChamar([familia()], [crianca({ plano: [], risco, ultima })], [], HOJE).length;
  assert.deepEqual([c("alto", "2026-10-06"), c("alto", "2026-10-07"), c("normal", "2026-07-06"), c("normal", "2026-07-07")], [1, 0, 1, 0]);
});
test("irmãos ficam numa só chamada, e aproveita-se a vinda do outro", () => {
  const a = crianca({ id: "a", plano: [], ultima: "2026-01-01" }), b = crianca({ id: "b", plano: [], ultima: "2026-02-01" }), c = crianca({ id: "c", nome: "Rita" });
  const l = porChamar([familia()], [a, b, c], [consulta({ dia: "2027-01-20" })], HOJE);
  assert.equal(l.length, 1);
  assert.equal(l[0]!.motivos.length, 2);
  assert.equal(l[0]!.aproveitar, "Rita vem a 20/01/2027");
});
test("quem foi contactado esta semana descansa sete dias", () => {
  const n = (em: string) => porChamar([familia({ contactoEm: em })], [crianca()], [], HOJE).length;
  assert.deepEqual([n("2026-12-31"), n("2026-12-30")], [0, 1]);
});
test("quem faltou não desaparece", () => {
  const l = porChamar([familia()], [crianca()], [consulta({ dia: "2026-12-20", estado: "faltou" })], HOJE);
  assert.match(l[0]!.motivos[0]!.texto, /Faltou a 20\/12\/2026/);
});
test("plano a meio vem antes de um controlo mais antigo", () => {
  const l = porChamar([familia({ id: "x" }), familia({ id: "y" })], [crianca({ familia: "x", plano: [], ultima: "2025-01-01" }), crianca({ familia: "y" })], [], HOJE);
  assert.deepEqual(l.map((c) => c.familia.id), ["y", "x"]);
});
test("fim do mês e véspera de anos", () => {
  assert.equal(maisMeses("2026-08-31", 6), "2027-02-28");
  assert.equal(maisMeses("2026-11-30", 3), "2027-02-28");
  assert.deepEqual([idade("2020-01-07", HOJE), idade("2020-01-06", HOJE)], [6, 7]);
});
test("o exemplo da página dá o que a página promete", () => {
  const de = (id: string) => { const m = exemplo.consultas.find((x) => x.id === id)!, c = exemplo.criancas.find((x) => x.id === m.crianca)!; return faltas(m, c, exemplo.familias.find((f) => f.id === c.familia)!, exemplo.HOJE).length; };
  assert.deepEqual(["m1", "m2", "m3", "m4", "m5"].map(de), [0, 0, 4, 1, 1]);
  assert.deepEqual(porChamar(exemplo.familias, exemplo.criancas, exemplo.consultas, exemplo.HOJE).map((c) => c.familia.id), ["f5", "f1", "f7", "f6"]);
});
