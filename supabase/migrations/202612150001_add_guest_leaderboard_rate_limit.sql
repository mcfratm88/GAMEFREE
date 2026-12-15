create schema if not exists leaderboard_private;

create table if not exists leaderboard_private.submission_events (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists submission_events_ip_created_idx
  on leaderboard_private.submission_events (ip_hash, created_at desc);

alter table leaderboard_private.submission_events enable row level security;

create or replace function leaderboard_private.allow_submission(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_count integer;
begin
  if p_ip_hash is null or length(p_ip_hash) < 32 then
    return false;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_ip_hash, 0));
  delete from leaderboard_private.submission_events
   where created_at < now() - interval '10 minutes';
  select count(*) into recent_count
    from leaderboard_private.submission_events
   where ip_hash = p_ip_hash
     and created_at >= now() - interval '1 minute';
  if recent_count >= 5 then
    return false;
  end if;
  insert into leaderboard_private.submission_events(ip_hash) values (p_ip_hash);
  return true;
end;
$$;

revoke all on schema leaderboard_private from public, anon, authenticated;
revoke all on all tables in schema leaderboard_private from public, anon, authenticated;
revoke all on function leaderboard_private.allow_submission(text) from public, anon, authenticated;
grant usage on schema leaderboard_private to service_role;
grant execute on function leaderboard_private.allow_submission(text) to service_role;
