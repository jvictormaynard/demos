-- 1. Los documentos eran visibles para cualquiera que hubiera entrado.
drop policy ver on documento;
create policy ver on documento for select using (organizacion_id = mi_organizacion());

-- 2. La vista leia las tablas con los permisos de quien la creo.
alter view resumen set (security_invoker = true);

-- 3. Cada persona podia cambiar su fila entera, tambien el rol y la organizacion.
revoke update on persona from usuario;
grant update (nombre) on persona to usuario;

-- 4. Un desembolso podia apuntar al proyecto de otra organizacion.
alter table proyecto add unique (organizacion_id, id);
alter table desembolso add foreign key (organizacion_id, proyecto_id) references proyecto (organizacion_id, id);

-- 5. La funcion de aprobar tiene acceso total y no preguntaba quien la llamaba.
create or replace function aprobar(que int) returns int language sql security definer set search_path = public as $$
  update desembolso set aprobado = true
  where id = que and not aprobado and organizacion_id = mi_organizacion()
    and exists (select from persona where id = yo() and rol = 'coordinacion')
  returning id $$;
revoke execute on function aprobar(int) from public;
grant execute on function aprobar(int) to usuario;
