alter table public.placements
  add column if not exists review_comments text;
