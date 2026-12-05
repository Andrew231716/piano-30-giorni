create extension if not exists supabase_vault with schema vault;
create schema pulz_private;
revoke all on schema pulz_private from public, anon, authenticated;
create table pulz_private.health_days (
  day date primary key,
  metrics jsonb not null
);
alter table pulz_private.health_days enable row level security;
revoke all on pulz_private.health_days from public, anon, authenticated;

do $$
begin
  perform vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'pulz_read');
  perform vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'pulz_write');
end $$;

create function pulz_private.authorize(secret_name text) returns void
language plpgsql set search_path = '' as $$
declare
  supplied text := current_setting('request.headers', true)::jsonb ->> 'x-pulz-key';
  expected text;
begin
  select decrypted_secret into expected from vault.decrypted_secrets where name = secret_name;
  if expected is null or supplied is distinct from expected then
    raise insufficient_privilege using message = 'Accesso negato';
  end if;
end $$;

create function public.pulz_write(p_day date, p_metrics jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  item record;
  n numeric;
begin
  perform pulz_private.authorize('pulz_write');
  if p_day is null or p_day < current_date - 366 or p_day > current_date + 1
     or p_metrics is null or jsonb_typeof(p_metrics) <> 'object' or p_metrics = '{}' then
    raise exception 'Data o misure mancanti o non valide';
  end if;
  for item in select * from jsonb_each(p_metrics) loop
    if item.key not in ('nightMinutes','sleepMinutes','restingBpm','hrvMs','workouts')
       or jsonb_typeof(item.value) <> 'number' then raise exception 'Misura non valida'; end if;
    n := item.value::text::numeric;
    if n < 0 or n > 10000 or (item.key in ('nightMinutes','sleepMinutes') and n > 1500)
       or (item.key in ('nightMinutes','sleepMinutes','workouts') and n <> trunc(n))
       then raise exception 'Valore non valido'; end if;
  end loop;
  insert into pulz_private.health_days as d values (p_day, p_metrics)
    on conflict (day) do update set metrics = d.metrics || excluded.metrics;
end $$;

create function public.pulz_read() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform pulz_private.authorize('pulz_read');
  return (select coalesce(jsonb_agg(metrics || jsonb_build_object('date',day,'sources',jsonb_build_array('Comandi Rapidi')) order by day desc),'[]'::jsonb)
          from pulz_private.health_days);
end $$;
revoke all on function pulz_private.authorize(text), public.pulz_read(), public.pulz_write(date,jsonb) from public, anon, authenticated;
grant execute on function public.pulz_read(), public.pulz_write(date,jsonb) to anon;
