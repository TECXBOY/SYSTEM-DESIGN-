-- Run in the Supabase SQL Editor as the project database owner after applying
-- 202612110001_coordinator_assignment_scope.sql. All fixture data is rolled back.
begin;

create temp table coordinator_scope_test_ids (
  admin_id uuid,
  coordinator_a uuid not null default gen_random_uuid(),
  coordinator_b uuid not null default gen_random_uuid(),
  student_a uuid not null default gen_random_uuid(),
  student_b uuid not null default gen_random_uuid(),
  supervisor_a uuid not null default gen_random_uuid(),
  supervisor_b uuid not null default gen_random_uuid(),
  organization_id uuid not null default gen_random_uuid(),
  supervisor_record_a uuid not null default gen_random_uuid(),
  supervisor_record_b uuid not null default gen_random_uuid(),
  placement_a uuid not null default gen_random_uuid(),
  placement_b uuid not null default gen_random_uuid(),
  application_a uuid not null default gen_random_uuid(),
  application_b uuid not null default gen_random_uuid()
);
insert into coordinator_scope_test_ids (admin_id)
select id
from public.profiles
where role = 'admin'
  and is_active
order by created_at
limit 1;
grant select on coordinator_scope_test_ids to authenticated;

do $$
begin
  if not exists (select 1 from coordinator_scope_test_ids where admin_id is not null) then
    raise exception 'An active admin profile is required to run this authorization test.';
  end if;
end;
$$;

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
select account.id,
  'authenticated',
  'authenticated',
  account.id::text || '@example.invalid',
  '',
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('full_name', account.display_name),
  now(),
  now()
from coordinator_scope_test_ids as ids
cross join lateral (
  values
    (ids.coordinator_a, 'Scope Test Coordinator A'),
    (ids.coordinator_b, 'Scope Test Coordinator B'),
    (ids.student_a, 'Scope Test Student A'),
    (ids.student_b, 'Scope Test Student B'),
    (ids.supervisor_a, 'Scope Test Supervisor A'),
    (ids.supervisor_b, 'Scope Test Supervisor B')
) as account(id, display_name);

select set_config('request.jwt.claim.sub', admin_id::text, true)
from coordinator_scope_test_ids;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object(
    'sub', admin_id::text,
    'role', 'authenticated',
    'email', profile.email
  )::text,
  true
)
from coordinator_scope_test_ids as ids
join public.profiles as profile on profile.id = ids.admin_id;
set local role authenticated;

update public.profiles
set role = case
  when id in (select coordinator_a from coordinator_scope_test_ids)
    or id in (select coordinator_b from coordinator_scope_test_ids) then 'coordinator'::public.profile_role
  when id in (select supervisor_a from coordinator_scope_test_ids)
    or id in (select supervisor_b from coordinator_scope_test_ids) then 'supervisor'::public.profile_role
  else 'student'::public.profile_role
end
where id in (
  select coordinator_a from coordinator_scope_test_ids
  union all select coordinator_b from coordinator_scope_test_ids
  union all select student_a from coordinator_scope_test_ids
  union all select student_b from coordinator_scope_test_ids
  union all select supervisor_a from coordinator_scope_test_ids
  union all select supervisor_b from coordinator_scope_test_ids
);

insert into public.coordinator_assignments (coordinator_id, student_id)
select coordinator_a, student_a from coordinator_scope_test_ids
union all
select coordinator_b, student_b from coordinator_scope_test_ids;

reset role;

insert into public.organizations (id, name, sector, district, is_active)
select organization_id, 'Security Scope Test Host', 'ICT', 'Western Area', true
from coordinator_scope_test_ids;

insert into public.supervisors (id, organization_id, name, phone, email, is_active)
select ids.supervisor_record_a, ids.organization_id, 'Scope Test Supervisor A',
  '+232 76 111 111', supervisor_a_profile.email, true
from coordinator_scope_test_ids as ids
join public.profiles as supervisor_a_profile on supervisor_a_profile.id = ids.supervisor_a
union all
select ids.supervisor_record_b, ids.organization_id, 'Scope Test Supervisor B',
  '+232 76 222 222', supervisor_b_profile.email, true
from coordinator_scope_test_ids as ids
join public.profiles as supervisor_b_profile on supervisor_b_profile.id = ids.supervisor_b;

insert into public.placements (
  id, student_id, organization_id, supervisor_id, job_title, department,
  what_i_do, district, street_area, start_date, expected_end_date, status,
  gps_lat, gps_lng
)
select placement_a, student_a, organization_id, supervisor_record_a,
  'Scope Test Role A', 'Testing', 'Test scope A', 'Western Area',
  'Test Road A', current_date - 1, current_date + 30,
  'approved'::public.placement_status, 8.4840, -13.2340
from coordinator_scope_test_ids
union all
select placement_b, student_b, organization_id, supervisor_record_b,
  'Scope Test Role B', 'Testing', 'Test scope B', 'Western Area',
  'Test Road B', current_date - 1, current_date + 30,
  'approved'::public.placement_status, 8.4850, -13.2350
from coordinator_scope_test_ids;

insert into public.placement_feedback (placement_id, author_id, comment)
select placement_a, coordinator_a, 'Scope test feedback A'
from coordinator_scope_test_ids
union all
select placement_b, coordinator_b, 'Scope test feedback B'
from coordinator_scope_test_ids;

select set_config('request.jwt.claim.sub', student_a::text, true)
from coordinator_scope_test_ids;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', student_a::text, 'role', 'authenticated',
    'email', student_profile.email)::text,
  true
)
from coordinator_scope_test_ids as ids
join public.profiles as student_profile on student_profile.id = ids.student_a;
set local role authenticated;
insert into public.internship_applications (
  id, student_id, preferred_sector, preferred_district, motivation, status
)
select application_a, student_a, 'ICT', 'Western Area',
  'Scope test application A', 'draft'
from coordinator_scope_test_ids;
update public.internship_applications
set status = 'submitted'
where id = (select application_a from coordinator_scope_test_ids);
reset role;

select set_config('request.jwt.claim.sub', student_b::text, true)
from coordinator_scope_test_ids;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', student_b::text, 'role', 'authenticated',
    'email', student_profile.email)::text,
  true
)
from coordinator_scope_test_ids as ids
join public.profiles as student_profile on student_profile.id = ids.student_b;
set local role authenticated;
insert into public.internship_applications (
  id, student_id, preferred_sector, preferred_district, motivation, status
)
select application_b, student_b, 'ICT', 'Western Area',
  'Scope test application B', 'draft'
from coordinator_scope_test_ids;
update public.internship_applications
set status = 'submitted'
where id = (select application_b from coordinator_scope_test_ids);
reset role;

select set_config('request.jwt.claim.sub', admin_id::text, true)
from coordinator_scope_test_ids;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', admin_id::text, 'role', 'authenticated',
    'email', profile.email)::text,
  true
)
from coordinator_scope_test_ids as ids
join public.profiles as profile on profile.id = ids.admin_id;
set local role authenticated;
update public.internship_applications
set status = 'under_review'
where id in (
  select application_a from coordinator_scope_test_ids
  union all select application_b from coordinator_scope_test_ids
);
update public.internship_applications
set status = 'shortlisted'
where id in (
  select application_a from coordinator_scope_test_ids
  union all select application_b from coordinator_scope_test_ids
);
reset role;

insert into public.workplace_visits (placement_id, visitor_id, visit_date, notes)
select placement_a, coordinator_a, current_date, 'Scope test visit A'
from coordinator_scope_test_ids
union all
select placement_b, coordinator_b, current_date, 'Scope test visit B'
from coordinator_scope_test_ids;

insert into public.assessments (placement_id, assessor_id, type, comments)
select placement_a, coordinator_a, 'scope-test', 'Scope test assessment A'
from coordinator_scope_test_ids
union all
select placement_b, coordinator_b, 'scope-test', 'Scope test assessment B'
from coordinator_scope_test_ids;

insert into public.reports (placement_id, type, title, body)
select placement_a, 'weekly'::public.report_type, 'Scope Test Report A', 'Test report A'
from coordinator_scope_test_ids
union all
select placement_b, 'weekly'::public.report_type, 'Scope Test Report B', 'Test report B'
from coordinator_scope_test_ids;

insert into public.change_requests (placement_id, requested_by, reason)
select placement_a, student_a, 'Scope test change A'
from coordinator_scope_test_ids
union all
select placement_b, student_b, 'Scope test change B'
from coordinator_scope_test_ids;

insert into public.location_consent (student_id, consent_given)
select student_a, true from coordinator_scope_test_ids
union all
select student_b, true from coordinator_scope_test_ids;

insert into public.location_pings (
  student_id, placement_id, latitude, longitude, accuracy_m, recorded_at
)
select student_a, placement_a, 8.4840, -13.2340, 12, now()
from coordinator_scope_test_ids
union all
select student_b, placement_b, 8.4850, -13.2350, 12, now()
from coordinator_scope_test_ids;

insert into public.checkins (
  student_id, placement_id, latitude, longitude, distance_m, status
)
select student_a, placement_a, 8.4840, -13.2340, 10, 'verified'
from coordinator_scope_test_ids
union all
select student_b, placement_b, 8.4850, -13.2350, 10, 'verified'
from coordinator_scope_test_ids;

insert into public.audit_logs (actor_id, action, table_name, record_id)
select coordinator_a, 'scope_test_seed', 'security_scope_test', student_a
from coordinator_scope_test_ids
union all
select coordinator_b, 'scope_test_seed', 'security_scope_test', student_b
from coordinator_scope_test_ids;

select set_config('request.jwt.claim.sub', coordinator_a::text, true)
from coordinator_scope_test_ids;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', coordinator_a::text, 'role', 'authenticated',
    'email', profile.email)::text,
  true
)
from coordinator_scope_test_ids as ids
join public.profiles as profile on profile.id = ids.coordinator_a;
set local role authenticated;

do $$
declare
  ids coordinator_scope_test_ids%rowtype;
  actual bigint;
  other_count bigint;
  denied boolean;
  converted_placement_id uuid;
begin
  select * into ids from coordinator_scope_test_ids;

  select count(*) into actual from public.profiles where id = ids.student_a;
  select count(*) into other_count from public.profiles where id = ids.student_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator profile scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.internship_applications where id = ids.application_a;
  select count(*) into other_count from public.internship_applications where id = ids.application_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator application scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual
  from public.application_status_history as history
  where history.application_id = ids.application_a;
  select count(*) into other_count
  from public.application_status_history as history
  where history.application_id = ids.application_b;
  if actual <> 4 or other_count <> 0 then
    raise exception 'Coordinator application-history scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.coordinator_assignments
  where coordinator_id = ids.coordinator_a and student_id = ids.student_a;
  select count(*) into other_count from public.coordinator_assignments
  where coordinator_id = ids.coordinator_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator assignment visibility failed: own %, other coordinator %', actual, other_count;
  end if;

  select count(*) into actual from public.placements where id = ids.placement_a;
  select count(*) into other_count from public.placements where id = ids.placement_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator placement scope failed: own %, unassigned %', actual, other_count;
  end if;

  update public.placements
  set department = 'Unauthorized coordinator update'
  where id = ids.placement_b;
  get diagnostics actual = row_count;
  if actual <> 0 then raise exception 'Coordinator updated an unassigned placement.'; end if;

  update public.internship_applications
  set status = 'under_review'
  where id = ids.application_b;
  get diagnostics actual = row_count;
  if actual <> 0 then raise exception 'Coordinator updated an unassigned application.'; end if;

  select count(*) into actual from public.workplace_visits where placement_id = ids.placement_a;
  select count(*) into other_count from public.workplace_visits where placement_id = ids.placement_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator visit scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.assessments where placement_id = ids.placement_a;
  select count(*) into other_count from public.assessments where placement_id = ids.placement_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator assessment scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.placement_feedback where placement_id = ids.placement_a;
  select count(*) into other_count from public.placement_feedback where placement_id = ids.placement_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator feedback scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.reports where placement_id = ids.placement_a;
  select count(*) into other_count from public.reports where placement_id = ids.placement_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator report scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.change_requests where placement_id = ids.placement_a;
  select count(*) into other_count from public.change_requests where placement_id = ids.placement_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator change-request scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.location_consent where student_id = ids.student_a;
  select count(*) into other_count from public.location_consent where student_id = ids.student_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator consent scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.location_pings where student_id = ids.student_a;
  select count(*) into other_count from public.location_pings where student_id = ids.student_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator ping scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.checkins where student_id = ids.student_a;
  select count(*) into other_count from public.checkins where student_id = ids.student_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Coordinator check-in scope failed: own %, unassigned %', actual, other_count;
  end if;

  select count(*) into actual from public.audit_logs
  where table_name = 'security_scope_test';
  if actual <> 0 then raise exception 'Coordinator must not read audit logs.'; end if;

  denied := false;
  begin
    insert into public.audit_logs (actor_id, action, table_name, record_id)
    values (ids.coordinator_a, 'scope_test_forged_insert', 'security_scope_test', ids.student_a);
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then raise exception 'Coordinator inserted an untrusted audit row.'; end if;

  denied := false;
  begin
    insert into public.coordinator_assignments (coordinator_id, student_id)
    values (ids.coordinator_a, ids.student_b);
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then raise exception 'Coordinator changed the assignment table.'; end if;

  denied := false;
  begin
    update public.profiles set role = 'admin'
    where id = ids.coordinator_a;
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then raise exception 'Coordinator changed their own role.'; end if;

  denied := false;
  begin
    perform public.convert_application_to_placement(
      ids.application_b, ids.organization_id, ids.supervisor_record_b,
      'Unauthorized role', 'Testing', 'Must be rejected', 'Western Area',
      'Test Road B', current_date, current_date + 30, null
    );
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then raise exception 'Coordinator converted an unassigned student application.'; end if;

  converted_placement_id := public.convert_application_to_placement(
    ids.application_a, ids.organization_id, ids.supervisor_record_a,
    'Authorized role', 'Testing', 'Assigned student conversion', 'Western Area',
    'Test Road A', current_date, current_date + 30, null
  );
  if not exists (
    select 1 from public.placements
    where id = converted_placement_id and student_id = ids.student_a
  ) or not exists (
    select 1 from public.internship_applications
    where id = ids.application_a
      and status = 'placed'
      and placement_id = converted_placement_id
  ) then
    raise exception 'Coordinator could not convert the assigned student application.';
  end if;

  update public.placements set department = 'Authorized coordinator update'
  where id = ids.placement_a;
  get diagnostics actual = row_count;
  if actual <> 1 then raise exception 'Coordinator could not update the assigned placement.'; end if;

  raise notice 'Coordinator A assignment-scope checks passed.';
end;
$$;

reset role;
select set_config('request.jwt.claim.sub', supervisor_a::text, true)
from coordinator_scope_test_ids;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', supervisor_a::text, 'role', 'authenticated',
    'email', profile.email)::text,
  true
)
from coordinator_scope_test_ids as ids
join public.profiles as profile on profile.id = ids.supervisor_a;
set local role authenticated;
do $$
declare
  ids coordinator_scope_test_ids%rowtype;
  actual bigint;
  other_count bigint;
begin
  select * into ids from coordinator_scope_test_ids;
  select count(*) into actual from public.placements where student_id = ids.student_a;
  select count(*) into other_count from public.placements where student_id = ids.student_b;
  if actual <> 2 or other_count <> 0 then
    raise exception 'Supervisor placement scope failed: assigned %, other %', actual, other_count;
  end if;
  select count(*) into actual from public.profiles where id = ids.student_a;
  select count(*) into other_count from public.profiles where id = ids.student_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Supervisor profile scope failed: assigned %, other %', actual, other_count;
  end if;
  select count(*) into actual from public.placement_feedback where placement_id = ids.placement_a;
  select count(*) into other_count from public.placement_feedback where placement_id = ids.placement_b;
  if actual <> 1 or other_count <> 0 then
    raise exception 'Supervisor feedback scope failed: assigned %, other %', actual, other_count;
  end if;
  raise notice 'Supervisor assigned-placement checks passed.';
end;
$$;

reset role;
select set_config('request.jwt.claim.sub', admin_id::text, true)
from coordinator_scope_test_ids;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', admin_id::text, 'role', 'authenticated',
    'email', profile.email)::text,
  true
)
from coordinator_scope_test_ids as ids
join public.profiles as profile on profile.id = ids.admin_id;
set local role authenticated;
do $$
declare
  ids coordinator_scope_test_ids%rowtype;
  actual bigint;
begin
  select * into ids from coordinator_scope_test_ids;

  select count(*) into actual from public.profiles
  where id in (ids.student_a, ids.student_b);
  if actual <> 2 then raise exception 'Admin profile visibility failed: %', actual; end if;
  select count(*) into actual from public.internship_applications
  where student_id in (ids.student_a, ids.student_b);
  if actual <> 2 then raise exception 'Admin application visibility failed: %', actual; end if;
  select count(*) into actual from public.application_status_history
  where application_id in (ids.application_a, ids.application_b);
  if actual <> 9 then raise exception 'Admin application-history visibility failed: %', actual; end if;
  select count(*) into actual from public.placements
  where student_id in (ids.student_a, ids.student_b);
  if actual <> 3 then raise exception 'Admin placement visibility failed: %', actual; end if;
  select count(*) into actual from public.workplace_visits as visit
  join public.placements as placement on placement.id = visit.placement_id
  where placement.student_id in (ids.student_a, ids.student_b);
  if actual <> 2 then raise exception 'Admin visit visibility failed: %', actual; end if;
  select count(*) into actual from public.assessments as assessment
  join public.placements as placement on placement.id = assessment.placement_id
  where placement.student_id in (ids.student_a, ids.student_b);
  if actual <> 2 then raise exception 'Admin assessment visibility failed: %', actual; end if;
  select count(*) into actual from public.placement_feedback
  where placement_id in (ids.placement_a, ids.placement_b);
  if actual <> 2 then raise exception 'Admin feedback visibility failed: %', actual; end if;
  select count(*) into actual from public.reports as report
  join public.placements as placement on placement.id = report.placement_id
  where placement.student_id in (ids.student_a, ids.student_b);
  if actual <> 2 then raise exception 'Admin report visibility failed: %', actual; end if;
  select count(*) into actual from public.change_requests as change_request
  join public.placements as placement on placement.id = change_request.placement_id
  where placement.student_id in (ids.student_a, ids.student_b);
  if actual <> 2 then raise exception 'Admin change-request visibility failed: %', actual; end if;
  select count(*) into actual from public.location_consent
  where student_id in (ids.student_a, ids.student_b);
  if actual <> 2 then raise exception 'Admin consent visibility failed: %', actual; end if;
  select count(*) into actual from public.location_pings
  where student_id in (ids.student_a, ids.student_b);
  if actual <> 2 then raise exception 'Admin ping visibility failed: %', actual; end if;
  select count(*) into actual from public.checkins
  where student_id in (ids.student_a, ids.student_b);
  if actual <> 2 then raise exception 'Admin check-in visibility failed: %', actual; end if;
  select count(*) into actual from public.audit_logs
  where table_name = 'security_scope_test';
  if actual < 2 then raise exception 'Admin audit visibility failed: %', actual; end if;
  select count(*) into actual from public.coordinator_assignments
  where (coordinator_id, student_id) in (
    (ids.coordinator_a, ids.student_a),
    (ids.coordinator_b, ids.student_b)
  );
  if actual <> 2 then raise exception 'Admin assignment visibility failed: %', actual; end if;

  update public.profiles set is_active = false where id = ids.coordinator_b;
  update public.profiles set role = 'coordinator' where id = ids.student_b;
  update public.profiles set role = 'student' where id = ids.student_b;
  insert into public.coordinator_assignments (coordinator_id, student_id)
  values (ids.coordinator_a, ids.student_b);
  delete from public.coordinator_assignments
  where coordinator_id = ids.coordinator_a and student_id = ids.student_b;

  raise notice 'Admin visibility and privilege-management checks passed.';
end;
$$;

reset role;
select set_config('request.jwt.claim.sub', coordinator_b::text, true)
from coordinator_scope_test_ids;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', coordinator_b::text, 'role', 'authenticated',
    'email', profile.email)::text,
  true
)
from coordinator_scope_test_ids as ids
join public.profiles as profile on profile.id = ids.coordinator_b;
set local role authenticated;
do $$
declare
  ids coordinator_scope_test_ids%rowtype;
  actual bigint;
begin
  select * into ids from coordinator_scope_test_ids;
  if public.current_role() is not null or public.is_admin() then
    raise exception 'An inactive coordinator retained an active database role.';
  end if;
  select count(*) into actual from public.placements
  where id = ids.placement_b;
  if actual <> 0 then raise exception 'An inactive coordinator retained placement access.'; end if;
  raise notice 'Inactive-profile database access checks passed.';
end;
$$;

reset role;
select set_config('request.jwt.claim.sub', admin_id::text, true)
from coordinator_scope_test_ids;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config(
  'request.jwt.claims',
  jsonb_build_object('sub', admin_id::text, 'role', 'authenticated',
    'email', profile.email)::text,
  true
)
from coordinator_scope_test_ids as ids
join public.profiles as profile on profile.id = ids.admin_id;
set local role authenticated;
update public.profiles
set is_active = true
where id = (select coordinator_b from coordinator_scope_test_ids);

rollback;
