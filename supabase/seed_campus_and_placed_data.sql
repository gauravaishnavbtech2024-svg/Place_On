-- Seed: Campus Placement Data & Placed Students (Tallied against pre_registered_students)
-- Placed Students: 23 exact matches, 1 unmatched (Rupesh Rathore)
-- Campus Drives: 19 drives, 6 drives with selections > 0

-- 1. Placed Students (student_placements)
insert into public.student_placements (
  student_email, student_name, company_name, package_ctc, ctc_lpa, admin_email, status, remarks
) values
('asnaruka.btech2023@iujaipur.edu.in', 'Alokik Singh Naruka', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Offer Accepted', 'Role: Data Analyst | Location: Delhi-NCR | Course: B.Tech'),
('ddgupta.btech2023@iujaipur.edu.in', 'Dhruv Gupta', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Offer Accepted', 'Role: Data Analyst | Location: Calicut | Course: B.Tech'),
('pkumar.btech2023@iujaipur.edu.in', 'Promit Kumar', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Offer Accepted', 'Role: Data Analyst | Location: Calicut | Course: B.Tech'),
('loksingh.btech2023@iujaipur.edu.in', 'Lokendr Singh', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Offer Accepted', 'Role: Data Analyst | Location: Calicut | Course: B.Tech'),
('unmatched.rupesh.rathore@iujaipur.edu.in', 'Rupesh Rathore', 'Momentum India', '5.5 LPA', 5.5, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Full Stack Developer | Location: Noida | Course: B.Tech | Not in 2026 Main Sheet'),
('mgupta.btech2023@iujaipur.edu.in', 'Megha Gupta', 'Aptclouds Software Solutions', '5.5 LPA', 5.5, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Trainee Software Engineer | Course: B.Tech'),
('asparmar.btech2023@iujaipur.edu.in', 'Ayush Singh Parmar', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Offer Accepted', 'Role: Data Analyst | Location: Mangalore | Course: B.Tech'),
('ssinghal.btech2023@iujaipur.edu.in', 'Shubham Singhal', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Offer Accepted', 'Role: Data Analyst | Location: Mangalore | Course: B.Tech'),
('ppjaiman.btech2023@iujaipur.edu.in', 'Pulkit Jaiman', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Data Analyst | Location: Vijayvada | Course: B.Tech'),
('kaur.btech2023@iujaipur.edu.in', 'Davinder Kaur', 'KVON Tech', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Ai/MI | Location: Jaipur | Course: B.Tech'),
('nmeghwal.btech2023@iujaipur.edu.in', 'Neeraj Meghwal', 'KVON Tech', '3.9 LPA', 3.9, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Marketing | Location: Jaipur | Course: B.Tech'),
('shrsoni.mca2025@iujaipur.edu.in', 'Shrankhla Soni', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Data Analyst | Location: Delhi-NCR | Course: MCA'),
('himpuri.mca2025@iujaipur.edu.in', 'Himanshu Puri', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Data Analyst | Location: Sri Ganganagar | Course: MCA'),
('aksgupta.mca2025@iujaipur.edu.in', 'Akshat Gupta', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Data Analyst | Location: Sri Ganganagar | Course: MCA'),
('syeali.mca2025@iujaipur.edu.in', 'Syed Sarahat Ali', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Data Analyst | Location: Calicut | Course: MCA'),
('sidsharma.mca2025@iujaipur.edu.in', 'Siddhi Sharma', 'KVON Tech', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Operations | Location: Jaipur | Course: MCA'),
('khusharma.mca2025@iujaipur.edu.in', 'Khushi Sharma', 'KVON Tech', '3.9 LPA', 3.9, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Marketing | Course: MCA'),
('komalsharma.bcai2024@iujaipur.edu.in', 'Komal Sharma', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Data Analyst | Course: BCA (AI&IoT)'),
('harshita.bcai2024@iujaipur.edu.in', 'B. Harshita', 'Valuekare Group', '4.2 LPA', 4.2, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Data Analyst | Course: BCA (AI&IoT)'),
('divyachoudhary.bcai2024@iujaipur.edu.in', 'Divyansh Choudhary', 'Momentum India', '5.5 LPA', 5.5, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Full Stack Developer | Location: Noida | Course: BCA (AI&IoT)'),
('khush.bcai2024@iujaipur.edu.in', 'Khushi', 'KVON Tech', '3.6 LPA', 3.6, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Digital Marketing | Location: Jaipur | Course: BCA (AI&IoT)'),
('keshasoni.bcai2024@iujaipur.edu.in', 'Keshav Soni', 'KVON Tech', '3.6 LPA', 3.6, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Graphics Designer | Location: Jaipur | Course: BCA (AI&IoT)'),
('yashabucha.bcacs2024@iujaipur.edu.in', 'Yasha Bucha', 'Zscaler (cloud-native cybersecurity company)', '3.0 LPA', 3.0, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: VAPT Intern (Vulnerability Assessment & Penetration Testing) | Location: Jaipur | Course: BCA (CYS)'),
('yashimahawar.bcacs2024@iujaipur.edu.in', 'Yashika Mahawar', 'KVON Tech', '3.6 LPA', 3.6, 'amitsingh@iujaipur.edu.in', 'Selected', 'Role: Full-stack developer | Location: Jaipur | Course: BCA (CYS)')
on conflict (student_email, company_name) do update set
  package_ctc = excluded.package_ctc,
  ctc_lpa = excluded.ctc_lpa,
  status = excluded.status,
  remarks = excluded.remarks;

-- 2. Campus Placement Drives (placement_drives)
insert into public.placement_drives (
  admin_email, team_member_name, company_generated, category, job_title, eligibility, company_package, drive_date, remarks
) values
('amitsingh@iujaipur.edu.in', 'Amit Singh', '75WAY Technologies Pvt. Ltd.', 'Technical', 'Software Development Engineer', 'B.Tech/MCA', '5.4 LPA', '2026-11-16', 'No Selections'),
('amitsingh@iujaipur.edu.in', 'Amit Singh', 'AIHIFusion Technologies', 'Technical', 'Associate Software Engineer', 'B.Tech/MCA', '5.0 LPA', '2026-12-11', 'No Selections'),
('amitsingh@iujaipur.edu.in', 'Amit Singh', 'Ensylon India Pvt. Ltd.', 'Technical', 'Java Developer / .NET Developer / AI Developer', 'B.Tech/MCA/BCA', '8-12 LPA', '2026-11-13', 'Currently drive is on hold.'),
('bgopinath@iujaipur.edu.in', 'Biju Gopinath', 'Brudite Private Limited', 'Technical', 'Associate Software Engineer', 'B.Tech/MCA/BCA', '4-5 LPA', '2026-10-09', ''),
('bgopinath@iujaipur.edu.in', 'Biju Gopinath', 'Webspiders Interweb Pvt. Ltd.', 'Technical', 'Cloud Engineer', 'B.Tech/MCA/BCA', '3-4.5 LPA', '2026-09-21', ''),
('bgopinath@iujaipur.edu.in', 'Biju Gopinath', 'Valuekare Group', 'Technical', 'Data Analyst', 'B.Tech/MCA/BCA', '4.2 LPA', '2026-09-28', ''),
('bgopinath@iujaipur.edu.in', 'Biju Gopinath', 'Fixl Solutions Pvt. Ltd.', 'Technical', 'Graphic Designer/AI Video Editor', 'BCA/MCA', '3-5 LPA', '2026-11-04', ''),
('bgopinath@iujaipur.edu.in', 'Biju Gopinath', 'Arinsta Edu Pvt. Ltd.', 'Technical', 'Technical Support (Developer)', 'BCA/MCA', '2.50-3 LPA', '2026-11-24', ''),
('bgopinath@iujaipur.edu.in', 'Biju Gopinath', 'Fexle Pvt. Ltd.', 'Technical', 'Salesforce Developer', 'B.Tech/MCA/BCA', '3.5 LPA', null, 'Currently drive is on hold'),
('bgopinath@iujaipur.edu.in', 'Biju Gopinath', 'Real Time Data Service', 'Technical', 'Full Stack Develper/Cloud Sales', 'B.Tech', '6.0 LPA', null, 'Drive Schedule Awaited'),
('sbhatia@iujaipur.edu.in', 'Shilpa Bhatia', 'KVON Tech', 'Technical', 'MERN Stack Developer/AI/ML Engineer/Graphic Designer/Digital Marketing Executive/UI/UX Designer', 'B.Tech/MCA/BCA', 'Upto  4.5 LPA', '2026-11-03', ''),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'AptClouds', 'Technical', 'Trainee Software Engineer', 'B.Tech & MCA', '5.5 - 6 LPA', '2026-10-17', ''),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'Momentum India', 'Technical', 'Full Stack Developer & DevOps', 'B.Tech / BCA & MCA', '5.5 LPA', '2026-10-16', ''),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'Cloud Certitude Pvt Ltd. (Ajmer & Noida)', 'Technical', 'Salesforce Trainee – Fresher', 'B.Tech & MCA', '4.0 LPA', '2026-10-17', ''),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'Adviya Technology - Udaipur', 'Technical', 'Associate Software Associate', 'B.Tech / BCA & MCA', '4.8 LPA', '2026-10-24', 'Drive in Progress'),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'Softshala Technologies (Jaipur) - Salesforce', 'Technical', 'Salesforce Trainee', 'B.Tech & MCA', '4.0 LPA', '2026-10-22', ''),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'Atomberg Technologies', 'Technical', 'AI Quality Engineer', 'B.Tech', '8.0 LPA', null, 'Low Registrations'),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'Pinnacle Group Inc. India', 'Technical', 'Linux/Windows System Administrator', 'BCA & MCA', '3.0 LPA', null, 'Pending'),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'Zscaler (cloud-native cybersecurity company)', 'Technical', 'VAPT Intern (Vulnerability Assessment & Penetration Testing)', 'BCA (Cyber Security)', '3.0 LPA', '2026-10-28', '');

-- 3. No. of Placements (placement_selections)
insert into public.placement_selections (
  admin_email, team_member_name, company_name, drive_date, total_selections, tech_core_selections,
  bca_selections, mca_selections, btech_selections, bsc_h_selections, bsc_fs_selections, diploma_me_ehv_selections, remarks
) values
('bgopinath@iujaipur.edu.in', 'Biju Gopinath', 'Valuekare Group', '2026-09-28', 13, 13, 2, 4, 7, 0, 0, 0, ''),
('bgopinath@iujaipur.edu.in', 'Biju Gopinath', 'Fixl Solutions Pvt. Ltd.', '2026-11-04', 1, 1, 0, 0, 0, 0, 0, 0, ''),
('sbhatia@iujaipur.edu.in', 'Shilpa Bhatia', 'KVON Tech', '2026-11-03', 7, 7, 3, 2, 2, 0, 0, 0, ''),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'AptClouds', '2026-10-17', 1, 1, 0, 0, 0, 0, 0, 0, ''),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'Momentum India', '2026-10-16', 2, 2, 1, 0, 1, 0, 0, 0, ''),
('abhatnagar@iujaipur.edu.in', 'Mr. Adarsh Bhatnagar', 'Zscaler (cloud-native cybersecurity company)', '2026-10-28', 1, 1, 1, 0, 0, 0, 0, 0, '');

-- 4. Companies visible on Student / Admin / Leadership portals (Closed for completed drives, Open + Drive Date TBD for upcoming)
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select '75WAY Technologies Pvt. Ltd.', 'Software Development Engineer', '5.4 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech/MCA | Status / Remarks: No Selections', '2026-11-16T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA']::text[], 'amitsingh@iujaipur.edu.in', '2026-11-16T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('75WAY Technologies Pvt. Ltd.'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'AIHIFusion Technologies', 'Associate Software Engineer', '5.0 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech/MCA | Status / Remarks: No Selections', '2026-11-12T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA']::text[], 'amitsingh@iujaipur.edu.in', '2026-11-12T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('AIHIFusion Technologies'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Ensylon India Pvt. Ltd.', 'Java Developer / .NET Developer / AI Developer', '8-12 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech/MCA/BCA | Status / Remarks: Currently drive is on hold.', '2026-11-13T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA', 'BCA']::text[], 'amitsingh@iujaipur.edu.in', '2026-11-13T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Ensylon India Pvt. Ltd.'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Brudite Private Limited', 'Associate Software Engineer', '4-5 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech/MCA/BCA', '2026-10-09T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA', 'BCA']::text[], 'bgopinath@iujaipur.edu.in', '2026-10-09T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Brudite Private Limited'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Webspiders Interweb Pvt. Ltd.', 'Cloud Engineer', '3-4.5 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech/MCA/BCA', '2026-09-21T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA', 'BCA']::text[], 'bgopinath@iujaipur.edu.in', '2026-09-21T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Webspiders Interweb Pvt. Ltd.'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Valuekare Group', 'Data Analyst', '4.2 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech/MCA/BCA', '2026-09-28T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA', 'BCA']::text[], 'bgopinath@iujaipur.edu.in', '2026-09-28T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Valuekare Group'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Fixl Solutions Pvt. Ltd.', 'Graphic Designer/AI Video Editor', '3-5 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: BCA/MCA', '2026-11-04T12:00:00+05:30'::timestamptz, ARRAY['MCA', 'BCA']::text[], 'bgopinath@iujaipur.edu.in', '2026-11-04T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Fixl Solutions Pvt. Ltd.'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Arinsta Edu Pvt. Ltd.', 'Technical Support (Developer)', '2.50-3 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: BCA/MCA', '2026-11-24T12:00:00+05:30'::timestamptz, ARRAY['MCA', 'BCA']::text[], 'bgopinath@iujaipur.edu.in', '2026-11-24T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Arinsta Edu Pvt. Ltd.'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Fexle Pvt. Ltd.', 'Salesforce Developer', '3.5 LPA', 'On-site / Campus', '[DRIVE_DATE_TBD] | Category: Technical | Eligibility: B.Tech/MCA/BCA | Drive Date: To Be Decided | Remarks: Currently drive is on hold', '2026-12-31T23:59:59+05:30'::timestamptz, ARRAY['B.Tech', 'MCA', 'BCA']::text[], 'bgopinath@iujaipur.edu.in', now()::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Fexle Pvt. Ltd.'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Real Time Data Service', 'Full Stack Develper/Cloud Sales', '6.0 LPA', 'On-site / Campus', '[DRIVE_DATE_TBD] | Category: Technical | Eligibility: B.Tech | Drive Date: To Be Decided | Remarks: Drive Schedule Awaited', '2026-12-31T23:59:59+05:30'::timestamptz, ARRAY['B.Tech']::text[], 'bgopinath@iujaipur.edu.in', now()::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Real Time Data Service'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'KVON Tech', 'MERN Stack Developer/AI/ML Engineer/Graphic Designer/Digital Marketing Executive/UI/UX Designer', 'Upto  4.5 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech/MCA/BCA', '2026-11-03T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA', 'BCA']::text[], 'sbhatia@iujaipur.edu.in', '2026-11-03T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('KVON Tech'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'AptClouds', 'Trainee Software Engineer', '5.5 - 6 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech & MCA', '2026-10-17T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA']::text[], 'abhatnagar@iujaipur.edu.in', '2026-10-17T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('AptClouds'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Momentum India', 'Full Stack Developer & DevOps', '5.5 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech / BCA & MCA', '2026-10-16T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA', 'BCA']::text[], 'abhatnagar@iujaipur.edu.in', '2026-10-16T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Momentum India'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Cloud Certitude Pvt Ltd. (Ajmer & Noida)', 'Salesforce Trainee – Fresher', '4.0 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech & MCA', '2026-10-17T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA']::text[], 'abhatnagar@iujaipur.edu.in', '2026-10-17T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Cloud Certitude Pvt Ltd. (Ajmer & Noida)'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Adviya Technology - Udaipur', 'Associate Software Associate', '4.8 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech / BCA & MCA | Status / Remarks: Drive in Progress', '2026-10-24T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA', 'BCA']::text[], 'abhatnagar@iujaipur.edu.in', '2026-10-24T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Adviya Technology - Udaipur'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Softshala Technologies (Jaipur) - Salesforce', 'Salesforce Trainee', '4.0 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: B.Tech & MCA', '2026-10-22T12:00:00+05:30'::timestamptz, ARRAY['B.Tech', 'MCA']::text[], 'abhatnagar@iujaipur.edu.in', '2026-10-22T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Softshala Technologies (Jaipur) - Salesforce'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Atomberg Technologies', 'AI Quality Engineer', '8.0 LPA', 'On-site / Campus', '[DRIVE_DATE_TBD] | Category: Technical | Eligibility: B.Tech | Drive Date: To Be Decided | Remarks: Low Registrations', '2026-12-31T23:59:59+05:30'::timestamptz, ARRAY['B.Tech']::text[], 'abhatnagar@iujaipur.edu.in', now()::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Atomberg Technologies'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Pinnacle Group Inc. India', 'Linux/Windows System Administrator', '3.0 LPA', 'On-site / Campus', '[DRIVE_DATE_TBD] | Category: Technical | Eligibility: BCA & MCA | Drive Date: To Be Decided | Remarks: Pending', '2026-12-31T23:59:59+05:30'::timestamptz, ARRAY['MCA', 'BCA']::text[], 'abhatnagar@iujaipur.edu.in', now()::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Pinnacle Group Inc. India'));
insert into public.companies (
  name, role, package_ctc, location, description, deadline, allowed_courses, created_by, created_at
)
select 'Zscaler (cloud-native cybersecurity company)', 'VAPT Intern (Vulnerability Assessment & Penetration Testing)', '3.0 LPA', 'On-site / Campus', 'Category: Technical | Eligibility: BCA (Cyber Security)', '2026-10-28T12:00:00+05:30'::timestamptz, ARRAY['BCA']::text[], 'abhatnagar@iujaipur.edu.in', '2026-10-28T12:00:00+05:30'::timestamptz
where not exists (select 1 from public.companies where lower(name) = lower('Zscaler (cloud-native cybersecurity company)'));
