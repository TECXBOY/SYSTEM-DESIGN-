# Test plan and results

Tests marked not run require deployed Supabase credentials and real accounts. No pass was assigned without execution.

| ID | Area | Steps | Expected | Actual | Result |
|---|---|---|---|---|---|
| T01 | Login | Open login, submit no details | Validation error | Validation appears beside the form | Pass, static code check |
| T02 | Login | Submit valid Supabase credentials | Session starts; role directs portal | Requires configured project | Not run |
| T03 | Registration | Submit a student registration | Profile is created with student role | Requires configured project | Not run |
| T04 | RLS isolation | Student A requests Student B placement | Supabase returns no Student B row | Requires two accounts | Not run |
| T05 | Role protection | Student attempts profile role update | Update is rejected | Database trigger and RLS are implemented | Not run |
| T06 | Placement dates | Submit end date before start date | Database rejects record | `placements_dates_chk` is present | Static pass |
| T07 | Status transition | Change draft directly to approved | Database rejects transition | Trigger only allows listed transitions | Static pass |
| T08 | Feedback | Coordinator returns placement with no comment | Database/client rejects | Feedback required in UI and policy review | Not run |
| T09 | Escape output | Enter HTML into organization or comment field | Text appears as text, not markup | Existing app code uses `escapeHtml` for rendering | Static pass |
| T10 | Mobile | Inspect at 360 px | Drawer works; tables are readable | Not run in browser | Not run |
| T11 | Tablet | Inspect at 768 px | Layout reflows | Not run in browser | Not run |
| T12 | Desktop | Inspect at 1280 px | Content is within viewport | Not run in browser | Not run |
| T13 | CSP | Deploy and open protected page | No unexpected external resource block | Requires Vercel deployment | Not run |
| T14 | Location check-in | Submit at workplace, beyond 200 m, and with accuracy worse than 100 m | Verified within 200 m; outside result beyond; inaccurate request rejected | Local mocked endpoint tests cover 0 m, >200 m, and 101 m accuracy | Pass, local mocked |
| T15 | Location ping | Try without consent, outside placement dates, with poor accuracy, and twice within 10 seconds | Reject invalid pings; accept an eligible consented ping | Local smoke tests cover unauthenticated and accuracy rejection; live Supabase policy/date/rate tests need project credentials | Partial, local only |
| T16 | Coordinator tracking | Request latest/history as assigned and unassigned coordinator; connect WebSocket | Assigned-only results, audit events, filtered real-time updates | Mock tests cover assignment scoping, history denial, and WebSocket fan-out | Pass, local mocked |
| T17 | Retention | Inspect scheduled job and expire a test ping older than 30 days | Daily job deletes old pings only | SQL parsed; not run against Supabase | Not run |
| T18 | Cloudinary upload | Request each upload purpose with and without a session; verify folder and signature; upload actual media | Only authenticated purpose-specific signatures; successful direct upload returns HTTPS `secure_url`; no API secret reaches browser | Local HTTP tests cover authentication, purposes, user-scoped public IDs, invalid purpose, and missing config. Live Cloudinary upload not run | Partial, local only |
| T19 | Profile/report media | Upload profile picture, report attachment, and optional check-in image; reload each page | Cloudinary URL persists in the correct Supabase field and renders for its owner | Browser/Supabase/Cloudinary integration pending deployment and migration | Not run |

## Execution commands

Start the static site:

```sh
pnpm dev
```

Open `http://localhost:4173`. Supabase tests require accounts and project credentials.

For backend syntax and health checks, install `backend/requirements.txt`, set local environment variables from `backend/.env.example`, then run:

```sh
cd backend
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

In another terminal, run `curl -fsS http://127.0.0.1:8000/health`. Keep real service-role and Cloudinary secrets out of source control.
