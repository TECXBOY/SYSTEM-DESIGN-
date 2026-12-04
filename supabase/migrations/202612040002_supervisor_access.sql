drop policy if exists supervisors_staff on public.supervisors;

create policy supervisors_visible on public.supervisors
  for select using (
    public.current_role() in ('admin', 'coordinator')
    or (
      public.current_role() = 'supervisor'
      and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
  );

create policy supervisors_manage on public.supervisors
  for all using (public.current_role() in ('admin', 'coordinator'))
  with check (public.current_role() in ('admin', 'coordinator'));
