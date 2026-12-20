-- Estrutura da Central. Rode no SQL Editor do Supabase (pode rodar de novo: é idempotente).
-- As tabelas ficam no esquema "central", fora da Data API. A Central acessa o banco só pelas
-- funções public.central_*, chamadas pela SUPABASE_URL com a chave secreta (papel service_role).
-- Visitantes e a chave publicável não podem executá-las.
begin;
create schema if not exists central;
revoke all on schema central from public;
create table if not exists central.people (
 id text primary key, name text not null, email text not null, phone text not null,
 status text not null default 'pending' check(status in ('pending','active','blocked')),
 level text check(level in ('Operador','Cliente','Técnico')), expires bigint not null default 0,
 changed bigint not null, created bigint not null, sent bigint,
 check(status!='active' or level is not null)
);
create table if not exists central.sessions (
 hash text primary key, uid text not null references central.people on delete cascade, expires bigint not null
);
create index if not exists session_uid on central.sessions(uid);
create table if not exists central.codes (
 uid text primary key references central.people on delete cascade, hash text unique not null, expires bigint not null
);
create table if not exists central.events (
 id bigint generated always as identity primary key, email text not null, label text not null, book int not null default 0, at bigint not null
);
create index if not exists recent_events on central.events(email,book,at);
create table if not exists central.pages (
 book int not null, page int not null, image bytea not null, links jsonb not null default '[]',
 primary key(book,page),check(octet_length(image) between 1 and 2400000)
);
-- Área de carga: a importação envia as páginas aqui e troca o livro inteiro de uma vez.
create table if not exists central.pages_new (like central.pages including all);
create table if not exists central.limits (key text primary key, n int not null, ends bigint not null);
revoke all on all tables in schema central from public;
do $$
declare t text;
begin
 foreach t in array array['people','sessions','codes','events','pages','pages_new','limits'] loop
  execute format('alter table central.%I enable row level security',t);
  execute format('drop policy if exists backend on central.%I',t);
 end loop;
end $$;

-- Consultas da API. Só nomes desta lista são aceitos; os valores chegam como parâmetros (a->>0, a->>1…).
create or replace function public.central_q(q text, a jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r jsonb;
begin
 case q
 when 'limit' then
  delete from central.limits where ends < (a->>1)::bigint;
  delete from central.sessions where expires <= (a->>1)::bigint;
  delete from central.codes where expires <= (a->>1)::bigint;
  with x as (
   insert into central.limits values(a->>0, 1, (a->>2)::bigint)
   on conflict(key) do update set n = central.limits.n + 1 returning n
  ) select jsonb_agg(to_jsonb(x)) into r from x;
 when 'session_new' then
  insert into central.sessions values(a->>0, a->>1, (a->>2)::bigint);
 when 'session_del' then
  delete from central.sessions where hash = a->>0;
 when 'signups' then
  select jsonb_build_array(jsonb_build_object('n', count(*))) into r from central.people
  where (email = a->>0 or phone = a->>1) and created > (a->>2)::bigint;
 when 'person_new' then
  insert into central.people(id,name,email,phone,changed,created)
  values(a->>0, a->>1, a->>2, a->>3, (a->>4)::bigint, (a->>4)::bigint);
 when 'redeem' then
  -- Uso único: o código só é apagado (e a pessoa devolvida) uma vez.
  with x as (
   delete from central.codes k using central.people p
   where k.hash = a->>0 and k.expires > (a->>1)::bigint and p.id = k.uid
     and p.status = 'active' and p.expires > (a->>1)::bigint
   returning p.*
  ) select jsonb_agg(to_jsonb(x)) into r from x;
 when 'visitor' then
  select jsonb_agg(to_jsonb(p)) into r from central.sessions s join central.people p on p.id = s.uid
  where s.hash = a->>0 and s.expires > (a->>1)::bigint;
 when 'page' then
  select jsonb_agg(jsonb_build_object('image', encode(g.image,'base64'), 'links', g.links)) into r
  from central.pages g where g.book = (a->>0)::int and g.page = (a->>1)::int;
 when 'consult' then
  insert into central.events(email,label,book,at)
  select a->>0, 'Consulta', (a->>1)::int, (a->>2)::bigint
  where not exists(select 1 from central.events e where e.email = a->>0 and e.book = (a->>1)::int
                   and e.at > (a->>2)::bigint - 60000 and e.label = 'Consulta');
 when 'log' then
  insert into central.events(email,label,book,at) values(a->>0, a->>1, (a->>2)::int, (a->>3)::bigint);
 when 'person' then
  select jsonb_agg(to_jsonb(p)) into r from central.people p where p.id = a->>0;
 when 'approve' then
  update central.people set status='active', level=a->>0, expires=(a->>1)::bigint, changed=(a->>2)::bigint, sent=null
  where id = a->>3;
 when 'block' then
  update central.people set status='blocked', expires=0, changed=(a->>0)::bigint where id = a->>1;
  delete from central.sessions where uid = a->>1;
 when 'reclassify' then
  update central.people set level=a->>0, changed=(a->>1)::bigint where id = a->>2;
 when 'notice' then
  update central.people set sent=(a->>0)::bigint where id = a->>1;
 when 'code_new' then
  insert into central.codes values(a->>0, a->>1, (a->>2)::bigint)
  on conflict(uid) do update set hash = excluded.hash, expires = excluded.expires;
 when 'code_clear' then
  delete from central.codes where uid = a->>0;
 when 'people' then
  select jsonb_agg(to_jsonb(p) order by p.changed desc) into r from central.people p;
 when 'events' then
  select jsonb_agg(to_jsonb(e) - 'id' order by e.id desc) into r
  from (select id,email,label,book,at from central.events order by id desc limit 300) e;
 when 'pages' then
  select jsonb_agg(jsonb_build_object('book',x.book,'n',x.n,'start',x.s,'last',x.l)) into r
  from (select book, count(*) n, min(page) s, max(page) l from central.pages group by book) x;
 else
  raise exception 'Consulta desconhecida: %', q;
 end case;
 return coalesce(r, '[]');
end $$;

-- Importação dos PDFs: envia página por página e confirma o livro inteiro de uma vez.
create or replace function public.central_import_page(_b int, _p int, _image text, _links jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
 if _p = 0 then delete from central.pages_new where book = _b; end if;
 insert into central.pages_new(book,page,image,links) values(_b, _p, decode(_image,'base64'), _links)
 on conflict(book,page) do update set image = excluded.image, links = excluded.links;
end $$;

create or replace function public.central_import_commit(_b int, _n int)
returns int language plpgsql security definer set search_path = '' as $$
declare c int;
begin
 select count(*) into c from central.pages_new where book = _b and page between 0 and _n - 1;
 if c <> _n then raise exception 'Livro % incompleto: % de % páginas.', _b, c, _n; end if;
 delete from central.pages where book = _b;
 insert into central.pages(book,page,image,links) select book,page,image,links from central.pages_new where book = _b;
 delete from central.pages_new where book = _b;
 return c;
end $$;

-- Só a chave secreta (service_role) executa as funções.
do $$
declare f text; r text;
begin
 foreach f in array array['public.central_q(text,jsonb)','public.central_import_page(int,int,text,jsonb)','public.central_import_commit(int,int)'] loop
  execute format('revoke all on function %s from public', f);
  foreach r in array array['anon','authenticated'] loop
   if exists(select from pg_roles where rolname = r) then execute format('revoke all on function %s from %I', f, r); end if;
  end loop;
  if exists(select from pg_roles where rolname = 'service_role') then
   execute format('grant execute on function %s to service_role', f);
  end if;
 end loop;
end $$;
notify pgrst, 'reload schema';
commit;
