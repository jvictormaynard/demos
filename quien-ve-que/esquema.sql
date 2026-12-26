-- Plataforma inventada: varias organizaciones comparten la misma base de datos.
-- Tiene cinco fallos a proposito. Los arreglos estan en arreglos.sql.
create role usuario nologin;
create function yo() returns int language sql stable as $$ select nullif(current_setting('app.persona', true), '')::int $$;

create table organizacion (id int primary key, nombre text not null);
create table persona (id int primary key, organizacion_id int not null references organizacion, nombre text not null, rol text not null check (rol in ('coordinacion', 'tecnico')));
create table proyecto (id int primary key, organizacion_id int not null references organizacion, nombre text not null);
create table documento (id int primary key, organizacion_id int not null references organizacion, proyecto_id int not null references proyecto, nombre text not null);
create table desembolso (id int primary key, organizacion_id int not null references organizacion, proyecto_id int not null references proyecto, usd int not null check (usd > 0), aprobado boolean not null default false);

create function mi_organizacion() returns int language sql stable security definer set search_path = public as $$ select organizacion_id from persona where id = yo() $$;

alter table organizacion enable row level security;
alter table persona enable row level security;
alter table proyecto enable row level security;
alter table documento enable row level security;
alter table desembolso enable row level security;

create policy ver on organizacion for select using (id = mi_organizacion());
create policy ver on persona for select using (organizacion_id = mi_organizacion());
create policy editar on persona for update using (id = yo());
create policy ver on proyecto for select using (organizacion_id = mi_organizacion());
create policy ver on documento for select using (yo() is not null);
create policy ver on desembolso for select using (organizacion_id = mi_organizacion());
create policy pedir on desembolso for insert with check (organizacion_id = mi_organizacion() and not aprobado);

create view resumen as select p.organizacion_id, p.nombre as proyecto, sum(d.usd)::int as usd from desembolso d join proyecto p on p.id = d.proyecto_id group by 1, 2;

create function aprobar(que int) returns int language sql security definer set search_path = public as $$
  update desembolso set aprobado = true where id = que and not aprobado returning id $$;

grant select on organizacion, persona, proyecto, documento, desembolso, resumen to usuario;
grant update on persona to usuario;
grant insert on desembolso to usuario;

insert into organizacion values (1, 'Fundación Ceiba'), (2, 'Red Páramo');
insert into persona values (1, 1, 'Ana', 'coordinacion'), (2, 1, 'Luis', 'tecnico'), (3, 2, 'Marta', 'coordinacion');
insert into proyecto values (10, 1, 'Agua segura'), (20, 2, 'Semillas nativas');
insert into documento values (100, 1, 10, 'Presupuesto 2027.xlsx'), (200, 2, 20, 'Convenio firmado.pdf');
insert into desembolso values (1000, 1, 10, 12000, false), (2000, 2, 20, 8500, false);
