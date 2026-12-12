# Security design

## Authentication and roles

Supabase Auth verifies email and password sessions. Each session maps to a row in `profiles`; application authorization reads `profiles.role`, not user-editable metadata. Signup assigns `student` through a trigger. Only an authenticated admin can change `profiles.role`, `profiles.is_active`, or coordinator assignments. A database trigger also rejects non-admin profile privilege changes and changes to placement ownership.

## RLS policy summary

| Table | Student | Admin | Coordinator | Supervisor |
|---|---|---|---|---|
| profiles | Own row | All profiles; admin-only role/activation changes | Own row and assigned students | Own row and students on assigned placements |
| organizations | Read | Read and write | Read and write | Read |
| supervisors | No access | Read and write | Read and write | Own supervisor record |
| applications/history | Own applications and history | All | Assigned, non-draft applications and history | No access |
| placements | Own placements; submit own draft/returned | All | Assigned students' placements | Assigned placements, read-only |
| feedback | Own placement feedback read | All | Assigned placements | Assigned placement read |
| visits/assessments | Own placement read | All | Assigned placements | Assigned placements |
| reports | Own placement reports | All | Assigned placement read | Assigned placement read |
| change requests | Own requests | All | Assigned placement requests | No access |
| coordinator assignments | No access | Read and manage | Own assignments, read-only | No access |
| location consent/pings/check-ins | Own data; location insertion requires consent and active placement | All | Assigned students only | No access |
| audit logs | No access | Read all | No access | No access |

RLS policies use assignment-aware `SECURITY DEFINER` helpers to avoid recursive policy evaluation. The new hardening migration sets a fixed `search_path` on every `SECURITY DEFINER` function in `public`, revokes direct execution from `PUBLIC`, `anon`, and `authenticated` by default, then grants only the role-specific helper/RPC access needed by clients and the trusted backend. Audit-log reads are admin-only; direct client inserts, updates, and deletes are revoked. Trigger functions and the service-role backend remain the trusted audit writers.

The original broad coordinator policies are replaced, not supplemented, so PostgreSQL's permissive-policy OR behavior cannot retain cross-assignment access. Application conversion checks the coordinator's assignment inside the RPC as well as through RLS. Profile role/activation and assignment changes are restricted to admins.

## SECURITY DEFINER and RPC inventory

The hardening migration applies `SET search_path = pg_catalog, public, auth` and revokes `EXECUTE` from `PUBLIC`, `anon`, and `authenticated` on every `SECURITY DEFINER` function in `public`, then grants back only these client/backend entry points:

| Functions | Explicit EXECUTE grant |
|---|---|
| `current_role()`, `is_admin()`, `is_assigned_coordinator(uuid)`, `is_assigned_supervisor_to_student(uuid)`, `is_assigned_supervisor_to_placement(uuid)`, `mark_notification_read(uuid)`, `convert_application_to_placement(uuid,uuid,uuid,text,text,text,text,text,date,date,text)` | `authenticated` |
| `delete_expired_location_pings()`, `location_latest_for_students(uuid[])` | `service_role` |
| `handle_new_user()`, `prevent_role_self_change()`, `validate_placement_transition()`, `audit_row()`, `enforce_profile_auth_email()`, `prevent_profile_privilege_change()`, `prevent_placement_owner_change()`, `guard_application_transition()`, `record_application_event()`, `validate_report_cloudinary_owner()` | No direct client EXECUTE grant; trigger-only |

`public.updated_at()` is not `SECURITY DEFINER` and is therefore outside this inventory.

## Application workflow

Students can create their own draft applications, submit them, and withdraw them while review is pending. Only admins and coordinators can move submitted applications through review, shortlist, reject, or placement. Coordinators can do so only for assigned students. The database trigger validates each transition and requires a reason for rejection. Status changes are written to `application_status_history`, audited in `audit_logs`, and notify the affected student; submission notifications go only to admins and coordinators assigned to that student. Application-to-placement conversion runs through a single database function that checks the caller's assignment, the selected active organisation, and its active supervisor.

Notifications can only be read by their recipient. Marking one read uses a database function that checks the authenticated user; clients cannot insert notifications directly.

Workplace supervisors can read only the supervisor record whose email matches their authenticated JWT. The supervisors page relies on that row-level policy and does not provide supervisor write actions. Their placement visibility uses the same JWT email claim to match the assigned supervisor; policies do not query `auth.users` directly. Admins and coordinators can manage supervisor records and organisations through the staff workflows; supervisors cannot insert, update, or delete supervisor records.

## Location, media, and backend controls

- Location sharing is off by default. Students must opt in; an explicit stop action withdraws consent. The interface explains that sharing only continues while the dashboard page remains open and identifies who can view the location.
- FastAPI accepts a location ping only for an authenticated `student` with a true consent row and an active placement. It validates coordinate ranges, rejects accuracy worse than 100 metres and stale/future timestamps, and limits pings to one per student every 10 seconds.
- A one-time workplace check-in is initiated by a separate button and is not continuous tracking. FastAPI checks active placement dates, registered workplace coordinates, and accuracy; it reports verified at a distance of 200 metres or less.
- Coordinators can view only students in `coordinator_assignments`; admins can view all students. The same scope is enforced for latest locations, history, and WebSocket delivery. Database RLS policies also scope direct user-token reads and writes.
- Each coordinator/admin live tracking or history request writes an `audit_logs` event. Pings older than 30 days are deleted by the scheduled Postgres `pg_cron` job. Check-ins and Cloudinary media do not currently have an automatic deletion schedule; define and implement a separate retention period before production use.
- Backend authorization: `POST /location/consent`, `/location/ping`, and `/location/checkin` require a student JWT; ping additionally requires consent and an active placement. `GET /location/latest`, `GET /location/history/{student_id}`, and `WS /ws/tracking` require admin/coordinator roles and coordinators are restricted to assignments. `POST /media/sign` requires any authenticated user and signs assets into that user's UUID-scoped folder. `/health` is public and does not expose credentials.
- Browser JWTs are sent as Bearer tokens to FastAPI. The API verifies them with Supabase Auth, fetches the role from `profiles`, and does not log tokens. The service-role key is used only by the backend and bypasses RLS, so every backend route performs explicit role and assignment checks.
- FastAPI rejects profiles with `is_active = false` for HTTP requests and WebSocket handshakes. Database `current_role()` and `is_admin()` also treat inactive profiles as unauthenticated for role-based RLS. Tracking WebSockets revalidate the token/profile every 30 seconds so deactivation or role changes close existing connections.
- The API signs Cloudinary uploads for fixed purpose-specific public IDs and asset folders scoped to the user's UUID. Separate signed Cloudinary upload presets enforce purpose-specific allowed formats and the 10 MB maximum. `CLOUDINARY_API_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, and other credentials belong only in Render environment variables. The browser receives the Cloudinary public API key and a signature, never the API secret.
- Browser uploads are limited by the UI to JPEG, PNG, WebP, or PDF and 10 MB. The preset's server-side format and size restrictions are necessary because client-side validation can be bypassed.
- `profiles.profile_picture_url`, `reports.file_url`, and `checkins.photo_url` are constrained to the corresponding owner-specific Cloudinary URL path.

Cloudinary `secure_url` delivery links are not private storage by themselves. Anyone who obtains a public delivery URL may be able to access that asset. Do not upload sensitive or confidential report contents until Cloudinary authenticated delivery or another access-controlled delivery pattern is configured and tested.

## Threats

| Threat | Mitigation |
|---|---|
| Role escalation | Signup role fixed to student; role trigger; RLS checks |
| Role/activation or assignment escalation | Admin-only RLS policies plus profile privilege trigger; assignment fields can only be managed by admins |
| Cross-student data access | Student policies compare ownership to `auth.uid()`; coordinator policies and conversion RPC enforce assignments |
| Invalid status changes | Database trigger allows only defined transitions |
| Invalid placement dates | Database check requires end date after start date |
| Malformed contact details | Database regex constraints |
| XSS in user content | Escape browser-rendered user values |
| Service key exposure | Only the public anon key belongs in frontend config |

## Authorization regression test

`supabase/tests/20261211_coordinator_assignment_scope.sql` is a rollback-only SQL regression test. Run it in the Supabase SQL Editor as the project database owner after applying `202612110001_coordinator_assignment_scope.sql`. It requires an existing active admin profile, creates temporary fixture accounts for two coordinators, two students, and two supervisors, and uses `SET LOCAL ROLE authenticated` plus Supabase request-claim settings for each exercised student, coordinator, supervisor, and admin identity. It checks exact assigned-versus-unassigned rows for student profiles, applications/history, placements, feedback, visits, assessments, reports, change requests, consent, pings, and check-ins; denied cross-assignment writes and conversion; self-role escalation denial; inactive-profile RLS denial; admin-only audit-log reads; supervisor scope; and admin access. The script ends with `ROLLBACK`.

**Test status:** The SQL test has been added but has not been executed against a Supabase database. Local `psql` availability alone does not validate the migration or policies; run the script in the target project's SQL Editor and review the raised notices/errors before treating this control as verified.

## Known limitations

Client-side guards improve navigation but do not enforce security. RLS is the enforcement boundary. Email confirmation, password recovery and service configuration require the Supabase project owner to complete.
