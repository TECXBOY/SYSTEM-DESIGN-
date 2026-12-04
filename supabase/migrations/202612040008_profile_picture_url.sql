-- Store the student's Cloudinary profile-picture URL in their profile.
begin;

alter table public.profiles
  add column if not exists profile_picture_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_picture_cloudinary_url_chk'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_picture_cloudinary_url_chk
      check (
        profile_picture_url is null
        or profile_picture_url ~ (
          '^https://res\.cloudinary\.com/[^/]+/image/upload/v[0-9]+/digital-leap/profile_picture/'
          || id::text
          || '/[^/]+$'
        )
      );
  end if;
end;
$$;

commit;
