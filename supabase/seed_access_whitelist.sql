-- Seed: Admin & Leadership (Dean / Director / HoD) Access Whitelists
-- Run this in your Supabase SQL Editor.

-- 1. Admin Whitelist
insert into public.admin_whitelist (email, added_by)
values
  ('amitsingh@iujaipur.edu.in', 'seed'),
  ('nehaag@iujaipur.edu.in', 'seed')
on conflict (email) do nothing;

-- 2. Leadership (Dean / Director / HoD) Whitelist
insert into public.leadership_whitelist (email, added_by)
values
  ('nehaag@iujaipur.edu.in', 'seed')
on conflict (email) do nothing;

-- 3. Default Display Name for Amit Singh (if admin_profiles table exists)
insert into public.admin_profiles (email, display_name)
values
  ('amitsingh@iujaipur.edu.in', 'Mr. Amit Singh')
on conflict (email) do nothing;
