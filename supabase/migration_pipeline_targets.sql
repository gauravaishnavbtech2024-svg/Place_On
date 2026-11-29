-- Migration: Placement Pipeline, Selections & Weekly Targets (Admin -> Leadership)
-- Run this in your Supabase SQL Editor if you already ran the initial schema.sql.

-- 1. Admin Display Profiles
create table if not exists public.admin_profiles (
  email text primary key,
  display_name text not null,
  updated_at timestamptz not null default now()
);

-- 2. Sheet 1: Placements-IcfaiTech (Company / Drive Pipeline)
create table if not exists public.placement_drives (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id) on delete set null,
  admin_email text not null,
  team_member_name text not null,
  company_generated text not null,
  category text not null default 'Technical' check (category in ('Technical', 'Non-tech', 'Both')),
  job_title text not null default '',
  eligibility text not null default '',
  company_package text not null default '',
  drive_date date,
  remarks text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Sheet 2: No. of Placements (Selections & Coursewise Breakdown)
create table if not exists public.placement_selections (
  id uuid primary key default gen_random_uuid(),
  drive_id uuid references public.placement_drives(id) on delete set null,
  admin_email text not null,
  team_member_name text not null,
  company_name text not null default '',
  drive_date date,
  total_selections int not null default 0 check (total_selections >= 0),
  tech_core_selections int not null default 0 check (tech_core_selections >= 0),
  bca_selections int not null default 0 check (bca_selections >= 0),
  mca_selections int not null default 0 check (mca_selections >= 0),
  btech_selections int not null default 0 check (btech_selections >= 0),
  bsc_h_selections int not null default 0 check (bsc_h_selections >= 0),
  bsc_fs_selections int not null default 0 check (bsc_fs_selections >= 0),
  diploma_me_ehv_selections int not null default 0 check (diploma_me_ehv_selections >= 0),
  remarks text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Sheet 3: Weekly Target
create table if not exists public.weekly_targets (
  id uuid primary key default gen_random_uuid(),
  admin_email text not null,
  team_member_name text not null,
  week_label text not null,
  target_description text not null,
  target_count int,
  achieved_count int not null default 0 check (achieved_count >= 0),
  status text not null default 'Pending' check (status in ('Pending', 'In Progress', 'Achieved', 'Missed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Updated_at triggers
drop trigger if exists trg_admin_profiles_updated_at on public.admin_profiles;
create trigger trg_admin_profiles_updated_at
before update on public.admin_profiles
for each row execute function public.set_updated_at();

drop trigger if exists trg_placement_drives_updated_at on public.placement_drives;
create trigger trg_placement_drives_updated_at
before update on public.placement_drives
for each row execute function public.set_updated_at();

drop trigger if exists trg_placement_selections_updated_at on public.placement_selections;
create trigger trg_placement_selections_updated_at
before update on public.placement_selections
for each row execute function public.set_updated_at();

drop trigger if exists trg_weekly_targets_updated_at on public.weekly_targets;
create trigger trg_weekly_targets_updated_at
before update on public.weekly_targets
for each row execute function public.set_updated_at();

-- RLS
alter table public.admin_profiles enable row level security;
alter table public.placement_drives enable row level security;
alter table public.placement_selections enable row level security;
alter table public.weekly_targets enable row level security;

-- admin_profiles policies
drop policy if exists "Admins and leadership can view admin_profiles" on public.admin_profiles;
create policy "Admins and leadership can view admin_profiles"
on public.admin_profiles for select to authenticated
using (public.is_admin() or public.is_leadership());

drop policy if exists "Admins and leadership can upsert admin_profiles" on public.admin_profiles;
create policy "Admins and leadership can upsert admin_profiles"
on public.admin_profiles for all to authenticated
using (public.is_admin() or public.is_leadership())
with check (public.is_admin() or public.is_leadership());

-- placement_drives policies
drop policy if exists "Admins and leadership can view placement_drives" on public.placement_drives;
create policy "Admins and leadership can view placement_drives"
on public.placement_drives for select to authenticated
using (public.is_admin() or public.is_leadership());

drop policy if exists "Admins can manage placement_drives" on public.placement_drives;
create policy "Admins can manage placement_drives"
on public.placement_drives for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- placement_selections policies
drop policy if exists "Admins and leadership can view placement_selections" on public.placement_selections;
create policy "Admins and leadership can view placement_selections"
on public.placement_selections for select to authenticated
using (public.is_admin() or public.is_leadership());

drop policy if exists "Admins can manage placement_selections" on public.placement_selections;
create policy "Admins can manage placement_selections"
on public.placement_selections for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- weekly_targets policies
drop policy if exists "Admins and leadership can view weekly_targets" on public.weekly_targets;
create policy "Admins and leadership can view weekly_targets"
on public.weekly_targets for select to authenticated
using (public.is_admin() or public.is_leadership());

drop policy if exists "Admins can manage weekly_targets" on public.weekly_targets;
create policy "Admins can manage weekly_targets"
on public.weekly_targets for all to authenticated
using (public.is_admin())
with check (public.is_admin());

-- Grants
grant select, insert, update, delete on table public.admin_profiles to authenticated, service_role;
grant select, insert, update, delete on table public.placement_drives to authenticated, service_role;
grant select, insert, update, delete on table public.placement_selections to authenticated, service_role;
grant select, insert, update, delete on table public.weekly_targets to authenticated, service_role;
