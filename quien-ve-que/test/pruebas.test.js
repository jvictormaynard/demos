import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PRUEBAS, probar } from "../pruebas.js";

const sql = (f) => readFile(new URL(`../${f}.sql`, import.meta.url), "utf8");
const abrir = async (...archivos) => {
  const db = await PGlite.create();
  for (const f of archivos) await db.exec(await sql(f));
  return db;
};
const mal = async (db) => {
  const out = [];
  for (const p of PRUEBAS) if ((await probar(db, p)).pudo !== p.debe) out.push(p.que);
  return out;
};

test("antes: fallan justo las seis pruebas que tienen un fallo descrito", async () => {
  assert.deepEqual(await mal(await abrir("esquema")), PRUEBAS.filter((p) => p.fallo).map((p) => p.que));
});

test("despues: todo lo permitido sigue funcionando y lo demas queda cerrado", async () => {
  assert.deepEqual(await mal(await abrir("esquema", "arreglos")), []);
});

test("cada arreglo hace falta: sin uno de ellos vuelve algun fallo", async () => {
  const partes = (await sql("arreglos")).split(/^(?=-- \d\.)/m).filter((p) => p.startsWith("--"));
  assert.equal(partes.length, 5);
  for (const quitada of partes) {
    const db = await abrir("esquema");
    for (const p of partes) if (p !== quitada) await db.exec(p);
    assert.notEqual((await mal(db)).length, 0, quitada.split("\n")[0]);
  }
});

test("las pruebas no dejan nada escrito", async () => {
  const db = await abrir("esquema");
  const foto = async () => JSON.stringify([(await db.query("select * from desembolso order by id")).rows, (await db.query("select * from persona order by id")).rows]);
  const antes = await foto();
  await mal(db);
  assert.equal(await foto(), antes);
});

test("un desembolso no se aprueba dos veces", async () => {
  const db = await abrir("esquema", "arreglos");
  await db.exec("select set_config('app.persona', '1', false); set role usuario");
  const pedir = async () => (await db.query("select aprobar(1000) as id")).rows[0].id;
  assert.equal(await pedir(), 1000);
  assert.equal(await pedir(), null);
});
