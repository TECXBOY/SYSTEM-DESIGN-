-- Limit saved media URLs to the authenticated owner's purpose-specific folder.
begin;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'checkins_photo_cloudinary_owner_chk'
      and conrelid = 'public.checkins'::regclass
  ) then
    alter table public.checkins
      add constraint checkins_photo_cloudinary_owner_chk
      check (
        photo_url is null
        or photo_url ~ (
          '^https://res\.cloudinary\.com/[^/]+/image/upload/v[0-9]+/digital-leap/checkin_photo/'
          || student_id::text
          || '/[^/]+$'
        )
      );
  end if;
end;
$$;

create or replace function public.validate_report_cloudinary_owner()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  report_student_id uuid;
begin
  if new.file_url is null then
    return new;
  end if;

  select placement.student_id
  into report_student_id
  from public.placements as placement
  where placement.id = new.placement_id;

  if report_student_id is null or new.file_url !~ (
    '^https://res\.cloudinary\.com/[^/]+/(image|raw)/upload/v[0-9]+/digital-leap/report_attachment/'
    || report_student_id::text
    || '/[^/]+$'
  ) then
    raise exception 'Report attachments must be uploaded to the owner's Cloudinary report folder.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

drop trigger if exists reports_cloudinary_owner on public.reports;
create trigger reports_cloudinary_owner
  before insert or update of placement_id, file_url on public.reports
  for each row execute function public.validate_report_cloudinary_owner();

commit;
