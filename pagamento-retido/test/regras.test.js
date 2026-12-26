import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
let db;
const um = async (q, p) => (await db.query(q, p)).rows[0];
const aviso = (id, n, tipo, valor, quando) => um("select * from receber_aviso($1,$2,$3,$4,$5)", [id, n, tipo, valor, quando]);
const liberar = (n, hoje = "2027-01-08") => um("select * from liberar($1,$2)", [n, hoje]);
const ver = (n) => um("select * from situacao where id=$1", [n]);
beforeEach(async () => {
  db = await PGlite.create();
  for (const f of ["regras", "exemplo"]) await db.exec(await readFile(new URL(`../${f}.sql`, import.meta.url), "utf8"));
});
test("aviso repetido conta uma vez", async () => {
  assert.equal((await aviso("a1", 1, "pago", 480000, "2027-01-08T09:00Z")).feito, true);
  assert.match((await aviso("a1", 1, "pago", 480000, "2027-01-08T09:00Z")).texto, /repetido/);
  assert.equal((await um("select count(*)::int c from aviso")).c, 1);
});
test("mesmo número com outro conteúdo vai para uma pessoa", async () => {
  await aviso("a1", 1, "pago", 480000, "2027-01-08T09:00Z");
  assert.match((await aviso("a1", 1, "pago", 990000, "2027-01-08T09:00Z")).texto, /outro conteúdo/);
  assert.equal((await ver(1)).pagamento, "pago");
});
test("estorno que chega antes do pagamento continua valendo", async () => {
  await aviso("b2", 2, "estornado", 125000, "2027-01-08T10:00Z");
  await aviso("b1", 2, "pago", 125000, "2027-01-08T09:00Z");
  assert.equal((await ver(2)).pagamento, "estornado");
  assert.equal((await liberar(2)).feito, false);
});
test("valor diferente do combinado fica retido", async () => {
  await aviso("c1", 2, "pago", 120000, "2027-01-08T09:00Z");
  assert.match((await liberar(2)).texto, /valor diferente/);
});
test("documento vencido bloqueia e a renovação solta", async () => {
  await aviso("a1", 1, "pago", 480000, "2027-01-08T09:00Z");
  assert.match((await liberar(1)).texto, /Certidão fiscal venceu em 05\/01/);
  await um("select * from renovar(1,'Certidão fiscal','2027-04-05')");
  assert.equal((await liberar(1)).feito, true);
});
test("liberar de novo não paga de novo", async () => {
  await aviso("b1", 2, "pago", 125000, "2027-01-08T09:00Z");
  assert.equal((await liberar(2)).feito, true);
  assert.match((await liberar(2)).texto, /Já foi liberado/);
  assert.equal((await um("select count(*)::int c from liberacao")).c, 1);
});
test("sem documento nenhum não libera", async () => {
  await db.exec("insert into negocio values (3,'X','Y',1000)");
  await aviso("d1", 3, "pago", 1000, "2027-01-08T09:00Z");
  assert.match((await liberar(3)).texto, /Falta a documentação/);
});
test("ninguém muda nem apaga o registro, e as recusas também ficam nele", async () => {
  await liberar(1);
  assert.equal((await um("select feito from registro")).feito, false);
  await assert.rejects(db.query("delete from registro"), /linhas novas/);
  await assert.rejects(db.query("update registro set feito=true"), /linhas novas/);
});
