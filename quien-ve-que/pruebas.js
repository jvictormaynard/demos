// Cada prueba entra como una persona, intenta algo y se deshace. "debe" dice si tiene que poder.
export const PRUEBAS = [
  { quien: 1, debe: true, que: "Ana lee los documentos de su organización", sql: "select nombre from documento where organizacion_id = 1" },
  { quien: 1, debe: true, que: "Ana aprueba un desembolso de su organización", sql: "select id from aprobar(1000) id where id is not null" },
  { quien: 2, debe: true, que: "Luis pide un desembolso para su proyecto", sql: "insert into desembolso values (1001, 1, 10, 300) returning usd" },
  { quien: 2, debe: true, que: "Luis corrige su nombre", sql: "update persona set nombre = 'Luis M.' where id = 2 returning nombre" },
  { quien: 1, debe: false, que: "Ana lee los documentos de Red Páramo", sql: "select nombre from documento where organizacion_id = 2",
    fallo: "La regla solo pregunta si la persona entró en la plataforma, no de qué organización es." },
  { quien: 1, debe: false, que: "Ana ve cuánto dinero pidió Red Páramo", sql: "select proyecto, usd from resumen where organizacion_id = 2",
    fallo: "La tabla está bien cerrada, pero el resumen la lee con los permisos de quien lo creó." },
  { quien: 2, debe: false, que: "Luis se nombra coordinador", sql: "update persona set rol = 'coordinacion' where id = 2 returning rol",
    fallo: "Puede editar su fila para cambiar el nombre, y con eso también el rol." },
  { quien: 2, debe: false, que: "Luis pide dinero a nombre de un proyecto de Red Páramo", sql: "insert into desembolso values (1002, 1, 20, 300) returning usd",
    fallo: "Se revisa la organización del desembolso, pero no la del proyecto al que apunta." },
  { quien: 2, debe: false, que: "Luis, que es técnico, aprueba un desembolso", sql: "select id from aprobar(1000) id where id is not null",
    fallo: "La función tiene acceso total y no pregunta quién la llama." },
  { quien: 1, debe: false, que: "Ana aprueba un desembolso de Red Páramo", sql: "select id from aprobar(2000) id where id is not null",
    fallo: "Es la misma función: tampoco pregunta de qué organización es." },
  { quien: null, debe: false, que: "Alguien sin entrar lee los proyectos", sql: "select nombre from proyecto" },
];

/** Devuelve si pudo y que vio, sin dejar rastro en la base. */
export async function probar(db, { quien, sql }) {
  await db.exec("begin");
  try {
    await db.query("select set_config('app.persona', $1, true)", [String(quien ?? "")]);
    await db.exec("set local role usuario");
    const { rows } = await db.query(sql);
    return { pudo: rows.length > 0, vio: rows.map((r) => Object.values(r).join(", ")).join("; ") };
  } catch (e) {
    return { pudo: false, vio: "", motivo: e.message };
  } finally {
    await db.exec("rollback");
  }
}
