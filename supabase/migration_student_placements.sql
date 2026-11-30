-- Migration: Student-level Placement / Selection Tracking
-- Allows Admins to record which student was selected in which company/CTC,
-- and enables Selection-wise, Company-wise, CTC-wise, and Admin-wise filtering.

create table if not exists public.student_placements (
  id uuid primary key default gen_random_uuid(),
  student_email text not null,
  student_name text not null default '',
  company_id uuid references public.companies(id) on delete set null,
  company_name text not null,
  package_ctc text not null default '',
  ctc_lpa numeric(6,2),
  admin_email text not null,
  status text not null default 'Selected' check (status in ('Selected', 'Not Selected', 'Shortlisted', 'Offer Accepted')),
  remarks text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_email, company_name)
);

drop trigger if exists trg_student_placements_updated_at on public.student_placements;
create trigger trg_student_placements_updated_at
before update on public.student_placements
for each row execute function public.set_updated_at();

alter table public.student_placements enable row level security;

drop policy if exists "Admins and leadership can view student_placements" on public.student_placements;
create policy "Admins and leadership can view student_placements"
on public.student_placements for select to authenticated
using (public.is_admin() or public.is_leadership());

drop policy if exists "Admins can manage student_placements" on public.student_placements;
create policy "Admins can manage student_placements"
on public.student_placements for all to authenticated
using (public.is_admin())
with check (public.is_admin());

grant select, insert, update, delete on table public.student_placements to authenticated, service_role;
