drop policy if exists placements_supervisor on public.placements;

create policy placements_supervisor on public.placements
  for select using (
    public.current_role() = 'supervisor'
    and supervisor_id in (
      select id
      from public.supervisors
      where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );
