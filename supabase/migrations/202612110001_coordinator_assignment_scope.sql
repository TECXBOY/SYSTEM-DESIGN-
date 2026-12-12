begin;

create or replace function public.current_role()
returns public.profile_role
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select profile.role
  from public.profiles as profile
  where profile.id = auth.uid()
    and profile.is_active
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select exists (
    select 1
    from public.profiles as profile
    where profile.id = auth.uid()
      and profile.role = 'admin'
      and profile.is_active
  )
$$;

create or replace function public.is_assigned_coordinator(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select public.current_role() = 'coordinator'
    and exists (
      select 1
      from public.coordinator_assignments as assignment
      where assignment.coordinator_id = auth.uid()
        and assignment.student_id = p_student_id
    )
$$;

create or replace function public.is_assigned_supervisor_to_student(p_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select public.current_role() = 'supervisor'
    and exists (
      select 1
      from public.placements as placement
      join public.supervisors as supervisor
        on supervisor.id = placement.supervisor_id
      where placement.student_id = p_student_id
        and lower(supervisor.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
$$;

create or replace function public.is_assigned_supervisor_to_placement(p_placement_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
  select public.current_role() = 'supervisor'
    and exists (
      select 1
      from public.placements as placement
      join public.supervisors as supervisor
        on supervisor.id = placement.supervisor_id
      where placement.id = p_placement_id
        and lower(supervisor.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
$$;

create or replace function public.prevent_profile_privilege_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if old.id is distinct from new.id then
    raise exception 'Profile identity cannot be changed'
      using errcode = '42501';
  end if;

  if (old.role is distinct from new.role
      or old.is_active is distinct from new.is_active)
     and not public.is_admin() then
    raise exception 'Only administrators may change profile roles or activation'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_profile_role_change on public.profiles;
drop trigger if exists prevent_profile_privilege_change on public.profiles;
create trigger prevent_profile_privilege_change
before update of id, role, is_active on public.profiles
for each row execute function public.prevent_profile_privilege_change();

create or replace function public.prevent_placement_owner_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if old.id is distinct from new.id then
    raise exception 'Placement identity cannot be changed'
      using errcode = '42501';
  end if;

  if old.student_id is distinct from new.student_id
     and not public.is_admin() then
    raise exception 'Only administrators may change placement ownership'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_placement_owner_change on public.placements;
create trigger prevent_placement_owner_change
before update of id, student_id on public.placements
for each row execute function public.prevent_placement_owner_change();

drop policy if exists profiles_self on public.profiles;
drop policy if exists profiles_update_self on public.profiles;
drop policy if exists profiles_staff_insert on public.profiles;
create policy profiles_scoped_read on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
    or public.is_assigned_coordinator(id)
    or public.is_assigned_supervisor_to_student(id)
  );
create policy profiles_self_update on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());
create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy profiles_admin_insert on public.profiles
  for insert to authenticated
  with check (public.is_admin());

revoke update on table public.profiles from public, anon, authenticated;
grant update (
  email,
  full_name,
  role,
  student_number,
  programme,
  faculty,
  year,
  semester,
  phone,
  is_active,
  profile_picture_url
) on table public.profiles to authenticated;
grant select, insert on table public.profiles to authenticated;

drop policy if exists supervisors_staff on public.supervisors;
drop policy if exists supervisors_visible on public.supervisors;
drop policy if exists supervisors_manage on public.supervisors;
create policy supervisors_visible on public.supervisors
  for select to authenticated
  using (
    public.current_role() in ('admin', 'coordinator')
    or (
      public.current_role() = 'supervisor'
      and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );
create policy supervisors_admin_manage on public.supervisors
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy supervisors_coordinator_manage on public.supervisors
  for all to authenticated
  using (public.current_role() = 'coordinator')
  with check (public.current_role() = 'coordinator');

drop policy if exists applications_student on public.internship_applications;
drop policy if exists applications_staff on public.internship_applications;
drop policy if exists applications_student_read on public.internship_applications;
drop policy if exists applications_student_insert on public.internship_applications;
drop policy if exists applications_student_update on public.internship_applications;
drop policy if exists applications_staff_read on public.internship_applications;
drop policy if exists applications_staff_update on public.internship_applications;
create policy applications_student_read on public.internship_applications
  for select to authenticated
  using (student_id = auth.uid() and public.current_role() = 'student');
create policy applications_student_insert on public.internship_applications
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and public.current_role() = 'student'
    and status = 'draft'
  );
create policy applications_student_update on public.internship_applications
  for update to authenticated
  using (
    student_id = auth.uid()
    and public.current_role() = 'student'
    and status in ('draft', 'submitted', 'under_review', 'shortlisted')
  )
  with check (student_id = auth.uid() and public.current_role() = 'student');
create policy applications_admin_all on public.internship_applications
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy applications_coordinator_read on public.internship_applications
  for select to authenticated
  using (public.is_assigned_coordinator(student_id) and status <> 'draft');
create policy applications_coordinator_update on public.internship_applications
  for update to authenticated
  using (public.is_assigned_coordinator(student_id) and status <> 'draft')
  with check (public.is_assigned_coordinator(student_id) and status <> 'draft');

drop policy if exists application_history_student_read on public.application_status_history;
drop policy if exists application_history_staff_read on public.application_status_history;
create policy application_history_student_read on public.application_status_history
  for select to authenticated
  using (
    exists (
      select 1 from public.internship_applications as application
      where application.id = application_id
        and application.student_id = auth.uid()
    )
  );
create policy application_history_admin_read on public.application_status_history
  for select to authenticated
  using (public.is_admin());
create policy application_history_coordinator_read on public.application_status_history
  for select to authenticated
  using (
    exists (
      select 1 from public.internship_applications as application
      where application.id = application_id
        and public.is_assigned_coordinator(application.student_id)
        and application.status <> 'draft'
    )
  );

drop policy if exists placements_student on public.placements;
drop policy if exists placements_student_insert on public.placements;
drop policy if exists placements_student_update on public.placements;
drop policy if exists placements_staff on public.placements;
drop policy if exists placements_supervisor on public.placements;
create policy placements_student_read on public.placements
  for select to authenticated
  using (student_id = auth.uid() and public.current_role() = 'student');
create policy placements_student_insert on public.placements
  for insert to authenticated
  with check (student_id = auth.uid() and public.current_role() = 'student');
create policy placements_student_update on public.placements
  for update to authenticated
  using (
    student_id = auth.uid()
    and public.current_role() = 'student'
    and status in ('draft', 'returned')
  )
  with check (
    student_id = auth.uid()
    and public.current_role() = 'student'
    and status in ('draft', 'returned', 'submitted')
  );
create policy placements_admin_all on public.placements
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy placements_coordinator_all on public.placements
  for all to authenticated
  using (public.is_assigned_coordinator(student_id))
  with check (public.is_assigned_coordinator(student_id));
create policy placements_supervisor_read on public.placements
  for select to authenticated
  using (public.is_assigned_supervisor_to_placement(id));

drop policy if exists feedback_student on public.placement_feedback;
drop policy if exists feedback_staff on public.placement_feedback;
create policy feedback_student_read on public.placement_feedback
  for select to authenticated
  using (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and placement.student_id = auth.uid()
    )
  );
create policy feedback_admin_all on public.placement_feedback
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy feedback_coordinator_all on public.placement_feedback
  for all to authenticated
  using (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and public.is_assigned_coordinator(placement.student_id)
    )
  )
  with check (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and public.is_assigned_coordinator(placement.student_id)
    )
  );
create policy feedback_supervisor_read on public.placement_feedback
  for select to authenticated
  using (public.is_assigned_supervisor_to_placement(placement_id));

drop policy if exists visits_visible on public.workplace_visits;
drop policy if exists visits_staff_write on public.workplace_visits;
create policy visits_student_read on public.workplace_visits
  for select to authenticated
  using (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and placement.student_id = auth.uid()
    )
  );
create policy visits_admin_all on public.workplace_visits
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy visits_coordinator_all on public.workplace_visits
  for all to authenticated
  using (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and public.is_assigned_coordinator(placement.student_id)
    )
  )
  with check (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and public.is_assigned_coordinator(placement.student_id)
    )
  );
create policy visits_supervisor_all on public.workplace_visits
  for all to authenticated
  using (public.is_assigned_supervisor_to_placement(placement_id))
  with check (public.is_assigned_supervisor_to_placement(placement_id));

drop policy if exists assessments_visible on public.assessments;
drop policy if exists assessments_staff on public.assessments;
create policy assessments_student_read on public.assessments
  for select to authenticated
  using (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and placement.student_id = auth.uid()
    )
  );
create policy assessments_admin_all on public.assessments
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy assessments_coordinator_all on public.assessments
  for all to authenticated
  using (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and public.is_assigned_coordinator(placement.student_id)
    )
  )
  with check (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and public.is_assigned_coordinator(placement.student_id)
    )
  );
create policy assessments_supervisor_all on public.assessments
  for all to authenticated
  using (public.is_assigned_supervisor_to_placement(placement_id))
  with check (public.is_assigned_supervisor_to_placement(placement_id));

drop policy if exists reports_student on public.reports;
drop policy if exists reports_staff on public.reports;
create policy reports_student_all on public.reports
  for all to authenticated
  using (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and placement.student_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and placement.student_id = auth.uid()
    )
  );
create policy reports_admin_all on public.reports
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy reports_coordinator_read on public.reports
  for select to authenticated
  using (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and public.is_assigned_coordinator(placement.student_id)
    )
  );
create policy reports_supervisor_read on public.reports
  for select to authenticated
  using (public.is_assigned_supervisor_to_placement(placement_id));

drop policy if exists change_student on public.change_requests;
drop policy if exists change_staff on public.change_requests;
create policy change_student_all on public.change_requests
  for all to authenticated
  using (
    requested_by = auth.uid()
    and exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and placement.student_id = auth.uid()
    )
  )
  with check (
    requested_by = auth.uid()
    and exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and placement.student_id = auth.uid()
    )
  );
create policy change_admin_all on public.change_requests
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
create policy change_coordinator_all on public.change_requests
  for all to authenticated
  using (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and public.is_assigned_coordinator(placement.student_id)
    )
  )
  with check (
    exists (
      select 1 from public.placements as placement
      where placement.id = placement_id
        and public.is_assigned_coordinator(placement.student_id)
    )
  );

drop policy if exists coordinator_assignments_read on public.coordinator_assignments;
drop policy if exists coordinator_assignments_admin_manage on public.coordinator_assignments;
create policy coordinator_assignments_read on public.coordinator_assignments
  for select to authenticated
  using (
    public.is_admin()
    or (coordinator_id = auth.uid() and public.current_role() = 'coordinator')
  );
create policy coordinator_assignments_admin_manage on public.coordinator_assignments
  for all to authenticated
  using (public.is_admin())
  with check (
    public.is_admin()
    and exists (
      select 1 from public.profiles as coordinator
      where coordinator.id = coordinator_id and coordinator.role = 'coordinator'
    )
    and exists (
      select 1 from public.profiles as student
      where student.id = student_id and student.role = 'student'
    )
  );

drop policy if exists location_consent_read on public.location_consent;
drop policy if exists location_consent_student_manage on public.location_consent;
create policy location_consent_read on public.location_consent
  for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin()
    or public.is_assigned_coordinator(student_id)
  );
create policy location_consent_student_manage on public.location_consent
  for all to authenticated
  using (student_id = auth.uid() and public.current_role() = 'student')
  with check (student_id = auth.uid() and public.current_role() = 'student');

drop policy if exists location_pings_read on public.location_pings;
drop policy if exists location_pings_student_insert on public.location_pings;
create policy location_pings_read on public.location_pings
  for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin()
    or public.is_assigned_coordinator(student_id)
  );
create policy location_pings_student_insert on public.location_pings
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and public.current_role() = 'student'
    and accuracy_m <= 100
    and exists (
      select 1 from public.location_consent as consent
      where consent.student_id = auth.uid() and consent.consent_given
    )
    and exists (
      select 1 from public.placements as placement
      where placement.id = location_pings.placement_id
        and placement.student_id = auth.uid()
        and current_date between placement.start_date and placement.expected_end_date
    )
  );

drop policy if exists checkins_read on public.checkins;
drop policy if exists checkins_student_insert on public.checkins;
create policy checkins_read on public.checkins
  for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin()
    or public.is_assigned_coordinator(student_id)
  );
create policy checkins_student_insert on public.checkins
  for insert to authenticated
  with check (
    student_id = auth.uid()
    and public.current_role() = 'student'
    and exists (
      select 1 from public.placements as placement
      where placement.id = checkins.placement_id
        and placement.student_id = auth.uid()
        and current_date between placement.start_date and placement.expected_end_date
    )
  );

drop policy if exists audit_staff on public.audit_logs;
drop policy if exists audit_logs_insert_own on public.audit_logs;
create policy audit_logs_admin_read on public.audit_logs
  for select to authenticated
  using (public.is_admin());
revoke all on public.audit_logs from public, anon, authenticated;
grant select on public.audit_logs to authenticated;

create or replace function public.guard_application_transition()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  actor_role text := public.current_role()::text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft'
       or auth.uid() is null
       or new.student_id is distinct from auth.uid()
       or actor_role <> 'student' then
      raise exception 'Applications must be created as a student-owned draft'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if new.student_id is distinct from old.student_id then
    raise exception 'Application ownership cannot be changed'
      using errcode = '42501';
  end if;
  if new.id is distinct from old.id
     or new.created_at is distinct from old.created_at
     or new.updated_at is distinct from old.updated_at then
    raise exception 'Application identifiers and timestamps are managed by the system'
      using errcode = '42501';
  end if;

  if actor_role = 'coordinator'
     and not public.is_assigned_coordinator(old.student_id) then
    raise exception 'Coordinator is not assigned to this student'
      using errcode = '42501';
  end if;

  if new.placement_id is distinct from old.placement_id and not (
    actor_role in ('admin', 'coordinator')
    and old.placement_id is null
    and new.status = 'placed'
    and exists (
      select 1 from public.placements as placement
      where placement.id = new.placement_id
        and placement.student_id = old.student_id
    )
  ) then
    raise exception 'The application placement link is managed by placement conversion'
      using errcode = '42501';
  end if;

  if actor_role = 'student' then
    if new.organization_id is distinct from old.organization_id
       or new.review_reason is distinct from old.review_reason then
      raise exception 'Students cannot change review or placement decisions'
        using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if not (
        (old.status = 'draft' and new.status = 'submitted')
        or (old.status in ('submitted', 'under_review', 'shortlisted') and new.status = 'withdrawn')
      ) then
        raise exception 'Invalid student application status transition'
          using errcode = '42501';
      end if;
    end if;
    if old.status <> 'draft'
      and (
        new.preferred_sector is distinct from old.preferred_sector
        or new.preferred_district is distinct from old.preferred_district
        or new.preferred_organization_id is distinct from old.preferred_organization_id
        or new.motivation is distinct from old.motivation
        or new.cv_url is distinct from old.cv_url
        or new.review_reason is distinct from old.review_reason
      ) then
      raise exception 'Only draft applications can be edited'
        using errcode = '42501';
    end if;
  elsif actor_role in ('admin', 'coordinator') then
    if new.organization_id is distinct from old.organization_id
       or new.preferred_sector is distinct from old.preferred_sector
       or new.preferred_district is distinct from old.preferred_district
       or new.preferred_organization_id is distinct from old.preferred_organization_id
       or new.motivation is distinct from old.motivation
       or new.cv_url is distinct from old.cv_url then
      raise exception 'Reviewers cannot change student-submitted application details'
        using errcode = '42501';
    end if;
    if new.status is distinct from old.status and not (
      (old.status = 'submitted' and new.status = 'under_review')
      or (old.status = 'under_review' and new.status in ('shortlisted', 'rejected'))
      or (old.status = 'shortlisted' and new.status in ('placed', 'rejected'))
    ) then
      raise exception 'Invalid coordinator application status transition'
        using errcode = '42501';
    end if;
    if new.status = 'placed' and new.placement_id is null then
      raise exception 'A placement record is required before marking an application placed';
    end if;
    if new.status = 'rejected' and nullif(btrim(new.review_reason), '') is null then
      raise exception 'A reason is required to reject this application';
    end if;
  else
    raise exception 'This role cannot change applications'
      using errcode = '42501';
  end if;

  if new.status = 'submitted' and (
    nullif(btrim(new.preferred_sector), '') is null
    or nullif(btrim(new.preferred_district), '') is null
    or nullif(btrim(new.motivation), '') is null
  ) then
    raise exception 'Sector, district, and motivation are required before submission';
  end if;

  return new;
end;
$$;

create or replace function public.record_application_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.application_status_history(application_id, actor_id, new_status)
    values (new.id, auth.uid(), new.status);
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.application_status_history(application_id, actor_id, old_status, new_status, reason)
    values (new.id, auth.uid(), old.status, new.status, new.review_reason);

    insert into public.notifications(user_id, title, body, entity_type, entity_id)
    values (
      new.student_id,
      'Application status updated',
      'Your internship application is now ' || replace(new.status, '_', ' ') || '.',
      'internship_application',
      new.id
    );
  end if;

  if tg_op = 'UPDATE' and old.status is distinct from new.status and new.status = 'submitted' then
    insert into public.notifications(user_id, title, body, entity_type, entity_id)
    select profile.id, 'Application submitted', 'A student submitted an internship application for review.',
      'internship_application', new.id
    from public.profiles as profile
    where profile.is_active
      and (
        profile.role = 'admin'
        or (
          profile.role = 'coordinator'
          and exists (
            select 1 from public.coordinator_assignments as assignment
            where assignment.coordinator_id = profile.id
              and assignment.student_id = new.student_id
          )
        )
      );
  end if;

  return new;
end;
$$;

create or replace function public.convert_application_to_placement(
  p_application_id uuid,
  p_organization_id uuid,
  p_supervisor_id uuid,
  p_job_title text,
  p_department text,
  p_what_i_do text,
  p_district text,
  p_street_area text,
  p_start_date date,
  p_expected_end_date date,
  p_landmark text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  application public.internship_applications%rowtype;
  caller_role text := public.current_role()::text;
  new_placement_id uuid;
begin
  if caller_role not in ('admin', 'coordinator') then
    raise exception 'Only coordinators and admins can convert applications'
      using errcode = '42501';
  end if;

  select * into application
  from public.internship_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Application not found';
  end if;
  if caller_role = 'coordinator'
     and not public.is_assigned_coordinator(application.student_id) then
    raise exception 'Coordinator is not assigned to this student'
      using errcode = '42501';
  end if;
  if application.status = 'placed' and application.placement_id is not null then
    return application.placement_id;
  end if;
  if application.status <> 'shortlisted' then
    raise exception 'Only shortlisted applications can be converted';
  end if;
  if not exists (
    select 1 from public.organizations as organization
    where organization.id = p_organization_id and organization.is_active
  ) then
    raise exception 'Choose an active organisation';
  end if;
  if not exists (
    select 1 from public.supervisors as supervisor
    where supervisor.id = p_supervisor_id
      and supervisor.organization_id = p_organization_id
      and supervisor.is_active
  ) then
    raise exception 'Choose an active supervisor at the selected organization';
  end if;

  insert into public.placements(
    student_id, organization_id, supervisor_id, job_title, department, what_i_do,
    district, street_area, landmark, start_date, expected_end_date, status
  ) values (
    application.student_id, p_organization_id, p_supervisor_id,
    nullif(btrim(p_job_title), ''), nullif(btrim(p_department), ''),
    nullif(btrim(p_what_i_do), ''), nullif(btrim(p_district), ''),
    nullif(btrim(p_street_area), ''), p_landmark, p_start_date,
    p_expected_end_date, 'draft'
  )
  returning id into new_placement_id;

  update public.internship_applications
  set status = 'placed', placement_id = new_placement_id
  where id = p_application_id;

  return new_placement_id;
end;
$$;

do $$
declare
  function_signature regprocedure;
begin
  for function_signature in
    select proc.oid::regprocedure
    from pg_catalog.pg_proc as proc
    join pg_catalog.pg_namespace as routine_namespace
      on routine_namespace.oid = proc.pronamespace
    where routine_namespace.nspname = 'public'
      and proc.prosecdef
  loop
    execute format(
      'alter function %s set search_path = pg_catalog, public, auth',
      function_signature
    );
    execute format(
      'revoke all on function %s from public, anon, authenticated',
      function_signature
    );
  end loop;
end;
$$;

grant execute on function public.current_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_assigned_coordinator(uuid) to authenticated;
grant execute on function public.is_assigned_supervisor_to_student(uuid) to authenticated;
grant execute on function public.is_assigned_supervisor_to_placement(uuid) to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.convert_application_to_placement(
  uuid, uuid, uuid, text, text, text, text, text, date, date, text
) to authenticated;
grant execute on function public.delete_expired_location_pings() to service_role;
grant execute on function public.location_latest_for_students(uuid[]) to service_role;

commit;
