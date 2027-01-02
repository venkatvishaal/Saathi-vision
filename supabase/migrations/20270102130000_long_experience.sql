-- A helper can tell the whole experience. 5,000 characters is only a guard against abuse.
alter table public.people drop constraint people_experience_check;
alter table public.people add constraint people_experience_check check (char_length(experience) <= 5000);
