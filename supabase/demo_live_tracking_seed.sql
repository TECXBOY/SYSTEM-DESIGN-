-- FICTIONAL LIVE-TRACKING DEMO SEED
-- Run only in a test Supabase project after all migrations and the base seed.
-- This creates two disposable sign-in accounts and prints their generated,
-- one-time demo passwords as SQL NOTICE messages. Delete both accounts after testing.

do $$
declare
  demo_student_id constant uuid := '10000000-0000-4000-8000-000000000099';
  demo_coordinator_id constant uuid := '10000000-0000-4000-8000-000000000098';
  demo_student_email constant text := 'leap.demo.student@example.com';
  demo_coordinator_email constant text := 'leap.demo.coordinator@example.com';
  demo_student_password text := 'LEAP-demo-' || replace(gen_random_uuid()::text, '-', '');
  demo_coordinator_password text := 'LEAP-demo-' || replace(gen_random_uuid()::text, '-', '');
begin
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values
    (
      demo_student_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      demo_student_email,
      crypt(demo_student_password, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{"full_name":"Demo Student Freetown"}',
      now(),
      now()
    ),
    (
      demo_coordinator_id,
      '00000000-0000-0000-0000-000000000000',
      'authenticated',
      'authenticated',
      demo_coordinator_email,
      crypt(demo_coordinator_password, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{"full_name":"Demo Coordinator"}',
      now(),
      now()
    )
  on conflict (id) do update
    set email = excluded.email,
        encrypted_password = excluded.encrypted_password,
        email_confirmed_at = now(),
        raw_user_meta_data = excluded.raw_user_meta_data,
        updated_at = now();

  insert into public.profiles (id, full_name, role)
  values
    (demo_student_id, 'Demo Student Freetown', 'student'),
    (demo_coordinator_id, 'Demo Coordinator', 'coordinator')
  on conflict (id) do update
    set full_name = excluded.full_name,
        role = excluded.role;

  insert into public.organizations (id, name, sector, district)
  values (
    '20000000-0000-4000-8000-000000000099',
    'LEAP Demo Host - Freetown',
    'ICT',
    'Western Area Urban'
  )
  on conflict (id) do update
    set name = excluded.name,
        sector = excluded.sector,
        district = excluded.district;

  insert into public.placements (
    id, student_id, organization_id, job_title, department, what_i_do,
    district, street_area, landmark, gps_lat, gps_lng, start_date,
    expected_end_date, status
  ) values (
    '40000000-0000-4000-8000-000000000099',
    demo_student_id,
    '20000000-0000-4000-8000-000000000099',
    'ICT Support Intern',
    'Digital Services',
    'Support device setup, basic network operations, and service documentation.',
    'Western Area Urban',
    'Wilkinson Road',
    'Near Aberdeen Junction',
    8.4840,
    -13.2340,
    current_date - 1,
    current_date + 90,
    'approved'
  )
  on conflict (id) do update
    set student_id = excluded.student_id,
        organization_id = excluded.organization_id,
        job_title = excluded.job_title,
        department = excluded.department,
        what_i_do = excluded.what_i_do,
        district = excluded.district,
        street_area = excluded.street_area,
        landmark = excluded.landmark,
        gps_lat = excluded.gps_lat,
        gps_lng = excluded.gps_lng,
        start_date = excluded.start_date,
        expected_end_date = excluded.expected_end_date,
        status = excluded.status;

  insert into public.coordinator_assignments (coordinator_id, student_id)
  values (demo_coordinator_id, demo_student_id)
  on conflict (coordinator_id, student_id) do nothing;

  raise notice 'FICTIONAL DEMO STUDENT: % / %', demo_student_email, demo_student_password;
  raise notice 'FICTIONAL DEMO COORDINATOR: % / %', demo_coordinator_email, demo_coordinator_password;
  raise notice 'Demo placement is approved, covers today through the next 90 days, and is assigned to the demo coordinator.';
end
$$;
