import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decidir, faltando, lancha, lista } from "./regras.mjs";
const ler = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const conversas = ler("conversas.json"), esperado = ler("esperado.json"), { leitura } = ler("leitura.json");
const c = (id) => conversas.find((x) => x.id === id);
const viagem = { idioma: "pt", situacao: "pedido", origem: "Galeão", destino: "Ilha Grande", data: "2027-01-14", pessoas: 2, voo: "XX 1", chegada: "10:00" };

test("a leitura guardada do modelo bate com a conferida a mao", () => assert.deepEqual(leitura, esperado));

test("a ordem do dia: problema, quem quer pagar, quem espera resposta, o resto", () => {
  assert.deepEqual(lista(conversas, esperado).map((x) => `${x.nome}: ${x.faz}`), ["Helena: Ligar agora", "Paulo: Mandar o pagamento", "Camille: Avisar da lancha", "Rodrigo: Retomar", "Martín: Pedir o que falta", "Beatriz: Esperar", "Família Duarte: Tudo certo", "Jonas: Não escrever"]);
});

test("lancha: o ultimo minuto alcanca, um minuto depois nao", () => {
  assert.equal(lancha({ ...viagem, chegada: "13:30" }).alcanca, true);
  assert.equal(lancha({ ...viagem, chegada: "13:31" }).alcanca, false);
  assert.deepEqual(lancha({ ...viagem, chegada: "22:30" }), { cais: "02:30 do dia seguinte", ultima: "17:30", alcanca: false });
  assert.equal(lancha({ ...viagem, destino: "Paraty" }), null);
  assert.equal(lancha({ ...viagem, chegada: null }), null);
});

test("quem reclama, desistiu ou ja confirmou nunca recebe mensagem pronta", () => {
  for (const situacao of ["problema", "desistiu", "confirmado"]) assert.equal(decidir(c(1), { ...viagem, situacao }).msg, null);
});

test("so retoma depois de 48 horas", () => {
  const v = { ...viagem, situacao: "orcamento_enviado", destino: "Búzios" };
  assert.equal(decidir(c(5), v, "2027-01-10 08:40").faz, "Esperar");
  assert.equal(decidir(c(5), v, "2027-01-10 08:41").faz, "Retomar");
});

test("quem aceitou mas nao alcanca a lancha e avisado antes de pagar", () => {
  assert.equal(decidir(c(8), { ...viagem, situacao: "aceitou", chegada: "18:00" }).faz, "Avisar da lancha");
});

test("pede so o que falta, e o voo so quando sai de aeroporto", () => {
  assert.deepEqual(faltando({ ...viagem, pessoas: null, voo: null }), ["pessoas", "voo"]);
  assert.deepEqual(faltando({ ...viagem, origem: "Copacabana", voo: null, chegada: null }), []);
});

test("as mensagens saem no idioma do cliente e sem campo vazio", () => {
  const msgs = Object.fromEntries(lista(conversas, esperado).filter((x) => x.msg).map((x) => [x.nome, x.msg]));
  assert.match(msgs.Camille, /^Hi Camille/); assert.match(msgs["Martín"], /^¡Hola/); assert.match(msgs.Rodrigo, /^Oi, Rodrigo/);
  for (const m of Object.values(msgs)) assert.doesNotMatch(m, /null|undefined|Invalid|NaN/);
});
