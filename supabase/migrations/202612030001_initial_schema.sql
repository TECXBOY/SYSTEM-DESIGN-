create extension if not exists pgcrypto;

create type public.profile_role as enum ('student','admin','coordinator','supervisor');
create type public.application_status as enum ('draft','submitted','approved','returned');
create type public.placement_status as enum ('draft','submitted','approved','returned');
create type public.change_request_status as enum ('pending','approved','rejected');
create type public.report_type as enum ('weekly','final');
create type public.report_status as enum ('draft','submitted','returned','approved');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.profile_role not null default 'student',
  student_number text unique,
  programme text,
  faculty text,
  year text,
  semester text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_phone_chk check (phone is null or phone ~ '^\+232[0-9 ()-]{7,18}$'),
  constraint profiles_student_number_chk check (student_number is null or student_number ~ '^905[0-9]{6}$')
);

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sector text not null,
  district text not null,
  area text,
  address text,
  contact_name text,
  contact_phone text,
  contact_email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint organizations_phone_chk check (contact_phone is null or contact_phone ~ '^\+232[0-9 ()-]{7,18}$'),
  constraint organizations_email_chk check (contact_email is null or contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);

create table public.supervisors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  name text not null,
  phone text not null,
  email text not null,
  position text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint supervisors_phone_chk check (phone ~ '^\+232[0-9 ()-]{7,18}$'),
  constraint supervisors_email_chk check (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);

create table public.internship_applications (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  preferred_sector text not null,
  motivation text not null,
  status public.application_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.placements (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  supervisor_id uuid references public.supervisors(id) on delete set null,
  job_title text not null,
  department text not null,
  what_i_do text not null,
  district text not null,
  street_area text not null,
  landmark text,
  gps_lat double precision,
  gps_lng double precision,
  start_date date not null,
  expected_end_date date not null,
  status public.placement_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint placements_dates_chk check (expected_end_date > start_date),
  constraint placements_gps_lat_chk check (gps_lat is null or gps_lat between -90 and 90),
  constraint placements_gps_lng_chk check (gps_lng is null or gps_lng between -180 and 180)
);

create table public.placement_feedback (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete restrict,
  comment text not null,
  created_at timestamptz not null default now()
);

create table public.workplace_visits (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements(id) on delete cascade,
  visitor_id uuid not null references public.profiles(id) on delete restrict,
  visit_date date not null,
  notes text,
  outcome text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements(id) on delete cascade,
  assessor_id uuid not null references public.profiles(id) on delete restrict,
  type text not null,
  score numeric(5,2),
  comments text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint assessments_score_chk check (score is null or score between 0 and 100)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements(id) on delete cascade,
  type public.report_type not null,
  title text not null,
  body text,
  file_url text,
  submitted_at timestamptz,
  status public.report_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reports_content_chk check (body is not null or file_url is not null)
);

create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  placement_id uuid not null references public.placements(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  reason text not null,
  status public.change_request_status not null default 'pending',
  decided_by uuid references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index profiles_role_idx on public.profiles(role);
create index organizations_name_idx on public.organizations(name);
create index organizations_district_idx on public.organizations(district);
create index supervisors_organization_id_idx on public.supervisors(organization_id);
create index applications_student_id_idx on public.internship_applications(student_id);
create index applications_organization_id_idx on public.internship_applications(organization_id);
create index applications_status_idx on public.internship_applications(status);
create index placements_student_id_idx on public.placements(student_id);
create index placements_organization_id_idx on public.placements(organization_id);
create index placements_supervisor_id_idx on public.placements(supervisor_id);
create index placements_status_idx on public.placements(status);
create index placements_district_idx on public.placements(district);
create index feedback_placement_id_idx on public.placement_feedback(placement_id);
create index visits_placement_id_idx on public.workplace_visits(placement_id);
create index visits_visitor_id_idx on public.workplace_visits(visitor_id);
create index assessments_placement_id_idx on public.assessments(placement_id);
create index assessments_assessor_id_idx on public.assessments(assessor_id);
create index reports_placement_id_idx on public.reports(placement_id);
create index reports_status_idx on public.reports(status);
create index change_requests_placement_id_idx on public.change_requests(placement_id);
create index change_requests_status_idx on public.change_requests(status);
create index audit_logs_actor_id_idx on public.audit_logs(actor_id);
create index audit_logs_table_name_idx on public.audit_logs(table_name);
