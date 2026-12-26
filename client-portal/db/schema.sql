-- The rules live here, not in the pages. A page that forgets a filter still can't show another client's work.

create table companies (id int primary key, name text not null);
create table people (
  id int primary key,
  name text not null,
  company_id int references companies          -- null means they work at the studio
);
create table jobs (
  id int primary key generated always as identity,
  company_id int not null references companies,
  title text not null
);
create table drafts (
  id int primary key generated always as identity,
  job_id int not null references jobs,
  version int not null,
  body text not null check (length(body) between 1 and 4000),
  sent_at timestamptz not null default now(),
  unique (job_id, version)
);
create table answers (
  draft_id int primary key references drafts,  -- one answer per draft, even if two people click at once
  person_id int not null references people,
  approved boolean not null,
  note text not null default '' check (length(note) <= 1000 and (approved or length(trim(note)) > 0)),
  answered_at timestamptz not null default now()
);

-- Who is asking. The server sets app.person inside each transaction.
create function my_company() returns int language sql stable security definer set search_path = public as
  $$ select company_id from people where id = nullif(current_setting('app.person', true), '')::int $$;
create function i_am_staff() returns boolean language sql stable security definer set search_path = public as
  $$ select exists (select 1 from people where id = nullif(current_setting('app.person', true), '')::int and company_id is null) $$;

create role portal nologin;
grant select on companies, people, jobs, drafts, answers to portal;
grant insert (job_id, version, body) on drafts to portal;
grant insert (draft_id, person_id, approved, note) on answers to portal;
-- No update and no delete: what was sent and what was answered stays as it was.

alter table companies enable row level security;
alter table people enable row level security;
alter table jobs enable row level security;
alter table drafts enable row level security;
alter table answers enable row level security;

create policy see on companies for select to portal using (i_am_staff() or id = my_company());
create policy see on people for select to portal using (i_am_staff() or company_id = my_company());
create policy see on jobs for select to portal using (i_am_staff() or company_id = my_company());
-- These two lean on the rule above: jobs only returns what this person may see.
create policy see on drafts for select to portal using (exists (select 1 from jobs where jobs.id = job_id));
create policy see on answers for select to portal using (exists (select 1 from drafts where drafts.id = draft_id));

create policy send on drafts for insert to portal with check (i_am_staff());

-- drafts is read as the person here, so the newest version they can see is the newest version of their own job.
create function is_newest(d int) returns boolean language sql stable as
  $$ select not exists (select 1 from drafts a join drafts b on b.job_id = a.job_id and b.version > a.version where a.id = d)
        and exists (select 1 from drafts where id = d) $$;
create policy answer on answers for insert to portal with check (
  my_company() is not null
  and person_id = current_setting('app.person', true)::int
  and is_newest(draft_id)
);
