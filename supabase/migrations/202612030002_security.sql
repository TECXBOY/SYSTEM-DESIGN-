create or replace function public.current_role()
returns public.profile_role
language sql
stable
security definer
set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), 'student');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.prevent_role_self_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.role is distinct from new.role and auth.uid() = old.id
     and public.current_role() = 'student' then
    raise exception 'Users cannot change their own role';
  end;
  return new;
end;
$$;

drop trigger if exists prevent_profile_role_change on public.profiles;
create trigger prevent_profile_role_change
before update of role on public.profiles
for each row execute function public.prevent_role_self_change();

create or replace function public.updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles','organizations','supervisors','internship_applications','placements',
    'workplace_visits','assessments','reports','change_requests'
  ] loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format(
      'create trigger set_updated_at before update on public.%I
       for each row execute function public.updated_at()',
      table_name
    );
  end loop;
end;
$$;

create or replace function public.validate_placement_transition()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'update' and old.status is distinct from new.status then
    if not (
      (old.status = 'draft' and new.status = 'submitted') or
      (old.status = 'returned' and new.status = 'submitted') or
      (old.status = 'submitted' and new.status in ('approved','returned'))
    ) then
      raise exception 'Invalid placement status transition';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists placement_status_transition on public.placements;
create trigger placement_status_transition
before update of status on public.placements
for each row execute function public.validate_placement_transition();

create or replace function public.audit_row()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs(actor_id, action, table_name, record_id, old_data, new_data)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    coalesce(new.id, old.id),
    to_jsonb(old),
    to_jsonb(new)
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists audit_profiles on public.profiles;
create trigger audit_profiles after insert or update or delete on public.profiles
for each row execute function public.audit_row();
drop trigger if exists audit_placements on public.placements;
create trigger audit_placements after insert or update or delete on public.placements
for each row execute function public.audit_row();
drop trigger if exists audit_assessments on public.assessments;
create trigger audit_assessments after insert or update or delete on public.assessments
for each row execute function public.audit_row();
drop trigger if exists audit_change_requests on public.change_requests;
create trigger audit_change_requests after insert or update or delete on public.change_requests
for each row execute function public.audit_row();

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.supervisors enable row level security;
alter table public.internship_applications enable row level security;
alter table public.placements enable row level security;
alter table public.placement_feedback enable row level security;
alter table public.workplace_visits enable row level security;
alter table public.assessments enable row level security;
alter table public.reports enable row level security;
alter table public.change_requests enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_self on public.profiles for select using (id = auth.uid() or public.current_role() in ('admin','coordinator'));
create policy profiles_update_self on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_staff_insert on public.profiles for insert to authenticated with check (public.current_role() in ('admin','coordinator'));

create policy organizations_read on public.organizations for select using (auth.uid() is not null);
create policy organizations_staff_write on public.organizations for all using (public.current_role() in ('admin','coordinator')) with check (public.current_role() in ('admin','coordinator'));
create policy supervisors_staff on public.supervisors for all using (public.current_role() in ('admin','coordinator','supervisor')) with check (public.current_role() in ('admin','coordinator'));

create policy applications_student on public.internship_applications for all using (student_id = auth.uid()) with check (student_id = auth.uid());
create policy applications_staff on public.internship_applications for select using (public.current_role() in ('admin','coordinator'));

create policy placements_student on public.placements for select using (student_id = auth.uid());
create policy placements_student_insert on public.placements for insert with check (student_id = auth.uid());
create policy placements_student_update on public.placements for update using (student_id = auth.uid() and status in ('draft','returned')) with check (student_id = auth.uid() and status in ('draft','returned','submitted'));
create policy placements_staff on public.placements for all using (public.current_role() in ('admin','coordinator'));
create policy placements_supervisor on public.placements for select using (public.current_role() = 'supervisor' and supervisor_id in (select id from public.supervisors where email = (select email from auth.users where id = auth.uid())));

create policy feedback_student on public.placement_feedback for select using (placement_id in (select id from public.placements where student_id = auth.uid()));
create policy feedback_staff on public.placement_feedback for all using (public.current_role() in ('admin','coordinator')) with check (public.current_role() in ('admin','coordinator'));

create policy visits_visible on public.workplace_visits for select using (
  visitor_id = auth.uid()
  or public.current_role() in ('admin','coordinator')
  or placement_id in (select id from public.placements where student_id = auth.uid())
);
create policy visits_staff_write on public.workplace_visits for all using (public.current_role() in ('admin','coordinator','supervisor')) with check (public.current_role() in ('admin','coordinator','supervisor'));

create policy assessments_visible on public.assessments for select using (
  assessor_id = auth.uid()
  or public.current_role() in ('admin','coordinator')
  or placement_id in (select id from public.placements where student_id = auth.uid())
);
create policy assessments_staff on public.assessments for all using (public.current_role() in ('admin','coordinator','supervisor')) with check (public.current_role() in ('admin','coordinator','supervisor'));

create policy reports_student on public.reports for all using (placement_id in (select id from public.placements where student_id = auth.uid())) with check (placement_id in (select id from public.placements where student_id = auth.uid()));
create policy reports_staff on public.reports for select using (public.current_role() in ('admin','coordinator','supervisor'));

create policy change_student on public.change_requests for all using (requested_by = auth.uid()) with check (requested_by = auth.uid());
create policy change_staff on public.change_requests for all using (public.current_role() in ('admin','coordinator')) with check (public.current_role() in ('admin','coordinator'));
create policy audit_staff on public.audit_logs for select using (public.current_role() in ('admin','coordinator'));
