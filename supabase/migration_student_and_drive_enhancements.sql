-- Migration: Student Backlogs, Marks Scales, Masters Graduation, Projects/Internships,
-- Placement Drive Statuses & Special Attachments

-- 1. Students table enhancements
alter table public.students
  add column if not exists tenth_score_type text not null default 'PERCENTAGE',
  add column if not exists twelfth_score_type text not null default 'PERCENTAGE',
  add column if not exists has_backlog boolean not null default false,
  add column if not exists backlogs jsonb not null default '[]'::jsonb,
  add column if not exists graduation_degree text not null default '',
  add column if not exists graduation_score numeric(5,2),
  add column if not exists graduation_score_type text not null default 'PERCENTAGE',
  add column if not exists internships text not null default '',
  add column if not exists projects text not null default '';

alter table public.students drop constraint if exists students_tenth_score_type_check;
alter table public.students add constraint students_tenth_score_type_check
  check (tenth_score_type in ('PERCENTAGE', 'CGPA_10', 'CGPA_9_5'));

alter table public.students drop constraint if exists students_twelfth_score_type_check;
alter table public.students add constraint students_twelfth_score_type_check
  check (twelfth_score_type in ('PERCENTAGE', 'CGPA_10', 'CGPA_9_5'));

alter table public.students drop constraint if exists students_graduation_score_type_check;
alter table public.students add constraint students_graduation_score_type_check
  check (graduation_score_type in ('PERCENTAGE', 'CGPA_10', 'CGPA_9_5'));

-- 2. Companies table enhancements (6 Drive Statuses + Special Attachments + Eligibility)
alter table public.companies
  add column if not exists drive_status text not null default 'Registration Open',
  add column if not exists special_attachments jsonb not null default '[]'::jsonb,
  add column if not exists no_active_backlogs boolean not null default false,
  add column if not exists min_graduation_percentage numeric(5,2);

alter table public.companies drop constraint if exists companies_drive_status_check;
alter table public.companies add constraint companies_drive_status_check
  check (drive_status in (
    'Registration Open',
    'Registration Closed',
    'Drive in Process',
    'Drive on Hold',
    'Drive Completed',
    'Drive Cancelled'
  ));

-- Backfill existing companies' drive_status based on deadline
update public.companies
set drive_status = case
  when deadline < now() then 'Drive Completed'
  else 'Registration Open'
end
where drive_status = 'Registration Open';

-- 3. Placement Drives table drive_status
alter table public.placement_drives
  add column if not exists drive_status text not null default 'Registration Open';

alter table public.placement_drives drop constraint if exists placement_drives_drive_status_check;
alter table public.placement_drives add constraint placement_drives_drive_status_check
  check (drive_status in (
    'Registration Open',
    'Registration Closed',
    'Drive in Process',
    'Drive on Hold',
    'Drive Completed',
    'Drive Cancelled'
  ));

-- 3b. Company Responses special_documents (student uploads requested by company)
alter table public.company_responses
  add column if not exists special_documents jsonb not null default '[]'::jsonb;

-- 4. Private Storage Bucket for Placement Officer & Student Special Attachments
insert into storage.buckets (id, name, public)
values ('company-attachments', 'company-attachments', false)
on conflict (id) do nothing;

drop policy if exists "Admins can upload company attachments" on storage.objects;
create policy "Admins can upload company attachments"
on storage.objects for insert to authenticated
with check (bucket_id = 'company-attachments' and public.is_admin());

drop policy if exists "Students can upload own student documents" on storage.objects;
create policy "Students can upload own student documents"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'company-attachments'
  and (storage.foldername(name))[1] = 'student-docs'
  and (storage.foldername(name))[2] = auth.uid()::text
);

drop policy if exists "Authenticated users can view company attachments" on storage.objects;
create policy "Authenticated users can view company attachments"
on storage.objects for select to authenticated
using (bucket_id = 'company-attachments');

drop policy if exists "Admins can delete company attachments" on storage.objects;
create policy "Admins can delete company attachments"
on storage.objects for delete to authenticated
using (bucket_id = 'company-attachments' and public.is_admin());
