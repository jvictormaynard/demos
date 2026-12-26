-- Dinheiro retido entre comprador e fornecedor. As regras ficam no banco, entao valem para qualquer tela ou servidor.
create table negocio (
  id int primary key, comprador text not null, fornecedor text not null,
  valor_cent int not null check (valor_cent > 0)
);
create table documento (
  negocio int references negocio, nome text, valido_ate date not null,
  primary key (negocio, nome)
);
-- O id vem do parceiro de pagamentos. A chave primaria e o que impede contar um aviso duas vezes.
create table aviso (
  id text primary key, negocio int not null references negocio,
  tipo text not null check (tipo in ('pago', 'estornado')),
  valor_cent int not null, ocorreu timestamptz not null
);
create table liberacao (negocio int primary key references negocio, valor_cent int not null);
create table registro (n int generated always as identity primary key, negocio int, texto text not null, feito boolean not null);

create function nao_mexe() returns trigger language plpgsql as
$$ begin raise exception 'O registro só aceita linhas novas.'; end $$;
create trigger registro_fixo before update or delete on registro for each row execute function nao_mexe();

create function anotar(d int, t text, ok boolean) returns table (feito boolean, texto text) language sql as
$$ insert into registro (negocio, texto, feito) values (d, t, ok) returning feito, texto $$;

-- A situacao sai de todos os avisos guardados, na ordem em que aconteceram. A ordem de chegada nao importa.
create view situacao as
select n.*, l.negocio is not null as liberado,
  coalesce((select case when a.tipo = 'estornado' then 'estornado'
                        when a.valor_cent <> n.valor_cent then 'valor diferente' else 'pago' end
            from aviso a where a.negocio = n.id order by a.ocorreu desc, a.id desc limit 1), 'à espera') as pagamento
from negocio n left join liberacao l on l.negocio = n.id;

create function receber_aviso(p_id text, p_negocio int, p_tipo text, p_valor int, p_ocorreu timestamptz)
returns table (feito boolean, texto text) language plpgsql as $$
declare antigo aviso; s situacao;
begin
  perform 1 from negocio where id = p_negocio for update;
  if not found then return query select * from anotar(null, 'Aviso de um negócio que não existe. Uma pessoa confere.', false); return; end if;
  insert into aviso values (p_id, p_negocio, p_tipo, p_valor, p_ocorreu) on conflict do nothing;
  if not found then
    select * into antigo from aviso where id = p_id;
    if (antigo.negocio, antigo.tipo, antigo.valor_cent, antigo.ocorreu) is distinct from (p_negocio, p_tipo, p_valor, p_ocorreu) then
      return query select * from anotar(p_negocio, 'Mesmo número de aviso com outro conteúdo. Uma pessoa confere.', false);
    else
      return query select * from anotar(p_negocio, 'Aviso repetido. Nada mudou.', false);
    end if;
    return;
  end if;
  select * into s from situacao where id = p_negocio;
  return query select * from anotar(p_negocio, case
    when s.liberado and s.pagamento = 'estornado' then 'Estorno depois da liberação. Uma pessoa precisa cobrar.'
    when p_tipo = 'pago' and s.pagamento = 'estornado' then 'Pagamento antigo, chegou atrasado. O estorno continua valendo.'
    when s.pagamento = 'valor diferente' then 'O valor pago não é o combinado. Fica retido.'
    when p_tipo = 'estornado' then 'O pagamento voltou para o comprador.'
    else 'Pagamento recebido. Fica retido até liberar.' end, not (s.liberado and s.pagamento = 'estornado'));
end $$;

create function liberar(p_negocio int, p_hoje date)
returns table (feito boolean, texto text) language plpgsql as $$
declare s situacao; vencido text;
begin
  -- Quem chega depois espera aqui, entao dois cliques ao mesmo tempo nao pagam duas vezes.
  perform 1 from negocio where id = p_negocio for update;
  select * into s from situacao where id = p_negocio;
  select string_agg(d.nome || ' venceu em ' || to_char(d.valido_ate, 'DD/MM'), ', ') into vencido
    from documento d where d.negocio = p_negocio and d.valido_ate < p_hoje;
  if s.id is null then return query select * from anotar(null, 'Esse negócio não existe.', false);
  elsif s.liberado then return query select * from anotar(p_negocio, 'Já foi liberado. Nada saiu de novo.', false);
  elsif s.pagamento <> 'pago' then return query select * from anotar(p_negocio, 'Não liberou. Pagamento: ' || s.pagamento || '.', false);
  elsif not exists (select 1 from documento d where d.negocio = p_negocio) then return query select * from anotar(p_negocio, 'Não liberou. Falta a documentação.', false);
  elsif vencido is not null then return query select * from anotar(p_negocio, 'Não liberou. ' || vencido || '.', false);
  else
    insert into liberacao values (p_negocio, s.valor_cent);
    return query select * from anotar(p_negocio, 'Dinheiro liberado para o fornecedor.', true);
  end if;
end $$;

-- A aplicacao le tudo, mas so escreve pelas duas funcoes e pela renovacao de documento.
create function renovar(p_negocio int, p_nome text, p_ate date)
returns table (feito boolean, texto text) language plpgsql as $$
begin
  update documento set valido_ate = p_ate where negocio = p_negocio and nome = p_nome and valido_ate < p_ate;
  if not found then return query select * from anotar(p_negocio, 'Documento sem mudança.', false);
  else return query select * from anotar(p_negocio, p_nome || ' renovada até ' || to_char(p_ate, 'DD/MM') || '.', true); end if;
end $$;
