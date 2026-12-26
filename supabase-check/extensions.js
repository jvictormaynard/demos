// The extensions Supabase projects use most. Without them, a table with uuid_generate_v4() wouldn't load.
export async function extensions(from) {
  const get = async (path, name) => (await import(`${from}/${path}`))[name];
  const [uuid_ossp, pgcrypto, citext, pg_trgm, btree_gist] = await Promise.all([
    get("contrib/uuid_ossp.js", "uuid_ossp"), get("contrib/pgcrypto.js", "pgcrypto"), get("contrib/citext.js", "citext"),
    get("contrib/pg_trgm.js", "pg_trgm"), get("contrib/btree_gist.js", "btree_gist"),
  ]);
  return { uuid_ossp, pgcrypto, citext, pg_trgm, btree_gist };
}
