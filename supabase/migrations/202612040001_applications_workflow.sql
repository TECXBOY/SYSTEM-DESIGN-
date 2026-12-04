alter table public.profiles
  add column if not exists is_active boolean not null default true;

alter table public.organizations
  add column if not exists is_active boolean not null default true;

alter table public.supervisors
  add column if not exists is_active boolean not null default true;

alter table public.internship_applications
  add column if not exists preferred_district text,
  add column if not exists preferred_organization_id uuid references public.organizations(id) on delete set null,
  add column if not exists cv_url text,
  add column if not exists review_reason text,
  add column if not exists placement_id uuid references public.placements(id) on delete set null;

alter table public.internship_applications
  alter column status drop default,
  alter column status type text using (
    case status::text
      when 'approved' then 'shortlisted'
      when 'returned' then 'under_review'
      else status::text
    end
  ),
  alter column status set default 'draft',
  add constraint internship_applications_status_chk
    check (status in ('draft', 'submitted', 'under_review', 'shortlisted', 'placed', 'rejected', 'withdrawn')),
  add constraint internship_applications_cv_url_chk
    check (cv_url is null or cv_url ~ '^https://');

alter table public.internship_applications
  drop constraint if exists internship_applications_status_check;

create table public.application_status_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.internship_applications(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  old_status text,
  new_status text not null,
  reason text,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

insert into public.application_status_history(application_id, new_status, reason)
select id, status, 'Status recorded during workflow migration'
from public.internship_applications;

create index application_status_history_application_created_idx
  on public.application_status_history(application_id, created_at desc);
create index notifications_user_created_idx
  on public.notifications(user_id, created_at desc);
create unique index internship_applications_placement_id_key
  on public.internship_applications(placement_id)
  where placement_id is not null;

alter table public.application_status_history enable row level security;
alter table public.notifications enable row level security;

drop policy if exists applications_student on public.internship_applications;
drop policy if exists applications_staff on public.internship_applications;
create policy applications_student_read on public.internship_applications
  for select using (student_id = auth.uid());
create policy applications_student_insert on public.internship_applications
  for insert with check (student_id = auth.uid() and status = 'draft');
create policy applications_student_update on public.internship_applications
  for update using (
    student_id = auth.uid()
    and status in ('draft', 'submitted', 'under_review', 'shortlisted')
  )
  with check (student_id = auth.uid());
create policy applications_staff_read on public.internship_applications
  for select using (
    public.current_role() in ('admin', 'coordinator')
    and status <> 'draft'
  );
create policy applications_staff_update on public.internship_applications
  for update using (
    public.current_role() in ('admin', 'coordinator')
    and status <> 'draft'
  )
  with check (
    public.current_role() in ('admin', 'coordinator')
    and status <> 'draft'
  );

create policy application_history_student_read on public.application_status_history
  for select using (
    exists (
      select 1 from public.internship_applications a
      where a.id = application_id and a.student_id = auth.uid()
    )
  );
create policy application_history_staff_read on public.application_status_history
  for select using (
    public.current_role() in ('admin', 'coordinator')
    and exists (
      select 1 from public.internship_applications a
      where a.id = application_id and a.status <> 'draft'
    )
  );
create policy notifications_read_own on public.notifications
  for select using (user_id = auth.uid());

grant select on public.application_status_history, public.notifications to authenticated;

create or replace function public.guard_application_transition()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role text := public.current_role()::text;
begin
  if tg_op = 'INSERT' then
    if new.status <> 'draft'
       or auth.uid() is null
       or new.student_id is distinct from auth.uid() then
      raise exception 'Applications must be created as a student-owned draft';
    end if;
    return new;
  end if;

  if new.student_id is distinct from old.student_id then
    raise exception 'Application ownership cannot be changed';
  end if;
  if new.id is distinct from old.id
     or new.created_at is distinct from old.created_at
     or new.updated_at is distinct from old.updated_at then
    raise exception 'Application identifiers and timestamps are managed by the system';
  end if;

  if new.placement_id is distinct from old.placement_id and not (
    actor_role in ('admin', 'coordinator')
    and old.placement_id is null
    and new.status = 'placed'
    and exists (
      select 1 from public.placements p
      where p.id = new.placement_id and p.student_id = old.student_id
    )
  ) then
    raise exception 'The application placement link is managed by placement conversion';
  end if;

  if actor_role = 'student' then
    if new.organization_id is distinct from old.organization_id
       or new.review_reason is distinct from old.review_reason then
      raise exception 'Students cannot change review or placement decisions';
    end if;
    if new.status is distinct from old.status then
      if not (
        (old.status = 'draft' and new.status = 'submitted')
        or (old.status in ('submitted', 'under_review', 'shortlisted') and new.status = 'withdrawn')
      ) then
        raise exception 'Invalid student application status transition';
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
      raise exception 'Only draft applications can be edited';
    end if;
  elsif actor_role in ('admin', 'coordinator') then
    if new.organization_id is distinct from old.organization_id
       or new.preferred_sector is distinct from old.preferred_sector
       or new.preferred_district is distinct from old.preferred_district
       or new.preferred_organization_id is distinct from old.preferred_organization_id
       or new.motivation is distinct from old.motivation
       or new.cv_url is distinct from old.cv_url then
      raise exception 'Reviewers cannot change student-submitted application details';
    end if;
    if new.status is distinct from old.status and not (
      (old.status = 'submitted' and new.status = 'under_review')
      or (old.status = 'under_review' and new.status in ('shortlisted', 'rejected'))
      or (old.status = 'shortlisted' and new.status in ('placed', 'rejected'))
    ) then
      raise exception 'Invalid coordinator application status transition';
    end if;
    if new.status = 'placed' and new.placement_id is null then
      raise exception 'A placement record is required before marking an application placed';
    end if;
    if new.status = 'rejected' and nullif(btrim(new.review_reason), '') is null then
      raise exception 'A reason is required to reject an application';
    end if;
  else
    raise exception 'This role cannot change applications';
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

create trigger guard_application_transition
before insert or update on public.internship_applications
for each row execute function public.guard_application_transition();

create or replace function public.record_application_event()
returns trigger
language plpgsql
security definer
set search_path = public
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
    select p.id, 'Application submitted', 'A student submitted an internship application for review.',
      'internship_application', new.id
    from public.profiles p
    where p.role in ('admin', 'coordinator') and p.is_active;
  end if;

  return new;
end;
$$;

create trigger record_application_event
after insert or update on public.internship_applications
for each row execute function public.record_application_event();

create trigger audit_internship_applications
after insert or update or delete on public.internship_applications
for each row execute function public.audit_row();

create or replace function public.mark_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.notifications
  set read_at = coalesce(read_at, now())
  where id = p_notification_id and user_id = auth.uid();
  if not found then
    raise exception 'Notification not found or not owned by the current user';
  end if;
end;
$$;

revoke all on function public.mark_notification_read(uuid) from public;
grant execute on function public.mark_notification_read(uuid) to authenticated;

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
set search_path = public
as $$
declare
  application public.internship_applications%rowtype;
  new_placement_id uuid;
begin
  if public.current_role() is null
     or public.current_role() not in ('admin', 'coordinator') then
    raise exception 'Only coordinators and admins can convert applications';
  end if;

  select * into application
  from public.internship_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Application not found';
  end if;
  if application.status = 'placed' and application.placement_id is not null then
    return application.placement_id;
  end if;
  if application.status <> 'shortlisted' then
    raise exception 'Only shortlisted applications can be converted';
  end if;
  if not exists (
    select 1 from public.organizations o
    where o.id = p_organization_id and o.is_active
  ) then
    raise exception 'Choose an active organisation';
  end if;
  if not exists (
    select 1 from public.supervisors s
    where s.id = p_supervisor_id
      and s.organization_id = p_organization_id
      and s.is_active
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

revoke all on function public.convert_application_to_placement(
  uuid, uuid, uuid, text, text, text, text, text, date, date, text
) from public;
grant execute on function public.convert_application_to_placement(
  uuid, uuid, uuid, text, text, text, text, text, date, date, text
) to authenticated;
