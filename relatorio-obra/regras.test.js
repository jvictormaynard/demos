import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { montar, recusa, numeros } from "./regras.js";

const ler = f => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const obra = ler("obra.json"), leitura = ler("leitura.json");
const servico = (r, codigo) => r.servicos.find(s => s.codigo === codigo);
const ids = r => r.pendencias.map(p => p.id);

test("toda leitura guardada tem trecho e número conferidos na mensagem", () => {
  assert.deepEqual(montar(obra, leitura).recusados, []);
});
test("número que não está no trecho é recusado", () => {
  assert.match(recusa({ tipo: "efetivo", item: "", valor: 41, trecho: "Hoje 14 homens" }, "Hoje 14 homens na obra"), /número/);
  assert.match(recusa({ tipo: "efetivo", item: "", valor: 14, trecho: "Hoje 14 pessoas" }, "Hoje 14 homens na obra"), /trecho/);
});
test("vírgula e ponto brasileiros", () => {
  assert.deepEqual(numeros("deu 6,5 m3, total 1.250,75"), [6.5, 3, 1250.75]);
});
test("concreto com ficha e ensaio entra inteiro", () => {
  assert.equal(servico(montar(obra, leitura), "3.1").medir, 6.5);
});
test("concreto sem slump espera", () => {
  const sem = { ...leitura, m2: leitura.m2.filter(f => f.tipo !== "slump_cm") };
  assert.equal(servico(montar(obra, sem), "3.1").medir, 0);
  assert.ok(ids(montar(obra, sem)).includes("ensaio:3.1"));
});
test("metros em item de m² só entram depois da confirmação", () => {
  assert.equal(servico(montar(obra, leitura), "4.2").medir, 0);
  assert.equal(servico(montar(obra, leitura, { "unidade:4.2": "m²" }), "4.2").medir, 38);
});
test("chapisco refeito precisa de ficha nova e da unidade", () => {
  assert.ok(ids(montar(obra, leitura)).includes("ficha:5.1"));
  const comFicha = montar(obra, leitura, { "ficha:5.1": "aprovada" });
  assert.equal(servico(comFicha, "5.1").medir, 0);
  assert.equal(servico(montar(obra, leitura, { "ficha:5.1": "aprovada", "unidade:5.1": "m²" }), "5.1").medir, 54);
});
test("nunca mede acima do contrato, mesmo com o aditivo anotado", () => {
  for (const r of [montar(obra, leitura), montar(obra, leitura, { "excesso:6.3": "aditivo" })]) assert.equal(servico(r, "6.3").medir, 8);
});
test("dia sem mensagem vira pergunta, não vira dia parado", () => {
  const r = montar(obra, leitura);
  assert.ok(ids(r).includes("dia:2026-11-26"));
  assert.match(r.dias[3].nota, /Falta o registro/);
});
