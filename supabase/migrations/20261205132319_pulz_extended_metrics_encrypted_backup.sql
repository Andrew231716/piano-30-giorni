create or replace function public.pulz_write(p_day date,p_metrics jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare item record; n numeric;
begin
  perform pulz_private.authorize('pulz_write');
  if p_day is null or p_day < current_date - 366 or p_day > current_date + 1
     or p_metrics is null or jsonb_typeof(p_metrics) <> 'object' or p_metrics = '{}' then
    raise exception 'Data o misure mancanti o non valide';
  end if;
  for item in select * from jsonb_each(p_metrics) loop
    if item.key not in ('nightMinutes','sleepMinutes','restingBpm','hrvMs','workouts','remMinutes','coreMinutes','deepMinutes','respiratoryRate','oxygenPercent','vo2Max','wristTemperatureC','exerciseMinutes','workoutMinutes','steps','activeKcal')
       or jsonb_typeof(item.value) <> 'number' then raise exception 'Misura non valida'; end if;
    n := item.value::text::numeric;
    if n < 0 or n > 200000
      or (item.key in ('nightMinutes','sleepMinutes','remMinutes','coreMinutes','deepMinutes','exerciseMinutes','workoutMinutes') and (n > 1500 or n <> trunc(n)))
      or (item.key in ('steps','workouts') and n <> trunc(n))
      or (item.key in ('restingBpm','hrvMs','workouts','activeKcal') and n > 10000)
      or (item.key in ('oxygenPercent','wristTemperatureC','respiratoryRate','vo2Max') and n > 100)
      then raise exception 'Valore non valido'; end if;
  end loop;
  insert into pulz_private.health_days as d values (p_day,p_metrics)
    on conflict (day) do update set metrics=d.metrics || excluded.metrics;
end $$;
revoke all on function public.pulz_write(date,jsonb) from public, anon, authenticated;
grant execute on function public.pulz_write(date,jsonb) to anon;

create table pulz_private.encrypted_backup (
  singleton boolean primary key default true check(singleton),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
alter table pulz_private.encrypted_backup enable row level security;
revoke all on pulz_private.encrypted_backup from public, anon, authenticated;
create function public.pulz_backup_put(p_payload jsonb,p_expected_version text default null) returns text
language plpgsql security definer set search_path='' as $$
declare saved_version text;
begin
  perform pulz_private.authorize('pulz_write');
  if p_payload is null or jsonb_typeof(p_payload)<>'object'
    or p_payload->>'v' is distinct from '1'
    or p_payload->>'salt' is null or p_payload->>'iv' is null or p_payload->>'ciphertext' is null
    or length(p_payload->>'salt')<>24 or length(p_payload->>'iv')<>16
    or length(p_payload->>'ciphertext')<24 or length(p_payload::text)>4000000
    or p_payload->>'salt' !~ '^[A-Za-z0-9+/=]+$'
    or p_payload->>'iv' !~ '^[A-Za-z0-9+/=]+$'
    or p_payload->>'ciphertext' !~ '^[A-Za-z0-9+/=]+$'
    then raise exception 'Backup cifrato non valido o troppo grande'; end if;
  perform pg_advisory_xact_lock(116341776);
  select updated_at::text into saved_version from pulz_private.encrypted_backup where singleton;
  if saved_version is distinct from p_expected_version then raise exception 'Versione cloud cambiata'; end if;
  insert into pulz_private.encrypted_backup(singleton,payload,updated_at) values(true,p_payload,clock_timestamp())
    on conflict(singleton) do update set payload=excluded.payload,updated_at=excluded.updated_at
    returning updated_at::text into saved_version;
  return saved_version;
end $$;
create function public.pulz_backup_get() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  perform pulz_private.authorize('pulz_read');
  return (select jsonb_build_object('payload',payload,'version',updated_at::text) from pulz_private.encrypted_backup where singleton);
end $$;
revoke all on function public.pulz_backup_put(jsonb,text), public.pulz_backup_get() from public, anon, authenticated;
grant execute on function public.pulz_backup_put(jsonb,text), public.pulz_backup_get() to anon;
