# Security design

## Authentication and roles

Supabase Auth verifies email and password sessions. Each session maps to a row in `profiles`. Signup assigns `student` through a trigger. Role updates are not allowed in normal client policies and should be performed only by database administrators.

## RLS policy summary

| Table | Student | Admin/coordinator | Supervisor |
|---|---|---|---|
| profiles | Own row; read own details | Read and manage | Own row |
| organizations | Read | Read and write | Read |
| supervisors | Read assigned organization where permitted | Read and write | Assigned records |
| applications | Own rows | Read all | No access |
| placements | Own rows; write draft or returned | Read, approve, return | Assigned placement read |
| feedback | Own placement read | Read and write | Limited |
| visits | Own placement read | Read and write | Assigned placement |
| assessments | Own placement read | Read and write | Assigned placement |
| reports | Own placement write | Read | Assigned placement read |
| change requests | Own requests | Read and decide | No access |
| audit logs | No access | Read | No access |

`public.current_role()` is a security-definer helper. It reads the profile without relying on user-editable metadata.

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
