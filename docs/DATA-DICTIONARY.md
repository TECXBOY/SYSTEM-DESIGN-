# Data dictionary

The canonical column names, types and constraints are in the migration SQL. This table gives the documented purpose and example for each relation.

| Table | Purpose | Key columns | Example |
|---|---|---|---|
| profiles | Authenticated user profile and role | id, full_name, role, student_number, profile_picture_url | Mamadu Kamara, student, 905001234 |
| organizations | Placement host | name, sector, district, area, address, contact_name, contact_phone, contact_email, is_active | Host organisation, Telecommunications |
| supervisors | Workplace supervisor | organization_id, name, phone, email, position, is_active | Workplace supervisor, +232 76 123 456 |
| internship_applications | Student application and coordinator decision | student_id, preferred_sector, preferred_district, preferred_organization_id, motivation, cv_url, status, review_reason, placement_id | ICT, Western Area Urban, under_review |
| application_status_history | Append-only application status timeline | application_id, actor_id, old_status, new_status, reason | submitted → shortlisted |
| notifications | In-app notifications | user_id, title, body, entity_type, entity_id, read_at | Application status updated |
| placements | Placement record and latest review feedback | student_id, organization_id, job_title, dates, status, review_comments | IT Support Intern, approved |
| placement_feedback | Returned-placement explanation | placement_id, author_id, comment | Clarify daily responsibilities |
| workplace_visits | Visit records | placement_id, visitor_id, visit_date, outcome | Completed |
| assessments | Placements assessment | placement_id, assessor_id, type, score | Work-based assessment, 82 |
| reports | Weekly or final report and optional Cloudinary attachment | placement_id, type, title, body, file_url, status | Weekly report |
| change_requests | Approved placement edit request | placement_id, requested_by, reason, status | Pending |
| audit_logs | Database audit history | actor_id, action, table_name, old/new | Update placements |

| Table | Purpose | Key columns | Example |
|---|---|---|---|
| coordinator_assignments | Coordinator-to-student access mapping | coordinator_id, student_id, created_at | Coordinator assigned to student |
| location_consent | Student's current live-location opt-in | student_id, consent_given, updated_at | false until student opts in |
| location_pings | Time-stamped location updates | id, student_id, placement_id, latitude, longitude, accuracy_m, recorded_at, created_at | Freetown ping, accuracy 25 m |
| checkins | One-time workplace verification | id, student_id, placement_id, latitude, longitude, distance_m, status, photo_url, created_at | Verified, 87 m from workplace |

## Live-location fields and rules

- `location_consent.consent_given` defaults to `false`; the student controls it.
- `location_pings.recorded_at` is the device observation time; `created_at` is the database receipt time.
- `location_pings.accuracy_m` must be at most 100 metres. The backend accepts one ping per student every 10 seconds and only during the placement dates.
- Pings older than 30 days are removed by the scheduled `delete_expired_location_pings()` job.
- `checkins.status` is `verified` at 200 metres or less from the placement workplace; otherwise it is `outside_workplace_area`.
- `profile_picture_url`, `reports.file_url`, and `checkins.photo_url` store Cloudinary HTTPS delivery URLs, not file bytes.
- `audit_logs` records coordinator/admin live-tracking and history views with actions `view_live_tracking` and `view_location_history`.
