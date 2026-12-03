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

## Execution commands

Start the static site:

```sh
pnpm dev
```

Open `http://localhost:4173`. Supabase tests require accounts and project credentials.
