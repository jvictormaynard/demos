// Loads a Supabase schema into an empty Postgres and reads back who can do what.
// The questions go to Postgres itself, not to the text of the file, so a policy written in an unusual way still counts.

// What a Supabase project has before you add anything.
const PROJECT = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator nologin; create role supabase_admin nologin; create role supabase_auth_admin nologin; create role supabase_storage_admin nologin; create role dashboard_user nologin;
create schema auth; create schema storage; create schema extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, phone text, role text,
  raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', created_at timestamptz default now(),
  last_sign_in_at timestamptz, email_confirmed_at timestamptz);
create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text,
  owner uuid, owner_id text, metadata jsonb, created_at timestamptz default now());
alter table storage.objects enable row level security; alter table storage.buckets enable row level security;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select auth.jwt() ->> 'role' $$;
create function auth.email() returns text language sql stable as $$ select auth.jwt() ->> 'email' $$;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
create function storage.filename(name text) returns text language sql immutable as $$ select split_part(name, '/', -1) $$;
create function storage.extension(name text) returns text language sql immutable as $$ select split_part(name, '.', -1) $$;
create publication supabase_realtime;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
set search_path = public, extensions; set check_function_bodies = off;
`;
// New tables in a project are open to these roles until row level security closes them.
const DEFAULTS = `
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`;

/** Cuts a file into statements, leaving alone semicolons inside quotes, comments and $$ bodies. */
export function statements(sql) {
  const out = [];
  let start = 0, i = 0;
  const to = (end, from) => { const at = sql.indexOf(end, from); return at < 0 ? sql.length : at + end.length; };
  while (i < sql.length) {
    const c = sql[i], two = sql.slice(i, i + 2);
    if (two === "--") i = to("\n", i);
    else if (two === "/*") i = to("*/", i + 2);
    else if (c === "'" || c === '"') {
      const escaped = c === "'" && /(^|[^\w])e$/i.test(sql.slice(Math.max(0, i - 2), i));
      for (i++; i < sql.length && sql[i] !== c; i++) if (escaped && sql[i] === "\\") i++;
      i++; // a doubled quote just opens a new string right away, which is fine here
    } else if (c === "$" && !/\w/.test(sql[i - 1] ?? "")) {
      const tag = /^\$(?:[a-z_]\w*)?\$/i.exec(sql.slice(i, i + 64))?.[0];
      i = tag ? to(tag, i + tag.length) : i + 1;
    } else if (c === ";") { out.push(sql.slice(start, ++i)); start = i; }
    else i++;
  }
  out.push(sql.slice(start));
  const bare = (s) => s.replace(/--.*$|\/\*[^]*?\*\//gm, "").trim();
  return out.map((s) => s.trim()).filter((s) => { const b = bare(s); return b && b !== ";" && !/^\\/.test(b); });
}

/** Runs the file. Returns the statements Postgres refused, with its reason. */
export async function load(pg, sql) {
  await pg.exec(PROJECT);
  // A dump lists every permission by itself, so the defaults would add some that somebody took away.
  if (!/PostgreSQL database dump|^grant .* on table .* to "?anon/im.test(sql)) await pg.exec(DEFAULTS);
  const failed = [];
  // Indexes and comments don't change who can see a row. Embeddings are stored as plain numbers, since pgvector isn't here.
  let waiting = statements(sql).filter((s) => !/^(create (unique )?index|comment on|create extension .*vector)\b/im.test(s.replace(/^(\s*--.*\n)+/, "")))
    .map((s) => s.replace(/\b(?:(?:public|extensions)\.)?(?:vector|halfvec)\s*\(\d+\)/gi, "float8[]"));
  // Files made of several migrations can come out of order, so what failed gets another go while something still works.
  for (let before = -1; waiting.length && waiting.length !== before;) {
    before = waiting.length;
    const again = [];
    failed.length = 0;
    for (const text of waiting) {
      if (/^\s*(begin|commit|rollback|start transaction)\b/i.test(text)) continue;
      try { await pg.exec(text); }
      catch (e) {
        await pg.exec("rollback").catch(() => {});
        if (/already exists/.test(e.message)) continue;
        again.push(text); failed.push({ text, why: e.message });
      }
    }
    waiting = again;
  }
  await pg.exec("reset role; set search_path = public, extensions");
  return failed;
}

const q = (name) => /^[a-z_][a-z0-9_]*$/.test(name) ? name : `"${name.replaceAll('"', '""')}"`;
const POWERS = /^(role|roles|user_role|is_?admin|admin|is_?staff|is_?superuser|plan|tier|subscription.*|is_?(pro|premium|paid|verified|active_subscriber)|credits?|balance|permissions?|stripe_\w+|account_type|quota|\w*_limit)$/i;
const VERBS = { SELECT: "read", INSERT: "add", UPDATE: "change", DELETE: "delete" };
const list = (a) => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`;

// What is left of a rule after taking out what every signed-in person passes anyway.
const flat = (s) => (s ?? "").toLowerCase().replace(/\bselect\b|\bas (uid|role|jwt)\b|::text|[\s()]/g, "");
const open = (rule) => flat(rule) === "true";
const anyone = (rule) => /^(auth\.uidisnotnull|auth\.role='authenticated'|auth\.jwt->>'role'='authenticated')$/.test(flat(rule));

/** Reads the loaded schema and lists what a stranger, or any signed-in user, can do that they probably shouldn't. */
export async function check(pg) {
  const rows = async (sql) => (await pg.query(sql)).rows;
  const found = [];
  const add = (level, where, title, detail, fix) => found.push({ level, where, title, detail, fix });

  const tables = await rows(`
    select c.oid::int as id, c.relname as name, c.relrowsecurity as rls,
      array(select p from unnest(array['SELECT','INSERT','UPDATE','DELETE']) p where has_any_column_privilege('anon', c.oid, case p when 'DELETE' then 'SELECT' else p end)
        and (p <> 'DELETE' or has_table_privilege('anon', c.oid, p))) as anon,
      array(select p from unnest(array['SELECT','INSERT','UPDATE','DELETE']) p where has_any_column_privilege('authenticated', c.oid, case p when 'DELETE' then 'SELECT' else p end)
        and (p <> 'DELETE' or has_table_privilege('authenticated', c.oid, p))) as member,
      array(select a.attname::text from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
        and has_column_privilege('authenticated', c.oid, a.attnum, 'UPDATE')) as editable
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p') order by c.relname`);
  const policies = await rows(`
    select n.nspname as schema, c.relname as name, p.polname as policy, p.polpermissive as permissive,
      case p.polcmd when 'r' then 'SELECT' when 'a' then 'INSERT' when 'w' then 'UPDATE' when 'd' then 'DELETE' else 'ALL' end as cmd,
      0 = any(p.polroles) or 'anon'::regrole = any(p.polroles) as anon,
      0 = any(p.polroles) or 'authenticated'::regrole = any(p.polroles) as member,
      pg_get_expr(p.polqual, p.polrelid) as using, pg_get_expr(p.polwithcheck, p.polrelid) as keep
    from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'storage') order by c.relname, p.polname`);

  for (const t of tables) {
    const name = q(t.name), mine = policies.filter((p) => p.schema === "public" && p.name === t.name);
    if (!t.rls) {
      const can = t.anon.length ? t.anon : t.member;
      if (!can.length) continue;
      add("open", t.name, `${t.anon.length ? "Anyone on the internet" : "Any signed-in user"} can ${list(can.map((v) => VERBS[v]))} every row in ${t.name}`,
        mine.length ? `It has ${mine.length} ${mine.length > 1 ? "policies" : "policy"}, but row level security was never turned on, so Postgres ignores ${mine.length > 1 ? "them" : "it"}.`
          : "Row level security is off. The key that ships inside your web page is enough.",
        `alter table public.${name} enable row level security;`);
      continue;
    }
    if (!mine.length) add("note", t.name, `Nobody can use ${t.name} from the app`, "Row level security is on and there are no policies. That's right for a table only your server touches.", null);
  }

  for (const p of policies) {
    const t = p.schema === "public" ? tables.find((x) => x.name === p.name) : null;
    if (!p.permissive || (t && !t.rls)) continue;
    const where = p.schema === "public" ? p.name : `storage.${p.name}`;
    const cmds = p.cmd === "ALL" ? ["SELECT", "INSERT", "UPDATE", "DELETE"] : [p.cmd];
    const drop = `drop policy ${q(p.policy)} on ${p.schema}.${q(p.name)};\n-- then write one that compares the row's owner with (select auth.uid())`;
    const allowed = (who, test) => cmds.filter((c) => (!t || t[who].includes(c)) && (c === "INSERT" ? test(p.keep ?? p.using) : test(p.using)));
    const strangers = p.anon ? allowed("anon", open) : [];
    const members = p.member ? allowed("member", (r) => open(r) || anyone(r)) : [];
    const who = strangers.length ? "Anyone on the internet" : "Any signed-in user", can = strangers.length ? strangers : members;
    if (can.length) {
      const writes = can.some((c) => c !== "SELECT" && c !== "INSERT");
      if (writes) add("open", where, `${who} can ${list(can.map((v) => VERBS[v]))} every row in ${where}`, `The policy "${p.policy}" lets them through without checking whose row it is.`, drop);
      else add("look", where, `${who} can ${list(can.map((v) => VERBS[v]))} ${can.includes("SELECT") ? "every row in" : "rows to"} ${where}`,
        `The policy "${p.policy}" allows it. Fine for ${can.includes("SELECT") ? "a public price list, not for customers" : "a contact form, if you limit how many"}.`, null);
    }
    if (/user_metadata/.test(`${p.using} ${p.keep}`)) add("open", where, `Users can give themselves access to ${where}`,
      `The policy "${p.policy}" trusts user_metadata, and any user can edit their own from the browser.`, "-- keep the role in app_metadata, or in a table users can't change");
    if (cmds.includes("UPDATE") && p.member && open(p.keep) && !open(p.using) && !anyone(p.using) && (!t || t.member.includes("UPDATE")))
      add("open", where, `A user can hand their row in ${where} to someone else`,
        `The policy "${p.policy}" checks who owns the row before the change, and then accepts any new owner.`, `alter policy ${q(p.policy)} on ${p.schema}.${q(p.name)} with check (${p.using});`);
    if (t && cmds.includes("UPDATE") && p.member && t.member.includes("UPDATE") && !open(p.using) && !anyone(p.using) && /auth\.uid/.test(p.using ?? "")) {
      const powers = t.editable.filter((c) => POWERS.test(c));
      const guarded = (await rows(`select 1 from pg_trigger where tgrelid = ${t.id} and not tgisinternal and tgtype & 2 = 2 and tgtype & 16 = 16`)).length;
      if (powers.length) add(guarded ? "look" : "open", where, `A user can change their own ${list(powers)}`,
        guarded ? `The policy "${p.policy}" lets people edit their row in ${where}. There is a trigger before each change: check that it protects ${powers.length > 1 ? "these columns" : "this column"}.`
          : `The policy "${p.policy}" lets people edit their whole row in ${where}, including ${powers.length > 1 ? "those columns" : "that column"}.`,
        `revoke update on public.${q(t.name)} from anon, authenticated;\ngrant update (${t.editable.filter((c) => !POWERS.test(c) && !/^(id|user_id|created_at)$/.test(c)).map(q).join(", ") || "..."}) on public.${q(t.name)} to authenticated;`);
    }
  }

  for (const v of await rows(`
    select c.relname as name, has_any_column_privilege('anon', c.oid, 'SELECT') as anon, has_any_column_privilege('authenticated', c.oid, 'SELECT') as member,
      array(select distinct r.relname::text from pg_rewrite w join pg_depend d on d.objid = w.oid and d.classid = 'pg_rewrite'::regclass and d.refclassid = 'pg_class'::regclass
        join pg_class r on r.oid = d.refobjid where w.ev_class = c.oid and r.oid <> c.oid and (r.relrowsecurity or r.relnamespace = 'auth'::regnamespace)) as hidden
    from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'v'
      and not coalesce(c.reloptions && array['security_invoker=true','security_invoker=on','security_invoker=1'], false) order by 1`))
    if (v.hidden.length && (v.anon || v.member)) add("open", v.name, `The view ${v.name} goes around the rules of ${list(v.hidden)}`,
      `${v.anon ? "Anyone on the internet" : "Any signed-in user"} can read it, and it shows rows as the owner of the database would see them.`, `alter view public.${q(v.name)} set (security_invoker = on);`);

  for (const f of await rows(`
    select p.oid::regprocedure::text as sig, p.proname as name, p.prosrc as body, has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
      has_function_privilege('authenticated', p.oid, 'EXECUTE') as member, coalesce(array_to_string(p.proconfig, ' '), '') ~ 'search_path' as path
    from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prorettype not in ('trigger'::regtype, 'event_trigger'::regtype)
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e') order by 1`)) {
    if (!f.anon && !f.member) continue;
    const asks = /auth\.(uid|jwt|role|email)\s*\(/i.test(f.body);
    if (!asks) add("look", f.name, `${f.anon ? "Anyone on the internet" : "Any signed-in user"} can call ${f.name}()`,
      "It runs with full access to the database (security definer) and never asks who is calling.", `revoke execute on function ${f.sig} from public, anon, authenticated;`);
    if (!f.path) add("look", f.name, `${f.name}() doesn't fix its search_path`, "It runs with full access, so pin where it looks for tables and functions.", `alter function ${f.sig} set search_path = '';\n-- after this, write table names in full inside it: public.orders`);
  }

  const order = { open: 0, look: 1, note: 2 };
  return { tables: tables.length, policies: policies.length, found: found.sort((a, b) => order[a.level] - order[b.level]) };
}
