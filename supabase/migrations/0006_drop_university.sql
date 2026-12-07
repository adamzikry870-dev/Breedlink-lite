-- The university field was a leftover from the original academic project and
-- served no purpose in the product. Onboarding is now name + phone only.

alter table public.profiles
drop column if exists university;
