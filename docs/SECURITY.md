# Security design

## Authentication and roles

Supabase Auth verifies email and password sessions. Each session maps to a row in `profiles`. Signup assigns `student` through a trigger. Role updates are not allowed in normal client policies and should be performed only by database administrators.

## RLS policy summary

| Table | Student | Admin/coordinator | Supervisor |
|---|---|---|---|
| profiles | Own row; read own details | Read and manage | Own row |
| organizations | Read | Read and write | Read |
| supervisors | Read assigned records where permitted | Read and write | Read only the row matching the authenticated email |
| applications | Own rows | Read all | No access |
| placements | Own rows; write draft or returned | Read, approve, return | Assigned placement read |
| feedback | Own placement read | Read and write | Limited |
| visits | Own placement read | Read and write | Assigned placement |
| assessments | Own placement read | Read and write | Assigned placement |
| reports | Own placement write | Read | Assigned placement read |
| change requests | Own requests | Read and decide | No access |
| audit logs | No access | Read | No access |

`public.current_role()` is a security-definer helper. It reads the profile without relying on user-editable metadata.

## Application workflow

Students can create their own draft applications, submit them, and withdraw them while review is pending. Only admins and coordinators can move submitted applications through review, shortlist, reject, or placement. The database trigger validates each transition and requires a reason for rejection. Status changes are written to `application_status_history`, audited in `audit_logs`, and notify the affected student. Application-to-placement conversion runs through a single database function that checks the selected active organisation and its active supervisor.

Notifications can only be read by their recipient. Marking one read uses a database function that checks the authenticated user; clients cannot insert notifications directly.

Workplace supervisors can read only the supervisor record whose email matches their authenticated JWT. The supervisors page relies on that row-level policy and does not provide supervisor write actions. Their placement visibility uses the same JWT email claim to match the assigned supervisor; policies do not query `auth.users` directly. Admins and coordinators can manage supervisor records and organisations through the staff workflows; supervisors cannot insert, update, or delete supervisor records.

## Location, media, and backend controls

- Location sharing is off by default. Students must opt in; an explicit stop action withdraws consent. The interface explains that sharing only continues while the dashboard page remains open and identifies who can view the location.
- FastAPI accepts a location ping only for an authenticated `student` with a true consent row and an active placement. It validates coordinate ranges, rejects accuracy worse than 100 metres and stale/future timestamps, and limits pings to one per student every 10 seconds.
- A one-time workplace check-in is initiated by a separate button and is not continuous tracking. FastAPI checks active placement dates, registered workplace coordinates, and accuracy; it reports verified at a distance of 200 metres or less.
- Coordinators can view only students in `coordinator_assignments`; admins can view all students. The same scope is enforced for latest locations, history, and WebSocket delivery. Database RLS policies also scope direct user-token reads and writes.
- Each coordinator/admin live tracking or history request writes an `audit_logs` event. Pings older than 30 days are deleted by the scheduled Postgres `pg_cron` job. Check-ins and Cloudinary media do not currently have an automatic deletion schedule; define and implement a separate retention period before production use.
- Browser JWTs are sent as Bearer tokens to FastAPI. The API verifies them with Supabase Auth, fetches the role from `profiles`, and does not log tokens. The service-role key is used only by the backend and bypasses RLS, so every backend route performs explicit role and assignment checks.
- The API signs Cloudinary uploads for fixed purpose-specific public IDs and asset folders scoped to the user's UUID. Separate signed Cloudinary upload presets enforce purpose-specific allowed formats and the 10 MB maximum. `CLOUDINARY_API_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, and other credentials belong only in Render environment variables. The browser receives the Cloudinary public API key and a signature, never the API secret.
- Browser uploads are limited by the UI to JPEG, PNG, WebP, or PDF and 10 MB. The preset's server-side format and size restrictions are necessary because client-side validation can be bypassed.
- `profiles.profile_picture_url`, `reports.file_url`, and `checkins.photo_url` are constrained to the corresponding owner-specific Cloudinary URL path.

Cloudinary `secure_url` delivery links are not private storage by themselves. Anyone who obtains a public delivery URL may be able to access that asset. Do not upload sensitive or confidential report contents until Cloudinary authenticated delivery or another access-controlled delivery pattern is configured and tested.

## Threats

| Threat | Mitigation |
|---|---|
| Role escalation | Signup role fixed to student; role trigger; RLS checks |
| Cross-student data access | Student policies compare `student_id` to `auth.uid()` |
| Invalid status changes | Database trigger allows only defined transitions |
| Invalid placement dates | Database check requires end date after start date |
| Malformed contact details | Database regex constraints |
| XSS in user content | Escape browser-rendered user values |
| Service key exposure | Only the public anon key belongs in frontend config |

## Known limitations

Client-side guards improve navigation but do not enforce security. RLS is the enforcement boundary. Email confirmation, password recovery and service configuration require the Supabase project owner to complete.
