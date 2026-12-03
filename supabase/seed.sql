-- Run after 202612030001_initial_schema.sql and 202612030002_security.sql.
-- Password for every demo account: LeapDemo2026!

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('10000000-0000-4000-8000-000000000001','00000000-0000-0000-0000-000000000000','authenticated','authenticated','mamadu.kamara@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Mamadu Kamara"}',now(),now()),
  ('10000000-0000-4000-8000-000000000002','00000000-0000-0000-0000-000000000000','authenticated','authenticated','hawa.bangura@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Hawa Bangura"}',now(),now()),
  ('10000000-0000-4000-8000-000000000003','00000000-0000-0000-0000-000000000000','authenticated','authenticated','ibrahim.sesay@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Ibrahim Sesay"}',now(),now()),
  ('10000000-0000-4000-8000-000000000004','00000000-0000-0000-0000-000000000000','authenticated','authenticated','mariama.koroma@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Mariama Koroma"}',now(),now()),
  ('10000000-0000-4000-8000-000000000005','00000000-0000-0000-0000-000000000000','authenticated','authenticated','abdul.conteh@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Abdul Conteh"}',now(),now()),
  ('10000000-0000-4000-8000-000000000006','00000000-0000-0000-0000-000000000000','authenticated','authenticated','fatima.kargbo@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Fatima Kargbo"}',now(),now()),
  ('10000000-0000-4000-8000-000000000007','00000000-0000-0000-0000-000000000000','authenticated','authenticated','mohamed.turay@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Mohamed Turay"}',now(),now()),
  ('10000000-0000-4000-8000-000000000008','00000000-0000-0000-0000-000000000000','authenticated','authenticated','isatu.bah@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Isatu Bah"}',now(),now()),
  ('10000000-0000-4000-8000-000000000009','00000000-0000-0000-0000-000000000000','authenticated','authenticated','salieu.kallon@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Salieu Kallon"}',now(),now()),
  ('10000000-0000-4000-8000-000000000010','00000000-0000-0000-0000-000000000000','authenticated','authenticated','aminata.forde@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Aminata Forde"}',now(),now()),
  ('10000000-0000-4000-8000-000000000011','00000000-0000-0000-0000-000000000000','authenticated','authenticated','umar.dumbuya@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Umar Dumbuya"}',now(),now()),
  ('10000000-0000-4000-8000-000000000012','00000000-0000-0000-0000-000000000000','authenticated','authenticated','zainab.mansaray@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Zainab Mansaray"}',now(),now()),
  ('10000000-0000-4000-8000-000000000013','00000000-0000-0000-0000-000000000000','authenticated','authenticated','alhaji.jalloh@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Alhaji Jalloh"}',now(),now()),
  ('10000000-0000-4000-8000-000000000014','00000000-0000-0000-0000-000000000000','authenticated','authenticated','neneh.sesay@student.limkokwing.edu.sl',crypt('LeapDemo2026!',gen_salt('bf')),now(),'{"provider":"email","providers":["email"]}','{"full_name":"Neneh Sesay"}',now(),now())
on conflict (id) do nothing;

insert into public.organizations(id,name,sector,district,address,area,contact_name,contact_phone,contact_email) values
('20000000-0000-4000-8000-000000000001','Orange SL','Telecommunications','Western Area Urban','Wilkinson Road','Freetown','Ibrahim Bah','+232 76 123 456','ibrahim.bah@orange.sl'),
('20000000-0000-4000-8000-000000000002','Sierra Leone Commercial Bank','Banking','Western Area Urban','Siaka Stevens Street','Central Freetown','Fatmata Johnson','+232 76 234 567','fatmata.johnson@slcb.com'),
('20000000-0000-4000-8000-000000000003','Directorate of Science, Technology and Innovation','Government','Western Area Urban','Tower Hill','Freetown','Samuel Davies','+232 78 345 678','samuel.davies@dsti.gov.sl'),
('20000000-0000-4000-8000-000000000004','Africell Sierra Leone','Telecommunications','Western Area Urban','Wilberforce','Freetown','Isatu Conteh','+232 77 456 789','isatu.conteh@africell.sl'),
('20000000-0000-4000-8000-000000000005','MercyCare Bo Hospital','Healthcare','Bo','Dambala Road','Bo Town','Dr. Musa Kargbo','+232 76 567 890','musa.kargbo@mercycare.sl'),
('20000000-0000-4000-8000-000000000006','EcoTech Sierra Leone','ICT','Western Area Rural','Hastings Road','Hastings','Kadiatu Koroma','+232 78 678 901','kadiatu.koroma@ecotech.sl'),
('20000000-0000-4000-8000-000000000007','Sierra Leone Red Cross','NGO','Western Area Urban','Liverpool Road','Congo Cross','Abdul Turay','+232 77 789 012','abdul.turay@redcross.sl'),
('20000000-0000-4000-8000-000000000008','Kenema Polytechnic ICT Unit','Education','Kenema','Hangha Road','Kenema Town','Mary Kamara','+232 76 890 123','mary.kamara@kpt.edu.sl');

insert into public.supervisors(id,organization_id,name,phone,email,position) values
('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','Ibrahim Bah','+232 76 123 456','ibrahim.bah@orange.sl','IT Manager'),
('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','Fatmata Johnson','+232 76 234 567','fatmata.johnson@slcb.com','Finance Manager'),
('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003','Samuel Davies','+232 78 345 678','samuel.davies@dsti.gov.sl','Research Lead'),
('30000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000004','Isatu Conteh','+232 77 456 789','isatu.conteh@africell.sl','Network Operations Lead'),
('30000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000005','Dr. Musa Kargbo','+232 76 567 890','musa.kargbo@mercycare.sl','Clinical Administrator');

update public.profiles set
  student_number = '905001234',
  programme = 'BSc Information Technology',
  faculty = 'Technology',
  year = '3',
  semester = '2',
  phone = '+232 76 111 234'
where id = '10000000-0000-4000-8000-000000000001';

with student_data(id, student_number, programme, faculty, year, phone) as (
  values
  ('10000000-0000-4000-8000-000000000002','905001235','BSc Banking and Finance','Business','3','+232 76 222 345'),
  ('10000000-0000-4000-8000-000000000003','905001236','BSc Software Engineering','Technology','3','+232 78 333 456'),
  ('10000000-0000-4000-8000-000000000004','905001237','BA Multimedia','Creative Arts','3','+232 77 444 567'),
  ('10000000-0000-4000-8000-000000000005','905001238','BSc Network Systems','Technology','3','+232 76 555 678'),
  ('10000000-0000-4000-8000-000000000006','905001239','BSc Public Health','Health Sciences','2','+232 78 666 789'),
  ('10000000-0000-4000-8000-000000000007','905001240','BSc Computer Science','Technology','3','+232 77 777 890'),
  ('10000000-0000-4000-8000-000000000008','905001241','BBA Entrepreneurship','Business','2','+232 76 888 901'),
  ('10000000-0000-4000-8000-000000000009','905001242','BSc Mechanical Engineering','Engineering','4','+232 78 999 012'),
  ('10000000-0000-4000-8000-000000000010','905001243','BA Graphic Design','Creative Arts','3','+232 77 101 123'),
  ('10000000-0000-4000-8000-000000000011','905001244','BSc Agriculture','Science','3','+232 76 212 234'),
  ('10000000-0000-4000-8000-000000000012','905001245','BSc Cybersecurity','Technology','4','+232 78 323 345'),
  ('10000000-0000-4000-8000-000000000013','905001246','BBA Project Management','Business','3','+232 77 434 456'),
  ('10000000-0000-4000-8000-000000000014','905001247','BA Mass Communication','Creative Arts','2','+232 76 545 567')
)
update public.profiles p set
  student_number = d.student_number,
  programme = d.programme,
  faculty = d.faculty,
  year = d.year,
  semester = '2',
  phone = d.phone
from student_data d
where p.id = d.id::uuid;

insert into public.placements(
  student_id,organization_id,supervisor_id,job_title,department,what_i_do,district,street_area,
  landmark,gps_lat,gps_lng,start_date,expected_end_date,status
) values
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','IT Support Intern','Information Technology','Resolve technical support requests and maintain network equipment','Western Area Urban','Wilkinson Road','Near Aberdeen Junction',8.4801,-13.2352,'2026-01-12','2026-04-10','approved'),
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','Finance Intern','Finance','Prepare account summaries and support reconciliation','Western Area Urban','Siaka Stevens Street','Near the Cotton Tree',8.4867,-13.2343,'2026-02-02','2026-05-01','submitted'),
('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000003','Research Assistant','Innovation','Collect research data and prepare policy summaries','Western Area Urban','Tower Hill','Near State House',8.4905,-13.2358,'2026-02-09','2026-05-08','returned'),
('10000000-0000-4000-8000-000000000004','20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','Marketing Intern','Marketing','Support campaign planning and market research','Western Area Urban','Wilkinson Road','Near Aberdeen Junction',8.4801,-13.2352,'2026-02-16','2026-05-15','approved'),
('10000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000004','Network Intern','Technical Operations','Assist with network monitoring and field support','Western Area Urban','Wilberforce','Near Wilberforce Barracks',8.4634,-13.2217,'2026-03-02','2026-06-01','draft'),
('10000000-0000-4000-8000-000000000006','20000000-0000-4000-8000-000000000005','30000000-0000-4000-8000-000000000005','Clinical Records Intern','Administration','Maintain patient records and prepare weekly reports','Bo','Dambala Road','Opposite Bo Central Mosque',7.9647,-11.7386,'2026-03-09','2026-06-08','approved'),
('10000000-0000-4000-8000-000000000007','20000000-0000-4000-8000-000000000006',null,'Software Intern','Product Development','Build internal reporting interfaces and test features','Western Area Rural','Hastings Road','Near Hastings Police Station',8.3888,-13.1358,'2026-03-16','2026-06-15','submitted'),
('10000000-0000-4000-8000-000000000008','20000000-0000-4000-8000-000000000007',null,'Community Programme Intern','Programme Office','Support youth programme registration and field reports','Western Area Urban','Liverpool Road','Congo Cross Junction',8.4759,-13.2291,'2026-03-23','2026-06-22','returned'),
('10000000-0000-4000-8000-000000000009','20000000-0000-4000-8000-000000000008',null,'Engineering Intern','ICT Unit','Support lab equipment maintenance and inventory','Kenema','Hangha Road','Near Kenema Clock Tower',7.8768,-11.1872,'2026-04-01','2026-07-01','draft'),
('10000000-0000-4000-8000-000000000010','20000000-0000-4000-8000-000000000006',null,'Design Intern','Creative Studio','Prepare campaign layouts and accessibility assets','Western Area Rural','Hastings Road','Near Hastings Junction',8.3888,-13.1358,'2026-04-06','2026-07-05','approved'),
('10000000-0000-4000-8000-000000000011','20000000-0000-4000-8000-000000000005',null,'Agriculture Intern','Community Health','Collect outreach records and support programme mapping','Bo','Dambala Road','Near Bo Government Hospital',7.9647,-11.7386,'2026-04-13','2026-07-12','submitted'),
('10000000-0000-4000-8000-000000000012','20000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000004','Cybersecurity Intern','Security','Review device logs and assist incident documentation','Western Area Urban','Wilberforce','Near Wilberforce Barracks',8.4634,-13.2217,'2026-04-20','2026-07-19','approved'),
('10000000-0000-4000-8000-000000000013','20000000-0000-4000-8000-000000000007',null,'Project Assistant','Operations','Coordinate meetings and track activity deliverables','Western Area Urban','Liverpool Road','Congo Cross Junction',8.4759,-13.2291,'2026-04-27','2026-07-26','draft'),
('10000000-0000-4000-8000-000000000014','20000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000003','Media Intern','Communications','Write programme updates and manage photo records','Western Area Urban','Tower Hill','Near State House',8.4905,-13.2358,'2026-05-04','2026-08-02','returned');
