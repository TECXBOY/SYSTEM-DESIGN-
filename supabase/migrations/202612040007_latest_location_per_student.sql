-- Return one latest location ping per requested student for the trusted API.
create or replace function public.location_latest_for_students(p_student_ids uuid[])
returns table (
  id uuid,
  student_id uuid,
  placement_id uuid,
  latitude double precision,
  longitude double precision,
  accuracy_m double precision,
  recorded_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select distinct on (ping.student_id)
    ping.id,
    ping.student_id,
    ping.placement_id,
    ping.latitude,
    ping.longitude,
    ping.accuracy_m,
    ping.recorded_at,
    ping.created_at
  from public.location_pings as ping
  where ping.student_id = any(p_student_ids)
  order by ping.student_id, ping.recorded_at desc
$$;

revoke all on function public.location_latest_for_students(uuid[]) from public, anon, authenticated;
grant execute on function public.location_latest_for_students(uuid[]) to service_role;
