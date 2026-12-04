-- Digital LEAP: keep each public profile email synchronized with Supabase Auth.
-- Run this migration in the Supabase SQL Editor as a project administrator.

begin;

alter table public.profiles
  add column if not exists email text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_email_format_chk'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_email_format_chk
      check (
        email is null
        or email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      );
  end if;
end;
$$;

update public.profiles as profile
set email = lower(nullif(btrim(auth_user.email), ''))
from auth.users as auth_user
where auth_user.id = profile.id
  and profile.email is distinct from lower(nullif(btrim(auth_user.email), ''));

create unique index if not exists profiles_email_lower_uidx
  on public.profiles (lower(email))
  where email is not null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  profile_name text;
begin
  profile_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Student'
  );

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    lower(nullif(btrim(new.email), '')),
    profile_name,
    'student'
  )
  on conflict (id) do update
  set email = excluded.email,
      full_name = case
        when nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '') is not null
          then excluded.full_name
        else public.profiles.full_name
      end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

drop trigger if exists on_auth_user_profile_updated on auth.users;
create trigger on_auth_user_profile_updated
after update of email, raw_user_meta_data on auth.users
for each row execute function public.handle_new_user();

create or replace function public.enforce_profile_auth_email()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  select lower(nullif(btrim(auth_user.email), ''))
  into new.email
  from auth.users as auth_user
  where auth_user.id = new.id;

  return new;
end;
$$;

drop trigger if exists profiles_auth_email_sync on public.profiles;
create trigger profiles_auth_email_sync
before insert or update of email on public.profiles
for each row execute function public.enforce_profile_auth_email();

commit;

-- Verification summary: all profile emails should match their Auth accounts.
select
  count(*) as profile_count,
  count(*) filter (where auth_user.id is null) as profiles_without_auth_user,
  count(*) filter (
    where auth_user.id is not null
      and profile.email is distinct from lower(nullif(btrim(auth_user.email), ''))
  ) as profile_email_mismatches,
  count(*) filter (where profile.email is null) as profiles_without_email
from public.profiles as profile
left join auth.users as auth_user on auth_user.id = profile.id;

-- Profile completeness report. These optional values need to be supplied by
-- users or staff; they cannot be recovered automatically from an email address.
select
  profile.role,
  count(*) as accounts,
  count(*) filter (where profile.email is not null) as accounts_with_email,
  count(*) filter (where nullif(btrim(profile.phone), '') is null) as missing_phone,
  count(*) filter (where nullif(btrim(profile.student_number), '') is null) as missing_student_number,
  count(*) filter (where nullif(btrim(profile.programme), '') is null) as missing_programme,
  count(*) filter (where nullif(btrim(profile.faculty), '') is null) as missing_faculty,
  count(*) filter (where nullif(btrim(profile.year), '') is null) as missing_year,
  count(*) filter (where nullif(btrim(profile.semester), '') is null) as missing_semester
from public.profiles as profile
group by profile.role
order by profile.role;
