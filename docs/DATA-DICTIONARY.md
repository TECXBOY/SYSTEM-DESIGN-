# Data dictionary

The canonical column names, types and constraints are in the migration SQL. This table gives the documented purpose and example for each relation.

| Table | Purpose | Key columns | Example |
|---|---|---|---|
| profiles | Authenticated user profile and role | id, full_name, role, student_number | Mamadu Kamara, student, 905001234 |
| organizations | Placement host | name, sector, district, area, address, contact_name, contact_phone, contact_email, is_active | Host organisation, Telecommunications |
| supervisors | Workplace supervisor | organization_id, name, phone, email, position, is_active | Workplace supervisor, +232 76 123 456 |
| internship_applications | Student application and coordinator decision | student_id, preferred_sector, preferred_district, preferred_organization_id, motivation, cv_url, status, review_reason, placement_id | ICT, Western Area Urban, under_review |
| application_status_history | Append-only application status timeline | application_id, actor_id, old_status, new_status, reason | submitted → shortlisted |
| notifications | In-app notifications | user_id, title, body, entity_type, entity_id, read_at | Application status updated |
| placements | Placement record and latest review feedback | student_id, organization_id, job_title, dates, status, review_comments | IT Support Intern, approved |
| placement_feedback | Returned-placement explanation | placement_id, author_id, comment | Clarify daily responsibilities |
| workplace_visits | Visit records | placement_id, visitor_id, visit_date, outcome | Completed |
| assessments | Placements assessment | placement_id, assessor_id, type, score | Work-based assessment, 82 |
| reports | Weekly or final report | placement_id, type, title, body/file_url, status | Weekly report |
| change_requests | Approved placement edit request | placement_id, requested_by, reason, status | Pending |
| audit_logs | Database audit history | actor_id, action, table_name, old/new | Update placements |
