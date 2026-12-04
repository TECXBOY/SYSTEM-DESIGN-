-- Digital LEAP live location tracking.
-- Adds explicit student consent, coordinator assignments, location pings and
-- workplace check-ins. Raw location pings are retained for 30 days.

begin;

create table if not exists public.coordinator_assignments (
  coordinator_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (coordinator_id, student_id),
  constraint coordinator_assignments_not_self_chk
    check (coordinator_id <> student_id)
);

create index if not exists coordinator_assignments_student_idx
  on public.coordinator_assignments(student_id, coordinator_id);

create table if not exists public.location_consent (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  consent_given boolean not null default false,
  updated_at timestamptz not null default now()
);

create unique index if not exists placements_id_student_id_uidx
  on public.placements(id, student_id);

create table if not exists public.location_pings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  placement_id uuid not null references public.placements(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  accuracy_m double precision not null check (accuracy_m > 0 and accuracy_m <= 100),
  recorded_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint location_pings_student_placement_fk
    foreign key (placement_id, student_id)
    references public.placements(id, student_id)
);

create index if not exists location_pings_student_recorded_idx
  on public.location_pings(student_id, recorded_at desc);
create index if not exists location_pings_placement_recorded_idx
  on public.location_pings(placement_id, recorded_at desc);

create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  placement_id uuid not null references public.placements(id) on delete cascade,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  distance_m double precision not null check (distance_m >= 0),
  status text not null check (status in ('verified', 'outside_workplace_area')),
  photo_url text check (photo_url is null or photo_url ~ '^https://'),
  created_at timestamptz not null default now(),
  constraint checkins_student_placement_fk
    foreign key (placement_id, student_id)
    references public.placements(id, student_id)
);

create index if not exists checkins_student_created_idx
  on public.checkins(student_id, created_at desc);

alter table public.coordinator_assignments enable row level security;
alter table public.location_consent enable row level security;
alter table public.location_pings enable row level security;
alter table public.checkins enable row level security;

drop policy if exists coordinator_assignments_read on public.coordinator_assignments;
create policy coordinator_assignments_read
  on public.coordinator_assignments for select to authenticated
  using (
    coordinator_id = auth.uid()
    or public.current_role() = 'admin'
  );

drop policy if exists coordinator_assignments_admin_manage on public.coordinator_assignments;
create policy coordinator_assignments_admin_manage
  on public.coordinator_assignments for all to authenticated
  using (public.current_role() = 'admin')
  with check (
    public.current_role() = 'admin'
    and exists (
      select 1 from public.profiles coordinator
      where coordinator.id = coordinator_id and coordinator.role = 'coordinator'
    )
    and exists (
      select 1 from public.profiles student
      where student.id = student_id and student.role = 'student'
    )
  );

drop policy if exists location_consent_read on public.location_consent;
create policy location_consent_read
  on public.location_consent for select to authenticated
  using (
    student_id = auth.uid()
    or public.current_role() = 'admin'
    or (
      public.current_role() = 'coordinator'
      and exists (
        select 1 from public.coordinator_assignments assignment
        where assignment.coordinator_id = auth.uid()
          and assignment.student_id = location_consent.student_id
      )
    )
  );

drop policy if exists location_consent_student_manage on public.location_consent;
create policy location_consent_student_manage
  on public.location_consent for all to authenticated
  using (student_id = auth.uid() and public.current_role() = 'student')
  with check (student_id = auth.uid() and public.current_role() = 'student');

drop policy if exists location_pings_read on public.location_pings;
create policy location_pings_read
  on public.location_pings for select to authenticated
  using (
    student_id = auth.uid()
    or public.current_role() = 'admin'
    or (
      public.current_role() = 'coordinator'
      and exists (
        select 1 from public.coordinator_assignments assignment
        where assignment.coordinator_id = auth.uid()
          and assignment.student_id = location_pings.student_id
      )
    )
  );

drop policy if exists location_pings_student_insert on public.location_pings;
create policy location_pings_student_insert
  on public.location_pings for insert to authenticated
  with check (
    student_id = auth.uid()
    and public.current_role() = 'student'
    and accuracy_m <= 100
    and exists (
      select 1 from public.location_consent consent
      where consent.student_id = auth.uid() and consent.consent_given
    )
    and exists (
      select 1 from public.placements placement
      where placement.id = location_pings.placement_id
        and placement.student_id = auth.uid()
        and current_date between placement.start_date and placement.expected_end_date
    )
  );

drop policy if exists checkins_read on public.checkins;
create policy checkins_read
  on public.checkins for select to authenticated
  using (
    student_id = auth.uid()
    or public.current_role() = 'admin'
    or (
      public.current_role() = 'coordinator'
      and exists (
        select 1 from public.coordinator_assignments assignment
        where assignment.coordinator_id = auth.uid()
          and assignment.student_id = checkins.student_id
      )
    )
  );

drop policy if exists checkins_student_insert on public.checkins;
create policy checkins_student_insert
  on public.checkins for insert to authenticated
  with check (
    student_id = auth.uid()
    and public.current_role() = 'student'
    and exists (
      select 1 from public.placements placement
      where placement.id = checkins.placement_id
        and placement.student_id = auth.uid()
        and current_date between placement.start_date and placement.expected_end_date
    )
  );

grant select, insert on public.location_pings to authenticated;
grant select, insert on public.checkins to authenticated;
grant select, insert, update on public.location_consent to authenticated;
grant select on public.coordinator_assignments to authenticated;
grant insert, update, delete on public.coordinator_assignments to authenticated;

create or replace function public.delete_expired_location_pings()
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  deleted_count bigint;
begin
  delete from public.location_pings
  where recorded_at < now() - interval '30 days';

  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

revoke all on function public.delete_expired_location_pings() from public, anon, authenticated;
grant execute on function public.delete_expired_location_pings() to service_role;

-- Schedule daily cleanup when pg_cron is already enabled. The cleanup
-- function remains callable manually if pg_cron is unavailable.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'digital-leap-location-ping-retention';

    perform cron.schedule(
      'digital-leap-location-ping-retention',
      '17 3 * * *',
      'select public.delete_expired_location_pings()'
    );
  end if;
exception
  when undefined_table or undefined_function then
    raise notice 'pg_cron metadata not available; call delete_expired_location_pings() from a scheduled job.';
end;
$$;

commit;
