-- Run in the Supabase SQL Editor to verify columns used by js/applications.js.
with required_columns(table_name, column_name) as (
  values
    ('internship_applications', 'id'),
    ('internship_applications', 'student_id'),
    ('internship_applications', 'status'),
    ('internship_applications', 'preferred_sector'),
    ('internship_applications', 'preferred_district'),
    ('internship_applications', 'preferred_organization_id'),
    ('internship_applications', 'motivation'),
    ('internship_applications', 'cv_url'),
    ('internship_applications', 'review_reason'),
    ('internship_applications', 'placement_id'),
    ('internship_applications', 'created_at'),
    ('internship_applications', 'updated_at'),
    ('profiles', 'full_name'),
    ('organizations', 'id'),
    ('organizations', 'name'),
    ('organizations', 'sector'),
    ('organizations', 'is_active'),
    ('supervisors', 'id'),
    ('supervisors', 'name'),
    ('supervisors', 'organization_id'),
    ('supervisors', 'is_active'),
    ('application_status_history', 'application_id'),
    ('application_status_history', 'old_status'),
    ('application_status_history', 'new_status'),
    ('application_status_history', 'reason'),
    ('application_status_history', 'created_at'),
    ('placements', 'id'),
    ('placements', 'student_id'),
    ('placements', 'organization_id'),
    ('placements', 'supervisor_id'),
    ('placements', 'job_title'),
    ('placements', 'department'),
    ('placements', 'what_i_do'),
    ('placements', 'district'),
    ('placements', 'street_area'),
    ('placements', 'landmark'),
    ('placements', 'start_date'),
    ('placements', 'expected_end_date'),
    ('placements', 'status')
),
missing_columns as (
  select required.table_name, required.column_name
  from required_columns required
  left join information_schema.columns actual
    on actual.table_schema = 'public'
   and actual.table_name = required.table_name
   and actual.column_name = required.column_name
  where actual.column_name is null
),
missing_constraints as (
  select 'internship_applications_student_id_fkey' as constraint_name
  where not exists (
    select 1
    from pg_constraint constraint_row
    join pg_class table_row on table_row.oid = constraint_row.conrelid
    join pg_namespace schema_row on schema_row.oid = table_row.relnamespace
    where schema_row.nspname = 'public'
      and table_row.relname = 'internship_applications'
      and constraint_row.conname = 'internship_applications_student_id_fkey'
      and constraint_row.contype = 'f'
  )
)
select 'PASS' as result, 'All application workflow columns and the student profile relationship exist.' as detail
where not exists (select 1 from missing_columns)
  and not exists (select 1 from missing_constraints)
union all
select 'FAIL', format('Missing column: public.%I.%I', table_name, column_name)
from missing_columns
union all
select 'FAIL', format('Missing foreign key: public.internship_applications.%I', constraint_name)
from missing_constraints;
