-- What a helper does and has solved. She writes it, the AI sorts it, she confirms it, and the team checks it before she is verified.
alter table public.people
  add column profession text check (char_length(profession) <= 60),
  add column role_played text check (char_length(role_played) <= 80),
  add column experience text check (char_length(experience) <= 600),
  add column sectors text[] not null default '{}',
  add column solved text[] not null default '{}';
alter table public.people drop constraint people_work_kind_check;
alter table public.people add constraint people_work_kind_check
  check (work_kind in ('founder', 'cofounder', 'banker', 'finance', 'marketing', 'other'));
