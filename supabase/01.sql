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
create table if not exists central.limits (key text primary key, n int not null, ends bigint not null);
revoke all on all tables in schema central from public;
do $$
declare t text;
begin
 if not exists(select from pg_roles where rolname='central_runtime') then
  create role central_runtime login noinherit;
 end if;
 foreach t in array array['people','sessions','codes','events','pages','limits'] loop
  execute format('alter table central.%I enable row level security',t);
  if not exists(select from pg_policies where schemaname='central' and tablename=t and policyname='backend') then
   execute format('create policy backend on central.%I to central_runtime using(true) with check(true)',t);
  end if;
 end loop;
end $$;
grant usage on schema central to central_runtime;
grant select,insert,update,delete on central.sessions,central.codes,central.limits to central_runtime;
grant select,insert,update on central.people to central_runtime;
grant select,insert on central.events to central_runtime;
grant select on central.pages to central_runtime;
commit;
